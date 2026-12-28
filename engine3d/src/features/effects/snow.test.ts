import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, DepthTexture, DirectionalLight, Vector2, Vector3, Vector4, type InstancedBufferGeometry, type Mesh } from "three/webgpu";
import { float, texture, uniform } from "three/tsl";
import { evalNode } from "../../../tools/lib/evalNode.ts";
import { createFakeGpu } from "../../../tools/lib/fakeGpu.ts";
import { createRandom } from "./emission.ts";
import { createLightSample } from "./lightSample.ts";
import { advance, CALM_SEC, createShading } from "./shading.ts";
import { setup } from "./testRoom.ts";
import { flakeNode, shownAt, snow, snowMask, trailNode } from "./snow.ts";
import { fieldOf, flakeAt, type Seed } from "./snowField.ts";

const emitter = { effect: "snow" as const, node: "emit:schnee", rate: 1, area: [[0, 0], [800, 800]] as [[number, number], [number, number]], top: 3, wind: [0.2, 0.1] as [number, number] };
const make = () => snow({ name: "schnee", emitter, shading: createShading(texture(new DepthTexture(4, 4))), amount: 1, seed: 0.5, room: { min: [0, 0, 0], max: [4, 3, 4] }, below: () => 0 });

test("FA-E-60: Das Programm rechnet Ort, Weg, Größe und Deckung jeder Flocke genau wie die Rechnung ohne Grafik", () => {
  const field = fieldOf(emitter), random = createRandom(3), box = { extent: uniform(new Vector3(4, 3, 4)), wind: uniform(new Vector2(...emitter.wind)) };
  for (let i = 0; i < 60; i++) {
    const seed: Seed = [random(), random(), random(), random()], t = i * 1.7 + 0.1, calm = [(i % 4) / 3, (i % 3) / 2] as const;
    const n = flakeNode(uniform(new Vector4(...seed)) as never, box as never, uniform(t) as never, uniform(t - 1 / 30) as never, uniform(new Vector2(...calm)) as never), want = flakeAt(field, seed, t, t - 1 / 30, calm);
    const got = [...evalNode(n.at), ...evalNode(n.moved), ...evalNode(n.size), ...evalNode(n.cover)];
    [...want.p, ...want.moved, want.size, want.cover].forEach((v, k) => assert.ok(Math.abs(v - got[k]!) < 1e-6, `Flocke ${i}, Wert ${k}: ${got[k]} statt ${v}`));
  }
});

test("FA-E-60: Bei 30 und 120 Bildern je Sekunde sind es dieselben Flocken an denselben Orten", () => {
  const run = (fps: number) => {
    const effect = make(), mesh = effect.object as Mesh, light = createLightSample(), zero = new Vector3();
    for (let i = 1; i <= 2 * fps; i++) effect.update({ time: i / fps, since: (i - 1) / fps, level: 1, hits: [], origin: zero, direction: zero, light });
    const geometry = mesh.geometry as InstancedBufferGeometry;
    return [geometry.instanceCount, [...geometry.getAttribute("aFlake").array]];
  };
  assert.deepEqual(run(30), run(120));
  assert.equal(run(30)[0], 48);
});

test("FA-E-60: Eine Flocke im Schatten bekommt das Licht des Raums und ist nicht schwarz", () => {
  const effect = make(), light = createLightSample(), zero = new Vector3();
  light.ambient.setRGB(0.1, 0.2, 0.3);
  effect.update({ time: 1, since: 0, level: 1, hits: [], origin: zero, direction: zero, light });
  const glow = evalNode((effect.object as Mesh & { material: { emissiveNode: never } }).material.emissiveNode);
  assert.ok(glow.every((v, i) => v >= light.ambient.toArray()[i]!), `${glow}`);
  assert.ok(new Color(...(glow as [number, number, number])).b > 0.2);
});

