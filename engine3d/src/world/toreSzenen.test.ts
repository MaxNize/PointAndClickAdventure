// Die beiden Szenen an den Toren: Das Rad rollt, das Licht erreicht Vita, das Gefährt kniet am Rand, der Koffer geht mit, das Rad rollt zurück.
// Wann etwas geschieht, sagt der Ablauf, wo das Rad gerade steht, seine Rechnung (assets-src/tore-rad/roll.ts).
import assert from "node:assert/strict";
import test from "node:test";
import { Euler, Object3D, Vector3 } from "three/webgpu";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { AXIS, EYE, FAR, GATE, OCULUS, RING, STONE } from "../../assets-src/tore-huelle/plan.ts";
import { rollAt, WHEEL } from "../../assets-src/tore-rad/roll.ts";
import { flowsOf, markTime, type Flow } from "../features/director/scenes/flow.ts";
import { placeAt } from "../features/director/scenes/plays/walk.ts";
import { content, roomOf, worlds } from "./kapitel1Stage.ts";
import { createRoomFrame } from "./roomFrame.ts";
import type { Scene } from "./sceneSchema.ts";
import { createWalkers } from "./walkers.ts";
import type { LoadedAsset } from "./assets.ts";
import { createRoomDrives } from "./drives.ts";

const world = worlds.get("tore")!, OPEN = "tor-oeffnen", CLOSE = "semester1-ende", VITA_AT = 3.5, FRAME = 1 / 30;
const sceneOf = (id: string): Scene => world.scenes[id]!, flowOf = (id: string): Flow => flowsOf(content, "cutscene", id)[0]!;
const when = (flow: Flow, kind: "set" | "clear", name: string): number => { const e = flow.events.find((x) => x.kind === kind && x.name === name); assert.ok(e, `${name} fehlt`); return e.t; };
const span = (from: number, to: number, step = FRAME) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const rolled = (t: number) => rollAt(Math.min(WHEEL.seconds, Math.max(0, t)));
/** Weg des Rads nach `t` Sekunden der Sequenz */
const wheelIn = (id: string) => { const flow = flowOf(id), start = id === OPEN ? when(flow, "set", "tore.offen") : when(flow, "clear", "tore.offen"); return (t: number) => rolled(id === OPEN ? t - start : WHEEL.seconds - (t - start)); };

/** Sieht das Auge auf der Achse einen Punkt draußen, frei neben dem Rad oder durch dessen Fenster? */
function seenThrough(p: Vector3, eyeZ: number, roll: number): "frei" | "fenster" | undefined {
  const cut = (z: number) => { const s = (eyeZ - z) / (eyeZ - p.z); return [AXIS + (p.x - AXIS) * s, GATE.y + (p.y - GATE.y) * s] as const; };
  if ([0, -GATE.deep].some((z) => { const [x, y] = cut(z); return y < 0 || Math.hypot(x - AXIS, y - GATE.y) > GATE.r; })) return undefined;
  const [x, y] = cut(WHEEL.front), off = Math.hypot(x - AXIS + roll, y - GATE.y);
  return off < OCULUS ? "fenster" : off > WHEEL.r ? "frei" : undefined;
}

