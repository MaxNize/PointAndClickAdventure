// Die Sanduhr der Prüfung (FA-E-65), gerechnet aus Kern, beigabe.json und gebautem Modell: Der Sand folgt der Uhr des Kerns und liegt dabei
// immer am Glas, und beim Umdrehen stößt sie weder an den Tisch noch an ein Gerät.
import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { readGauge } from "@engine/core/state/gauges.ts";
import { type Mesh, type Object3D, Vector3 } from "three";
import { createKit } from "../../assets-src/kit/index.ts";
import aufgaben from "../../assets-src/pruefungsaufgaben/index.ts";
import { DEEP, FLOOR, glassAt, HIGH, NECK, WIDE } from "../../assets-src/pruefungssanduhr/form.ts";
import sanduhr from "../../assets-src/pruefungssanduhr/index.ts";
import { devices } from "../../assets-src/pruefungstisch/geraete.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createDriveTarget } from "./applyDrives.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const { content, worlds } = loadGame(GAMES.kapitel1!), world = worlds.get("pruefungssaal")!, { def } = content.rooms.get("pruefungssaal")!, SECONDS = content.clocks.get("schwefel")!.def.seconds;
const START = { type: "startClock", clock: "schwefel" } as const, FLAGS = ["kapitel1.begonnen", "zeit.s1w19", "k1.r05.begonnen"], TURNED = "k1.r05.umgedreht";
const MODEL: Object3D = await sanduhr.build(createKit(sanduhr.id).kit);
let root = MODEL;
const node = (name: string) => root.getObjectByName(name);

function points(from: Object3D, frame: "world" | "clock" = "world"): Vector3[] {
  const out: Vector3[] = [], to = node("pivot:sanduhr")!;
  root.updateMatrixWorld(true);
  from.traverse((o) => { const p = (o as Mesh).geometry?.attributes.position; for (let i = 0; p && i < p.count; i++) { const v = new Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); out.push(frame === "clock" ? to.worldToLocal(v) : v); } });
  return out;
}

/** Der Raum samt Kern, ohne Browser. `flags`: was beim Betreten schon gilt */
function enter(flags: readonly string[] = []) {
  root = MODEL.clone();
  const runtime = createRuntime(content, { room: "pruefungssaal", spawn: "von-korridor" }), { state } = runtime;
  for (const f of [...FLAGS, ...flags]) runtime.setFlag(f);
  const drives = createRoomDrives(world, def, undefined, undefined, undefined, (name, s) => readGauge(content, s, name)), put = createDriveTarget(drives, node);
  const frame = (sec: number, snap = false) => { drives.sync(state, { snap }); drives.update(sec); put(); };
  frame(0, true);
  return { runtime, drives, frame, pass: (sec: number) => { for (let t = 0; t < sec * 20; t++) runtime.tick(50); frame(0.05); } };
}
const rest = (g: ReturnType<typeof enter>) => readGauge(content, g.runtime.state, "clock.schwefel")!, across = (p: Vector3) => Math.hypot(p.x, p.z);

test("FA-E-65: Der Sand folgt der Uhr, liegt in jedem Augenblick am Glas, und oben und unten zusammen ist es immer gleich viel", () => {
  const game = enter([TURNED]), top = node("pivot:sand-oben")!, heap = node("pivot:sand-unten")!, seen: number[] = [];
  game.runtime.runEffects([START]);
  for (let i = 0; i <= 40; i++) {
    const left = rest(game), at = `Rest ${left.toFixed(3)}`, sand = points(top, "clock"), high = Math.max(...sand.map((p) => p.y)), rim = sand.filter((p) => p.y > high - 1e-6);
    seen.push(high);
    for (const p of sand) assert.ok(across(p) <= glassAt(p.y) + 1e-6, `${at}: ragt durchs Glas`);
    // Ganz am Ende, in den letzten zwei Tausendsteln, liegt er im Hals. Vorher sieht man eine Lücke von mehr als 2 mm.
    assert.ok(Math.min(...rim.map((p) => glassAt(high) - across(p))) < (left > 0.002 ? 0.002 : 0.006), `${at}: Lücke zwischen Sand und Glas`);
    assert.ok(Math.abs(high / DEEP - Math.sqrt(left)) < 0.025, `${at}: steht ${(high * 100).toFixed(1)} cm hoch`);
    for (const p of points(heap, "clock")) assert.ok(p.y >= FLOOR - NECK - 1e-6 && across(p) <= glassAt(p.y) + 1e-6, `${at}: Kegel ragt durchs Glas`);
    const { x, y } = top.scale, sum = x * x * y + heap.scale.x ** 3;
    assert.ok(Math.abs(sum - 1) < 0.05, `${at}: Menge ${sum.toFixed(3)}`);
    game.pass(SECONDS / 40);
  }
  assert.ok(seen.every((h, i) => !i || h < seen[i - 1]! - 1e-4 || seen[i - 1]! < 0.01), "er sinkt in jedem Schritt");
  assert.equal(rest(game), 0);
});

test("FA-E-65: Der Strahl ist genau so lange zu sehen, wie der Sand rinnt", () => {
  const game = enter([TURNED]), stream = node("part:sand-strahl")!, look = (): [boolean, boolean] => { game.frame(0.3); return [stream.visible, game.runtime.state.flags.has("clock.schwefel.runs")]; };
  assert.deepEqual(look(), [false, false], "vor dem Start");
  game.runtime.runEffects([START]);
  game.pass(5);
  assert.deepEqual(look(), [true, true]);
  game.runtime.runEffects([{ type: "startDialog", dialog: "raetsel-r05-spiel" }]);
  game.pass(1);
  assert.deepEqual([look(), rest(game) > 0.95], [[false, false], true], "im Gespräch steht sie");
  const late = enter([TURNED]);
  late.runtime.runEffects([START]);
  late.pass(SECONDS + 1);
  late.frame(0.3);
  assert.deepEqual([stream.visible, late.runtime.state.flags.has("clock.schwefel.10")], [false, true], "abgelaufen");
});