test("FA-E-60: Eine Flocke lässt Normale und Bewegung der Fläche dahinter stehen und schreibt nur ihre Maske", async () => {
  const { renderer, scene, main, draw } = await createFakeGpu(), codes: string[] = [];
  const { device } = renderer.backend as unknown as { device: GPUDevice }, build = device.createShaderModule.bind(device);
  device.createShaderModule = (d) => { codes.push(d.code); return build(d); };
  const { object } = make(), sun = new DirectionalLight(), targets = (object as Mesh & { material: { mrtNode: { outputNodes: Record<string, never> } } }).material.mrtNode.outputNodes;
  assert.deepEqual(evalNode(targets.normal!), [0, 0, 0, 0], "sonst addierte die Mischung ihre eigene Normale");
  sun.position.set(1, 2, 1);
  scene.add(object, sun);
  main.getTexture("velocity"); // legt das zweite Ziel an
  draw();
  const code = codes.find((c) => c.includes("output.m1 = "))!, name = /output\.m1 = (\w+);/.exec(code)?.[1], written = new RegExp(`let ${name} = (.*);`).exec(code)?.[1];
  assert.match(written ?? "", /^vec4<f32>\( 0\.0, 0\.0, .*[a-zA-Z].*, 0\.0 \)$/);
  assert.equal(object.renderOrder, 10, "nach allem, was die Bewegung überschreibt");
});

/** So viel vom Alten lässt `@pmndrs/upscaler` bei dieser Maske höchstens stehen (REACTIVE_STRENGTH) */
const kept = (light: number, behind: number) => 1 - 0.9 * evalNode(snowMask(float(light) as never, float(behind) as never))[0]!;

test("FA-E-60: An der Stelle, die eine Flocke gerade verlassen hat, bleibt höchstens ein Fünftel von ihr stehen, sonst zöge sie Punktketten", () => {
  for (const light of [0.1, 0.5, 2]) for (const behind of [1, 2, 6]) assert.ok(kept(light, behind) <= 0.2, `Licht ${light}, Abstand ${behind}: ${kept(light, behind).toFixed(2)}`);
  assert.ok(kept(0.5, 0) > 0.35 && kept(0.5, 0) < 0.65, "auf der Flocke selbst hält der Verlauf mit, sonst flimmert sie");
  assert.equal(kept(0, 3), 1, "wo man keine Flocke sieht, bleibt die Wand geglättet");
});

test("FA-E-60: Das Viereck jeder Flocke reicht bis zu ihrem Ort im vorigen Bild und bleibt dort, auch wenn sie jetzt schon unsichtbar ist", () => {
  const field = fieldOf(emitter), random = createRandom(11), box = { extent: uniform(new Vector3(4, 3, 4)), wind: uniform(new Vector2(...emitter.wind)) }, half = 0.004, dt = 1 / 30;
  for (let i = 0; i < 400; i++) {
    const seed: Seed = [random(), random(), random(), random()], t = i * 0.9 + 1, calm = uniform(new Vector2()), now = flakeAt(field, seed, t, t - dt), was = flakeAt(field, seed, t - dt);
    const flying = flakeNode(uniform(new Vector4(...seed)) as never, box as never, uniform(t) as never, uniform(t - dt) as never, calm as never);
    // Die Kamera blickt entlang z, 10 m vor dem Kasten
    const at = (x: number, y: number) => { const n = trailNode(flying, (p) => p.sub(uniform(new Vector3(0, 0, 10))) as never, () => float(half) as never, uniform(new Vector3(x, y, 0)) as never); return { spot: evalNode(n.spot), place: evalNode(n.place), least: evalNode(n.least)[0]! }; };
    const [a, b, c] = [at(-1, -1), at(1, -1), at(-1, 1)], ends = [now.p, now.p.map((v, k) => v - now.moved[k]!)];
    // Beide Orte liegen samt der halben Breite im Viereck: gemessen entlang seiner Kanten
    for (const [name, end] of [["jetzt", ends[0]!], ["davor", ends[1]!]] as const) for (const other of [b, c]) {
      const side = [0, 1].map((k) => other.spot[k]! - a.spot[k]!), long = Math.hypot(...side), along = [0, 1].reduce((sum, k) => sum + ((end[k]! - a.spot[k]!) * side[k]!) / long, 0);
      assert.ok(along >= half - 1e-6 && along <= long - half + 1e-6, `Flocke ${i}, ${name}: ${along} von ${long}`);
    }
    const way = Math.hypot(now.moved[0], now.moved[1]);
    assert.ok(Math.abs(a.place[1]! - (way / half + 1)) < 1e-4 && Math.abs(b.place[1]! + 1) < 1e-4, "von der Flocke aus gemessen, so findet die Maske die verlassene Stelle");
    if (Math.hypot(...now.p.map((v, k) => v - was.p[k]! - now.moved[k]!)) < 1e-6) assert.ok(Math.abs(a.least - Math.max(now.cover, was.cover)) < 1e-6);
  }
  const edge = trailNode({ ...flakeNode(uniform(new Vector4()) as never, box as never, uniform(1) as never, uniform(1) as never, uniform(new Vector2()) as never), cover: float(0) as never, covered: float(0.4) as never }, (p) => p, () => float(half) as never, uniform(new Vector3()) as never);
  assert.equal(evalNode(edge.least)[0], 0.4, "eben noch sichtbar: Die Spur bleibt ein Bild länger");
});

