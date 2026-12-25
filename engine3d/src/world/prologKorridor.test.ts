// Vitas erste Ankunft im Korridor (`korridor-ankunft`), gespielt wie im Spiel, ohne Modelle: Der Hausmeister wischt den Spiegel frei.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Object3D, Vector3 } from "three/webgpu";
import { GAMES } from "../../tools/lib/games.mjs";
import { direct } from "../features/director/scenes/testScenes.ts";
import wet from "../features/wet/index.ts";
import type { FloorMap } from "../render/floorMap.ts";
import type { WorldContext } from "./context.ts";
import { loadGame } from "./loadGame.ts";
import { MAX_SWING } from "./rideCut.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import { runFeatures } from "./runFeatures.ts";
import { playWorld } from "./testPassages.ts";

const { content, errors, worlds, issues } = loadGame(GAMES.hauptspiel!), HAUSMEISTER = "domus-lignum-hausmeister", SCENE = "korridor-ankunft", STEP = 1 / 20;
const room = worlds.get("korridor")!, def = content.rooms.get("korridor")!.def, home = def.characters!.find((c) => c.character === HAUSMEISTER)!;
const [west, north, east, south] = [Math.min, Math.max].flatMap((of) => [0, 1].map((k) => of(...room.floor!.wet!.dry!.area.map((p) => p[k as 0 | 1])) * U)) as [number, number, number, number];
/** Mitte der Insel, die noch niemand gewischt hat, m */
const ISLAND = [(west + east) / 2, (north + south) / 2] as const;

/** Weg des Mopps vor seinen Füßen im Clip `wischen`, gemessen am gebauten Modell: 1,6 m breite Achten, 0,9 bis 1,2 m weit weg */
const sweep = (sec: number) => { const a = (2 * Math.PI * sec) / 2.4; return [0.045 + 0.795 * Math.sin(a), 1.04 + 0.15 * Math.sin(2 * a)] as const; };

function play(t: TestContext) {
  const world = playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player] }), game = direct(t, world), { runtime, stage, actors, events, host, travel } = game;
  let map: FloorMap | undefined, wiped = 0;
  const floor = runFeatures({ host, stage, events, actor: actors.view, floors: { set({ id }: { id: string }, m?: FloorMap) { if (id === "korridor") map = m; } } } as unknown as WorldContext, { wet });
  const he = actors.view(`figur-${HAUSMEISTER}`, "korridor")!.root, mop = Object.assign(new Object3D(), { name: "anchor:mopp" }), { frame } = stage.room("korridor");
  const place = (): [number, number] => { const [x, y] = frame.toPlan(he.position); return [x * U, y * U]; };
  he.add(mop);
  game.begin({ type: "setFlag", flag: "zimmer.betreten" }, { type: "setFlag", flag: "zimmer.gutta-draussen" }, { type: "changeRoom", room: "zimmer", spawn: "von-korridor" });
  travel.finish();
  const step = (sec = STEP) => {
    game.step(sec);
    const [x, z] = place(), [dx, dz] = sweep(wiped);
    if (game.marks().includes(`${SCENE}.wischt`) && !game.marks().includes(`${SCENE}.gewischt`)) wiped += sec;
    he.updateWorldMatrix(true, false);
    mop.position.copy(he.worldToLocal(frame.toWorld([(x + dx) / U, (z + dz) / U], wiped > 0 ? 0 : 0.2)));
    floor.update({ dt: sec, time: 0 });
  };
  return {
    ...game, step, place,
    run(sec: number, each: () => void = () => {}) { for (let i = 0; i < Math.round(sec / STEP); i++) { step(); each(); } },
    come: () => game.begin({ type: "changeRoom", room: "korridor", spawn: "von-zimmer" }),
    /** So nass ist der Boden dort, 0 bis 1. Ort in m */
    wetness(x: number, z: number) {
      const { image, area } = map!, { data, width, height } = image.image as { data: Uint8Array; width: number; height: number }, p = frame.toWorld([x / U, z / U], 0);
      const c = Math.floor(((p.x - area.x) / area.z) * width), r = Math.floor(((p.z - area.y) / area.w) * height);
      return data[2 * (r * width + c)]! / 255;
    },
    end: () => ({ flags: [...runtime.state.flags].sort(), sequences: [...runtime.state.cutscenes], speech: runtime.state.speech?.text, player: [runtime.state.player.x, runtime.state.player.y], he: place().map((v) => +v.toFixed(2)), marks: game.marks(), ui: game.ui() }),
  };
}
/** Bilder der Fenster auf dem Boden, die in der Insel liegen, alle 5 cm ein Punkt. Kamera in Metern des Raums */
function windowImages([cx, cy, cz]: readonly [number, number, number]): [number, number][] {
  const out: [number, number][] = [];
  for (const { id, at, elevation = 0, grey } of room.assets) if (id.startsWith("fenster-hoch")) {
    const [width, height] = grey![0]!.box, middle = at![0] * U;
    for (let h = elevation; h < elevation + height; h += 0.05) for (let x = middle - width / 2; x <= middle + width / 2; x += 0.05) {
      const k = cy / (cy + h), px = cx + (x - cx) * k, pz = cz * (1 - k);
      if (px > west && px < east && pz > north && pz < south) out.push([px, pz]);
    }
  }
  return out;
}