/** Verdeckt der Punkt vom Auge aus das, was man vom Stein sieht? Den unteren Teil verdeckt schon sein Ring. */
function beforeStone(p: Vector3, eyeZ: number): boolean {
  const z = -28.6, scale = (eyeZ - z) / (eyeZ - p.z) / ((EYE[2] - z) / FAR), u = (p.x - AXIS) * scale, v = (p.y - EYE[1]) * scale;
  return Math.hypot(u, v) < STONE && v > -RING.b * Math.sqrt(1 - (u / RING.a) ** 2);
}
/** Umriss des Gefährts (m, vorn ist +z), am Modell abgelesen: Kabine, sechs Beine, Fühler */
const OUTLINE = [
  ...[-0.95, 0, 0.95].flatMap((x) => [0.9, 1.75, 2.6].flatMap((y) => [-1.49, 0, 1.49].map((z) => new Vector3(x, y, z)))),
  ...[-1.37, 1.37].flatMap((x) => [0.1, 0.7, 1.3].flatMap((y) => [-1.72, 0, 1.72].map((z) => new Vector3(x, y, z)))),
  new Vector3(0, 1.3, 1.88),
];
/** Das Gefährt ohne Modell: Weg und Zeiten stimmen auch so. */
function vehicle() {
  const root = new Object3D(), walkers = createWalkers(world, createRoomFrame({ ...world.frame, position: [0, 0, 0] }), () => ({ root, node: () => undefined }) as unknown as LoadedAsset), walker = walkers.all.get("gefaehrt")!;
  const corners = () => { walkers.apply(); return OUTLINE.map((p) => p.clone().applyEuler(new Euler(0, root.rotation.y, 0)).add(new Vector3(root.position.x, 0, root.position.z))); };
  return { walkers, walker, corners };
}
const sent = (flags: string[]) => evalCondition(world.signals["gefaehrt-kommt"]!.when, { flags: new Set(flags), inventory: new Map() });

test("FA-E-41: Das Gefährt läuft erst los, wenn das Licht da ist, kommt frei am Rand ins Bild, nie hinter das Fenster des Rads und nie vor den Stein", () => {
  const { walkers, walker, corners } = vehicle(), wheel = wheelIn(OPEN), flow = flowOf(OPEN), bright = when(flow, "set", "tore.hell"), out = new Set<string>();
  assert.deepEqual([sent(["tore.offen"]), sent(["tore.offen", "tore.hell"])], [false, true]);
  let shown = 0;
  for (const t of span(0, flow.t)) {
    const on = t >= bright; walkers.sync(new Map([["gefaehrt", { on, kneel: on }]]), { snap: t === 0 }); walkers.update(FRAME);
    for (const p of corners()) for (const eye of [18, 15.5]) {
      const seen = seenThrough(p, eye, wheel(t));
      if (seen === "fenster") out.add("durch das Fenster"); if (seen === "frei") shown++;
      if (seen && beforeStone(p, eye)) out.add("vor dem Stein");
    }
  }
  assert.deepEqual([...out], []); assert.ok(shown > 100, "nie im Bild");
  assert.equal(walker.kneeling, 1);
});

test("FA-E-41: Das Gefährt kniet, bevor Cura losgeht, und verschwindet erst, wenn das Rad es ganz verdeckt", () => {
  const { walkers, walker, corners } = vehicle(), flow = flowOf(OPEN), way = new Map([["gefaehrt", { on: true, kneel: true }]]);
  walkers.sync(way, { snap: false });
  const down = span(0, 20).find(() => { walkers.update(FRAME); return walker.kneeling >= 1; })!;
  assert.ok(when(flow, "set", "tore.hell") + down < when(flow, "set", "tore.cura"), `kniet nach ${down.toFixed(1)} s`);
  // Beim Schließen: am Platz, bis die Marke fällt, danach wieder am Anfang des Wegs. Nichts davon ist im Fenster des Rads zu sehen.
  const end = flowOf(CLOSE), gone = markTime(sceneOf(CLOSE), "gedeckt", end)!, wheel = wheelIn(CLOSE), out = new Set<string>();
  assert.equal(sent(["tore.offen", "tore.hell", "szene.semester1-ende.gedeckt"]), false);
  for (const t of span(when(end, "clear", "tore.offen"), end.t)) {
    walkers.sync(new Map([["gefaehrt", { on: t < gone, kneel: t < gone }]]), { snap: true });
    for (const p of corners()) for (const eye of [18, 17, 16, 15.5]) {
      const seen = seenThrough(p, eye, wheel(t));
      if (seen === "fenster") out.add("durch das Fenster"); if (seen === "frei" && Math.abs(t - gone) < 0.1) out.add("springt sichtbar");
    }
  }
  assert.deepEqual([...out], []);
});