test("FA-E-65: Geladen steht der Sand sofort so hoch wie gespeichert", () => {
  enter([TURNED, "clock.schwefel.on", ...[1, 2, 3, 4, 5].map((n) => `clock.schwefel.${n}`)]);
  assert.ok(Math.abs(node("pivot:sand-oben")!.scale.x - 0.5 ** 0.25) < 0.01);
  assert.equal(node("pivot:sanduhr")!.rotation.z, 0);
});

const lowest = () => Math.min(...points(node("pivot:sanduhr")!).map((p) => p.y));
/** Bilder des Umdrehens: Winkel in Grad und Hub über der Ruhelage */
function turn() {
  const game = enter(), pivot = node("pivot:sanduhr")!, before = { deg: (pivot.rotation.z * 180) / Math.PI, sand: Math.max(...points(node("pivot:sand-oben")!).map((p) => p.y)) }, frames: { deg: number; up: number; low: number }[] = [];
  const { steps } = content.cutscenes.get("r05-sanduhr")!, at = steps.findIndex((s) => s.type === "setFlag"), wait = steps.slice(at).reduce((ms, s) => ms + (s.type === "wait" ? s.ms : 0), 0) / 1000;
  game.runtime.setFlag(TURNED);
  for (let t = 0; t < wait + 1; t += 1 / 60) { game.frame(1 / 60); frames.push({ deg: (pivot.rotation.z * 180) / Math.PI, up: pivot.position.y - NECK, low: lowest() }); }
  return { before, frames, wait };
}

test("FA-E-65: Vor der Prüfung steht sie kopf, der ganze Sand liegt unten. Umgedreht steht sie still, bevor er rinnt", () => {
  const { before, frames, wait } = turn(), after = frames.slice(Math.ceil(wait * 60));
  assert.equal(Math.round(before.deg), 180);
  assert.ok(before.sand <= NECK + 1e-6, "Sand über dem Hals");
  assert.ok(after.length > 50 && after.every(({ deg, up }) => deg < 0.2 && up < 0.0005), JSON.stringify(after[0]));
  assert.deepEqual(content.cutscenes.get("r05-sanduhr")!.steps.at(-1), START);
});

test("FA-E-65: Beim Umdrehen fährt keine Ecke in den Tisch, sie schwebt nicht hoch darüber und dreht sich ruhig", () => {
  const { frames } = turn(), speed = frames.map(({ deg }, i) => (i ? Math.abs(deg - frames[i - 1]!.deg) * 60 : 0));
  assert.ok(Math.min(...frames.map((f) => f.low)) > -0.0003, `${(Math.min(...frames.map((f) => f.low)) * 1000).toFixed(1)} mm`);
  assert.ok(Math.max(...frames.map((f) => f.up)) < 0.035);
  assert.ok(Math.max(...speed) < 225, `${Math.max(...speed).toFixed(0)} Grad je Sekunde`);
  assert.ok(frames.every(({ deg }, i) => !i || deg <= frames[i - 1]!.deg + 1e-6), "sie schwingt zurück");
});

test("FA-E-65: Sie steht ganz auf dem Tisch und hat beim Umdrehen Platz neben Büchern und Schalen", async () => {
  const at = (id: string) => world.assets.find((a) => a.id === id)!, own = at("pruefungssanduhr"), near = (id: string, v: Vector3) => new Vector3(v.x + (at(id).at![0]! - own.at![0]!) / 200, v.y + (at(id).elevation ?? 0) - own.elevation!, v.z + (at(id).at![1]! - own.at![1]!) / 200);
  const all = (o: Object3D) => { const out: Vector3[] = []; o.updateMatrixWorld(true); o.traverse((m) => { const p = (m as Mesh).geometry?.attributes.position; for (let i = 0; p && i < p.count; i++) out.push(new Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); }); return out; };
  const kit = createKit("pruefungstisch").kit, table = Object.values(devices(kit)).flat().flatMap((g) => { const p = g.attributes.position!; return Array.from({ length: p.count }, (_, i) => near("pruefungstisch", new Vector3().fromBufferAttribute(p, i))); });
  const tasks = all(await aufgaben.build(createKit(aufgaben.id).kit)).map((v) => near("pruefungsaufgaben", v));
  // Überstrichener Raum: eine Scheibe um die Mitte, so dick wie die Uhr
  const reach = Math.hypot(HIGH, WIDE) / 2 + 0.01, hit = [...table, ...tasks].filter((v) => v.y > 0 && Math.abs(v.z) < WIDE / 2 + 0.01 && Math.hypot(v.x, v.y - NECK) < reach);
  assert.ok(table.length > 1000 && tasks.length > 1000);
  assert.equal(hit.length, 0, `stößt an bei ${hit[0]?.toArray().map((v) => v.toFixed(3)).join(" / ")}`);
  // Die Platte des Tisches endet 1,30 m rechts seiner Mitte
  assert.ok((own.at![0]! - at("pruefungstisch").at![0]!) / 200 + WIDE / 2 <= 1.3, "ragt über die Tischkante");
});