test("FA-E-60: Schalten: nach 8 s fallen alle Flocken oder keine, dazwischen ein Teil, und nach dem Laden steht der Zustand sofort", () => {
  const { world } = setup("maschinenraum", "nichts", []).room, before = world.emitters, { signals } = world;
  Object.assign(world, { emitters: { schnee: { ...emitter, node: Object.values(before)[0]!.node } }, signals: { ...signals, schneit: { when: { flag: "probe.schnee" }, drives: [{ do: "emit", emitter: "schnee" }] } } });
  try {
    const level = (room: ReturnType<typeof setup>) => { let v = 0; room.group.traverse((o) => { if (o.name === "schnee") v = o.visible ? (o.userData.level as number) : 0; }); return v; };
    for (const [on, off] of [[["probe.schnee"], []], [[], ["probe.schnee"]]] as const) {
      const room = setup("maschinenraum", "snow", [...on]), full = on.length;
      room.step(1 / 30);
      assert.equal(level(room), full, "beim Laden sofort");
      room.set([...off]);
      for (let i = 0; i < 4 * 30; i++) room.step(1 / 30);
      assert.ok(Math.abs(level(room) - 0.5) < 0.05, `nach 4 s ${level(room)}`);
      for (let i = 0; i < 4 * 30 + 2; i++) room.step(1 / 30);
      assert.equal(level(room), 1 - full, "nach 8 s ganz");
    }
  } finally { Object.assign(world, { emitters: before, signals }); }
  for (let i = 0; i < 50; i++) for (const [level, want] of [[0, 0], [1, 1]] as const) assert.equal(evalNode(shownAt(float(level) as never, float(i / 50) as never))[0], want, `Stärke ${level}, Flocke ${i}`);
});

test("FA-E-60: „Bewegung verringern“ geht in 2 s weich hinein und hinaus, nach einem Sprung der Zeit gilt es sofort", () => {
  const shading = createShading(texture(new DepthTexture(4, 4))), { value: calm } = shading.calm;
  advance(shading, 0.5, true);
  assert.deepEqual(calm.toArray(), [1, 1], "beim Laden sofort");
  advance(shading, 10, true);
  assert.equal(shading.before.value, 10);
  let t = 10, steps = 0;
  while (calm.x > 0 && steps++ < 1000) { const was = calm.x; advance(shading, t += 1 / 30, false); assert.equal(calm.y, was); assert.ok(was - calm.x < 0.02); }
  assert.ok(Math.abs(steps / 30 - CALM_SEC) < 0.1, `${steps / 30} s`);
  advance(shading, t, true);
  assert.deepEqual(calm.toArray(), [0, 0], "steht die Zeit, ändert sich nichts");
  advance(shading, t + 60, true);
  assert.deepEqual(calm.toArray(), [1, 1], "nach einem Sprung sofort");
});

test("FA-E-60: „Bewegung verringern“ gilt vom ersten Bild an, auch wenn die Zeit wie im Spiel in kleinen Schritten beginnt", () => {
  for (const first of [0, 1 / 60, 0.1]) for (const still of [true, false]) {
    const shading = createShading(texture(new DepthTexture(4, 4))), want = still ? [1, 1] : [0, 0];
    for (let i = 0; i < 5; i++) {
      const now = first + i / 60;
      advance(shading, now, still);
      assert.deepEqual(shading.calm.value.toArray(), want, `Beginn bei ${first} s, Bild ${i}`);
      assert.equal(shading.before.value, i ? first + (i - 1) / 60 : now, "im ersten Bild hat sich nichts bewegt");
    }
  }
});