test("FA-E-41: Überspringt jemand das Öffnen nach 1 s, ist das Rad gerollt, der Hof hell und die Dämmerung weg, ohne dass etwas nachläuft", () => {
  const drives = createRoomDrives(world, roomOf("tore"), undefined, () => WHEEL.seconds), state = (...flags: string[]) => ({ flags: new Set(["tore.betreten", "tore.gelaeutet", ...flags]), inventory: new Map<string, number>() });
  const set = flowOf(OPEN).events.flatMap((e) => (e.kind === "set" ? [e.name] : []));
  const now = () => ({ rad: drives.clips.find((c) => c.asset === "tore-rad")!.time, hof: drives.lightLevel("hofschein"), mauer: drives.lightLevel("mauerschein"), himmel: drives.lightLevel("himmel"), laterne: drives.lightLevel("laterne", true), daemmerung: drives.shown.get("part:daemmerung") });
  drives.sync(state(), { snap: true });
  drives.sync(state("tore.schloss", `szene.${OPEN}`)); drives.update(1);
  assert.deepEqual(now(), { rad: 0, hof: 0, mauer: 0, himmel: 0, laterne: 1, daemmerung: 1 });
  drives.sync(state(...set)); drives.sync(state(...set), { arrive: true });
  const there = { rad: WHEEL.seconds, hof: 1, mauer: 1, himmel: 1, laterne: 0, daemmerung: 0 };
  assert.deepEqual(now(), there);
  drives.update(3);
  assert.deepEqual(now(), there);
});

test("FA-E-41: Die Laterne geht aus, wenn das Licht Vita erreicht", () => {
  // Der Strahl von der Lampe zu ihrer Brust: Wo er die Ebene des Rads schneidet, muss es vorbei sein.
  const lamp = new Vector3(...world.lights.morgen!.position!), chest = new Vector3(AXIS, 1.1, VITA_AT), at = lamp.lerp(chest, (WHEEL.front - lamp.z) / (chest.z - lamp.z));
  const lit = span(0, WHEEL.seconds).find((t) => Math.hypot(at.x - AXIS + rolled(t), at.y - GATE.y) > WHEEL.r)!, flow = flowOf(OPEN), off = when(flow, "set", "tore.hell") - when(flow, "set", "tore.offen");
  assert.ok(Math.abs(lit - off) < 0.5, `Licht nach ${lit.toFixed(2)} s, Laterne nach ${off.toFixed(2)} s`);
});

test("FA-E-41: Der Koffer ist in jedem Schritt genau einmal da, bis Vita fort ist", () => {
  const flags = new Set(["tore.betreten", "tore.offen", "tore.hell", "tore.cura", "tore.verabschiedet"]), state = { flags, inventory: new Map() }, give = world.gives.koffer!, many: number[] = [];
  const count = () => Number(evalCondition(roomOf("tore").parts!["koffer-da"]!.visibleIf!, state)) + Number(evalCondition(give.held!, state));
  assert.deepEqual([give.asset, give.from, give.to], ["tore-koffer-hand", "player", undefined]);
  many.push(count());
  for (const step of content.cutscenes.get(CLOSE)!.steps) { if (step.type === "setFlag") flags.add(step.flag); if (step.type === "clearFlag") flags.delete(step.flag); if (flags.has("tore.fort")) break; many.push(count()); }
  assert.ok(many.length > 3); assert.deepEqual([...new Set(many)], [1]);
});

test("FA-E-41: Rad und Figuren bleiben 25 cm auseinander, solange es rollt", () => {
  const out = [OPEN, CLOSE].flatMap((id) => {
    const scene = sceneOf(id), flow = flowOf(id), wheel = wheelIn(id), last = new Map<string, readonly [number, number]>();
    return (scene.plays ?? []).flatMap((play) => {
      if (play.do !== "figure") return [];
      const start = markTime(scene, play.mark, flow) ?? 0;
      return span(start, flow.t).flatMap((t) => {
        const [x, z] = placeAt(play, t - start), mid = AXIS - wheel(t), near = Math.hypot(Math.max(0, Math.abs(x - mid) - WHEEL.r), Math.max(0, z - WHEEL.front, WHEEL.back - z));
        last.set(play.who, [x, z]);
        return near < 0.25 ? [`${id}: ${play.who} ${near.toFixed(2)} m bei ${t.toFixed(1)} s`] : [];
      }).slice(0, 1);
    });
  });
  assert.deepEqual(out, []);
});