test("FA-E-41: Der Hausmeister sagt in der Szene genau seinen Satz, und nur beim ersten Betreten", (t) => {
  assert.deepEqual([errors, issues], [[], []]);
  const game = play(t), said: string[] = [];
  game.runtime.events.on("say", (e) => said.push(`${e.actor}: ${e.text}`));
  game.come(); game.run(30);
  game.go("zimmer", "von-korridor"); game.travel.finish(); game.come(); game.run(20);
  assert.deepEqual(said, [`figur-${HAUSMEISTER}: Nicht auf den frisch gewischten Boden!`]);
});

for (const late of [0, 3]) test(`FA-E-41: Nach dem Klick auf die Tür steht er schon vorn auf seinem Platz, und die Insel wartet trocken auf ihn${late ? ", auch wenn der Korridor erst lädt" : ""}`, (t) => {
  const game = play(t);
  if (late) game.ready.splice(game.ready.indexOf("korridor"), 1);
  game.come();
  if (late) { game.run(late); game.ready.push("korridor"); }
  game.step();
  const [x, z] = game.place();
  let ride = 0, near = Infinity;
  while (game.travel.active) {
    game.step(); ride += STEP;
    const [cx, , cz] = game.pose().position;
    if (game.stage.active.id === "korridor") near = Math.min(near, Math.hypot(cx - x, cz - z));
    assert.ok(Math.hypot(game.place()[0] - x, game.place()[1] - z) < 0.01, `bei ${ride.toFixed(1)} s verschoben`);
    assert.ok(game.wetness(...ISLAND) < 0.05, `bei ${ride.toFixed(1)} s nass`);
  }
  assert.ok(near > 0.6, `Die Kamera fährt ${near.toFixed(2)} m an ihm vorbei`);
  assert.ok(ride > 5 && z > south - 2 && game.wetness(3, 5) > 0.95, "volle Fahrt, er steht vorn, daneben ist es nass");
});

test("FA-E-41: Der Mopp legt mindestens 80 % der Fensterbilder frei, danach ist alles nass, und er steht an seinem Platz", (t) => {
  const game = play(t);
  game.come();
  while (game.travel.active) game.step();
  const from = game.pose().position, dry = windowImages(from);
  const part = (points: [number, number][], ok: (wet: number) => boolean) => points.filter(([x, z]) => ok(game.wetness(x, z))).length / points.length;
  assert.ok(dry.length > 400 && part(dry, (wet) => wet < 0.2) > 0.9, `vorher ist davon nichts zu sehen: ${part(dry, (wet) => wet < 0.2).toFixed(2)}`);
  while (!game.marks().includes(`${SCENE}.gewischt`)) game.step();
  const share = part(windowImages(game.pose().position), (wet) => wet > 0.8);
  assert.ok(share >= 0.8, `${(100 * share).toFixed(0)} %`);
  let last = game.place();
  while (game.runtime.state.cutscenes.length) { last = game.place(); game.step(); }
  assert.ok(Math.hypot(last[0] - home.x * U, last[1] - home.y * U) < 0.02, "Er kommt noch in der Szene an");
  game.run(10);
  assert.ok(dry.every(([x, z]) => game.wetness(x, z) === 1));
  assert.ok(Math.hypot(game.place()[0] - home.x * U, game.place()[1] - home.y * U) < 0.02);
});

for (const [name, aspect] of Object.entries({ "21:9": 21 / 9, "16:9": 16 / 9, "16:10": 1.6, "4:3": 4 / 3 })) test(`FA-E-41: Die Kamera übernimmt das letzte Bild der Türfahrt ohne Sprung, Fenster ${name}`, (t) => {
  const game = play(t), { camera } = game, last = new Vector3(), look = new Vector3();
  let fov = 0;
  camera.aspect = aspect;
  game.come();
  while (game.travel.active) { last.copy(camera.position); camera.getWorldDirection(look); ({ fov } = camera); game.step(); }
  game.step();
  const moved = camera.position.distanceTo(last), turned = (camera.getWorldDirection(new Vector3()).angleTo(look) * 180) / Math.PI;
  assert.ok(moved < 0.03 && turned < 0.1 && Math.abs(camera.fov - fov) < 0.1, `${moved.toFixed(2)} m, ${turned.toFixed(1)}°, Bildwinkel ${fov.toFixed(1)} auf ${camera.fov.toFixed(1)}`);
});

test("FA-E-41: Vom Klick auf die Tür bis zur normalen Ansicht schwenkt die Kamera höchstens 20 Grad je Sekunde, hinter der Tür schneidet sie", (t) => {
  const game = play(t), { camera } = game, look = new Vector3(), at = new Vector3(), cuts: string[] = [], dt = 1 / 60;
  game.run(2); // Vita kommt in ihrem Zimmer zur Ruhe
  game.come(); game.step(dt);
  let fastest = 0, near = Infinity;
  const vita = game.actors.view("player")!.root.position;
  while (game.travel.active || game.runtime.state.cutscenes.length) {
    camera.getWorldDirection(look); at.copy(camera.position);
    game.step(dt);
    near = Math.min(near, Math.hypot(vita.x - camera.position.x, vita.z - camera.position.z));
    if (camera.position.distanceTo(at) > 0.5) { cuts.push(game.travel.active ? "fahrt" : "szene"); continue; }
    fastest = Math.max(fastest, (camera.getWorldDirection(new Vector3()).angleTo(look) * 180) / Math.PI / dt);
  }
  assert.deepEqual(cuts, ["fahrt"]);
  assert.ok(fastest < MAX_SWING, `${fastest.toFixed(0)}°/s`);
  assert.ok(near > 0.6, `${near.toFixed(2)} m an Vita`);
});

test("FA-E-41: Schaut er am Ende auf, steht er an seinem Platz mit dem Gesicht zu uns, und die Kamera ruht", (t) => {
  const game = play(t), he = game.actors.view(`figur-${HAUSMEISTER}`, "korridor")!, shown: string[] = [], { setActivity } = he, front = game.stage.room("korridor").frame.yawOf("front");
  he.setActivity = (a) => { shown.push(a); setActivity(a); };
  game.come();
  while (game.travel.active || shown.at(-1) !== "aufschauen") game.step();
  game.run(0.2);
  const camera = game.camera.position.clone(), look = game.camera.quaternion.clone();
  for (let i = 0; i < 2.4 / STEP; i++) {
    game.step();
    assert.ok(Math.hypot(game.place()[0] - home.x * U, game.place()[1] - home.y * U) < 0.02 && Math.abs(Math.sin((he.root.rotation.y - front) / 2)) < 0.02);
    assert.ok(game.camera.position.distanceTo(camera) < 1e-3 && game.camera.quaternion.angleTo(look) < 1e-3);
  }
  assert.deepEqual([shown.at(-1), game.runtime.state.cutscenes], ["aufschauen", [SCENE]]);
});

test("FA-E-41: Mit „Bewegung verringern“ bleibt das letzte Bild der Türfahrt stehen, bis der Boden gewischt ist", (t) => {
  Object.assign(globalThis, { matchMedia: () => ({ matches: true }) });
  t.after(() => { delete (globalThis as { matchMedia?: unknown }).matchMedia; });
  const game = play(t), picture = () => [...game.camera.position.toArray(), ...game.camera.quaternion.toArray(), game.camera.fov].map((v) => v.toFixed(2)).join(" "), seen: string[] = [];
  game.come();
  let last = "";
  while (game.travel.active) { last = picture(); game.step(); }
  seen.push(picture());
  while (game.runtime.state.cutscenes.length) { game.step(); if (seen.at(-1) !== picture()) seen.push(picture()); }
  assert.equal(seen.length, 2, "ein Bild für das Wischen, ein Schnitt auf die normale Ansicht");
  assert.equal(seen[0], last);
});

test("FA-E-41: Zu 20 Zeitpunkten übersprungen, bleibt immer derselbe Endstand wie zu Ende gesehen", (t) => {
  const finish = (skip?: number) => {
    const game = play(t);
    game.come(); game.travel.finish();
    if (skip === undefined) game.run(30);
    else { game.run(skip); assert.deepEqual(game.runtime.state.cutscenes, [SCENE], `${skip} s`); game.skip(); game.step(); }
    const wetAtOnce = game.wetness(...ISLAND);
    game.run(3);
    return { ...game.end(), wet: [wetAtOnce, game.wetness(...ISLAND)] };
  };
  const whole = finish();
  assert.deepEqual([whole.wet, whole.sequences, whole.marks, whole.ui], [[1, 1], [], [], true]);
  for (let i = 0; i < 20; i++) assert.deepEqual(finish(0.1 + i * 0.8), whole, `nach ${(0.1 + i * 0.8).toFixed(1)} s`);
});