test("FA-E-41: Beide sind hinter dem linken Rand des Tors verschwunden, bevor Cura fehlt und das Rad zurückrollt", () => {
  const scene = sceneOf(CLOSE), flow = flowOf(CLOSE), gone = when(flow, "set", "tore.fort"), walks = scene.plays!.flatMap((p) => (p.do === "figure" ? [p] : []));
  assert.equal(walks.length, 2);
  const cura = sceneOf(OPEN).plays!.flatMap((p) => (p.do === "figure" && p.who === "cura-lana-adoptivmutter" ? [placeAt(p, 0)] : []))[0]!;
  const spots = [cura, ...walks.map((p) => placeAt(p, gone - markTime(scene, p.mark, flow)!))];
  // 35 cm: Ellbogen, Rock und Koffer
  assert.deepEqual(spots.flatMap(([x, z]) => [0.1, 0.9, 1.6].flatMap((y) => [18, 15.5].filter((eye) => seenThrough(new Vector3(x + 0.35, y, z), eye, WHEEL.travel)).map(() => `${x} / ${z} ist noch zu sehen`))), []);
});

test("FA-E-34: Warm ist an den Toren nur die Laterne", () => {
  const warm = Object.entries(world.lights).flatMap(([name, { color }]) => (color && parseInt(color.slice(1, 3), 16) > parseInt(color.slice(5, 7), 16) ? [name] : []));
  assert.deepEqual(warm.sort(), ["laterne", "laternenschein"]);
});

test("FA-E-41: Solange Vita mit dem Koffer geradeaus geht, sieht die Kamera sie von der Seite, nicht von hinten", () => {
  const scene = sceneOf(CLOSE), flow = flowOf(CLOSE), walk = scene.plays!.flatMap((p) => (p.do === "figure" && p.who === "player" ? [p] : []))[0]!, start = markTime(scene, walk.mark, flow)!;
  const cuts = scene.shots.map((shot) => ({ from: shot.mark === undefined ? 0 : markTime(scene, shot.mark, flow)! + (shot.after ?? 0), eye: (shot.path as { position: number[] }[])[0]!.position })), out: string[] = [];
  let seen = 0;
  for (const t of span(when(flow, "set", "tore.koffer"), when(flow, "set", "tore.fort"))) {
    const [x, z] = placeAt(walk, t - start), [nx, nz] = placeAt(walk, t - start + 0.1), { eye } = cuts.filter((c) => c.from <= t).at(-1)!;
    if (cuts.filter((c) => c.from <= t).length === 1 || Math.hypot(nx - x, nz - z) < 0.05) continue;
    const off = Math.abs(((Math.atan2(nx - x, nz - z) - Math.atan2(x - eye[0]!, z - eye[2]!)) * 180) / Math.PI) % 360, angle = Math.min(off, 360 - off);
    seen++;
    if (angle < 15) out.push(`${angle.toFixed(0)}° bei ${t.toFixed(1)} s`);
  }
  // Beim Abbiegen dreht sie sich einmal an der Blickrichtung vorbei. Dort liegt der Schnitt.
  assert.ok(seen > 60); assert.ok(out.length <= 6, out.slice(0, 7).join(", "));
});

test("FA-E-40: Bei geschlossenem Tor leuchtet die Inschrift nicht, die Laterne nimmt ihre Flamme mit, und das Gefährt wird nicht gezeichnet", () => {
  const drives = (part: string) => world.parts[part]!.drives!;
  assert.ok(drives("tor-offen").some((d) => d.do === "glow" && d.node === "pivot:tore-inschrift-reif" && d.off === 0 && d.on > 0));
  for (const part of ["laterne-an", "koffer-da"]) assert.ok(drives(part).some((d) => d.do === "show" && d.node === `part:${part}`), part);
  assert.ok(world.signals["gefaehrt-kommt"]!.drives.some((d) => d.do === "show" && d.node === world.walkers.gefaehrt!.body));
});
