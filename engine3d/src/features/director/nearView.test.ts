// Nahe Ansicht eines Raums (FA-E-41): ruhig hin und zurück, auch unterbrochen, kein Pendeln, unter dem Pult verdeckt. Gerechnet mit dem Prüfungstisch.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { goalAt, type CameraGoal } from "../../world/viewCamera.ts";
import { roomOf, worlds } from "../../world/kapitel1Stage.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import { standardView } from "../../world/standardView.ts";
import { createDesk } from "./desk.ts";
import { createFollowCamera } from "./follow.ts";
import { nearWanted } from "./nearPlace.ts";
import { createNearView, CUTS_APART, DWELL, ZOOM, type NearGoal, type NearMode } from "./nearView.ts";
import { calmOf, LIMITS, type Calm } from "./scenes/calm.ts";
import { createGlide, viewOf, zoom } from "./scenes/glide.ts";

const goal = (position: [number, number, number], target: [number, number, number], fov: number): CameraGoal => ({ position: new Vector3(...position), target: new Vector3(...target), fov });
const world = worlds.get("pruefungssaal")!, { standard, pruefungstisch } = world.cameras;
const HOME = goal(standard!.position, standard!.target, standard!.fov), NEAR: NearGoal = { name: "pruefungstisch", goal: goal(pruefungstisch!.position, pruefungstisch!.target, pruefungstisch!.fov) };
const DT = 0.02;
/** Unter den Grenzen, ohne die Luft aus `isCalm`: Hier wird jedes Bild gemessen. */
const isCalm = (calm: readonly Calm[]) => calm.every((c) => (Object.keys(LIMITS) as (keyof typeof LIMITS)[]).every((of) => Math.abs(c[of]) <= LIMITS[of]));

/** Spielt `sec` Sekunden. `wants` und `mode` je Zeit */
function run(sec: number, wants: (t: number) => boolean, { mode = () => "free", still = false }: { mode?(t: number): NearMode; still?: boolean } = {}) {
  const near = createNearView(), frames: CameraGoal[] = [];
  for (let i = 0; i <= sec / DT; i++) frames.push(near.update(i ? DT : 0, HOME, { wanted: wants(i * DT) ? NEAR : undefined, mode: mode(i * DT), still }).goal);
  const at = (t: number) => { const { position: p, target: q } = frames[Math.min(frames.length - 1, Math.max(0, Math.round(t / DT)))]!; return { position: p.toArray(), target: q.toArray() }; };
  const zooms = frames.slice(1).map((f, i) => Math.abs(zoom(f.fov) - zoom(frames[i]!.fov)) / DT);
  return { near, frames, calm: calmOf(at, 0, sec, DT), fastest: Math.max(...zooms), jumps: frames.slice(1).flatMap((f, i) => (f.position.distanceTo(frames[i]!.position) > 0.2 ? [(i + 1) * DT] : [])) };
}
const same = (a: CameraGoal, b: CameraGoal) => a.position.distanceTo(b.position) < 1e-6 && a.target.distanceTo(b.target) < 1e-6 && Math.abs(a.fov - b.fov) < 1e-9;
/** Erstes Bild ab `t`, das genau `b` zeigt */
const reached = (frames: readonly CameraGoal[], b: CameraGoal, t = 0) => frames.findIndex((f, i) => i * DT >= t && same(f, b)) * DT;

test("FA-E-41: Die Kamera fährt in höchstens 4,8 s ruhig an den Tisch und steht dort genau auf der nahen Ansicht, zurück ebenso", (t) => {
  const { frames, calm, fastest } = run(12, (at) => at < 6), there = reached(frames, NEAR.goal), back = reached(frames, HOME, 6);
  t.diagnostic(`hin nach ${there.toFixed(1)} s, zurück nach ${(back - 6).toFixed(1)} s, Bildwinkel höchstens ${(100 * fastest).toFixed(0)} % je s`);
  assert.ok(there > 0 && there <= 4.8 && back - 6 <= 4.8, `${there} s, ${back} s`);
  assert.ok(isCalm(calm), JSON.stringify(calm.find((c) => !isCalm([c]))));
  assert.ok(fastest <= ZOOM * 1.01, `${fastest}`);
});

test("FA-E-41: Wer mitten in der Fahrt umkehrt, bekommt weder Ruck noch Sprung, egal wann", () => {
  for (let turn = 0.4; turn < 5; turn += 0.3) for (const again of [0.4, 1.1, 2.5]) {
    const { calm, frames } = run(turn + again + 12, (t) => t < turn || t > turn + again), bad = calm.filter((c) => !isCalm([c]));
    assert.deepEqual(bad.map((c) => [c.t.toFixed(2), c.pull.toFixed(2), c.pan.toFixed(1), c.twist.toFixed(1)]), [], `Umkehr nach ${turn.toFixed(1)} s, wieder hin nach ${again} s, Grenzen ${JSON.stringify(LIMITS)}`);
    assert.ok(same(frames.at(-1)!, NEAR.goal));
  }
});

test("FA-E-41: Schnelles Hin und Her bewegt die Kamera gar nicht, langsameres nur ruhig", () => {
  const quick = run(6, (t) => Math.floor(t / (DWELL - 0.04)) % 2 === 1);
  assert.ok(quick.frames.every((f) => same(f, HOME)));
  for (const every of [0.36, 0.5, 0.8]) {
    const { calm } = run(8, (t) => Math.floor(t / every) % 2 === 0);
    assert.ok(isCalm(calm), `alle ${every} s: ${JSON.stringify(calm.find((c) => !isCalm([c])))}`);
  }
});

test("FA-E-41: Mit „Bewegung verringern“ schneidet sie, zwei Schnitte liegen mindestens 1 s auseinander", () => {
  const { jumps, frames } = run(8, (t) => t < 2 || t > 2.25, { still: true });
  assert.equal(jumps.length, 1, "Der kurze Klick woandershin zeigt sich nicht");
  assert.ok(same(frames.at(-1)!, NEAR.goal));
  const busy = run(8, (t) => Math.floor(t / 0.4) % 2 === 0, { still: true }).jumps;
  assert.ok(busy.length > 1 && busy.slice(1).every((t, i) => t - busy[i]! >= CUTS_APART - 1e-6), busy.join());
  // Gleich nach dem Schnitt zurück aus einem Gespräch kommt nicht noch einer.
  assert.ok(run(4, (t) => t > 1.05, { still: true, mode: (t) => (t < 1 ? "cover" : "free") }).jumps[0]! >= 1 + CUTS_APART - DT);
});

test("FA-E-41: Unter einem Bild, das alles verdeckt, springt sie mit. Scheint sie noch durch oder kehrt die Kamera zurück, wartet sie", () => {
  const { frames, jumps } = run(3, () => true, { mode: () => "cover" });
  assert.ok(same(frames[0]!, NEAR.goal) && jumps.length === 0);
  const held = run(8, () => true, { mode: (t) => (t < 3 ? "hold" : "free") });
  assert.ok(held.frames.slice(0, 3 / DT).every((f) => same(f, HOME)) && isCalm(held.calm) && same(held.frames.at(-1)!, NEAR.goal));
  // Eine Fahrt, die schon läuft, geht unter einer Szene weiter, die gerade erst über sie wächst.
  const under = run(8, (t) => t < 1, { mode: (t) => (t < 1 ? "free" : "hold") });
  assert.ok(isCalm(under.calm) && same(under.frames.at(-1)!, NEAR.goal));
});

test("FA-E-41: Nach dem Laden steht sie gleich nah, Drehen und Zoomen gelten auch dort", () => {
  const follow = createFollowCamera(), frame = createRoomFrame(world.frame), room = { frame, view: standardView(world), world }, body = frame.toWorld([885, 630]), now = { mode: "free", still: false } as const;
  const near = { name: "pruefungstisch", goal: goalAt(frame, { cameras: { standard: pruefungstisch! } }, [885, 630]) };
  follow.snap(near);
  const first = follow.update(0, room, body, { wanted: near, ...now });
  assert.ok(same(first, near.goal));
  assert.equal(follow.near.name, "pruefungstisch");
  follow.steer({ yaw: 10, zoom: 0.8 });
  let last = first;
  for (let i = 0; i < 50; i++) last = follow.update(DT, room, body, { wanted: near, ...now });
  assert.ok(last.position.distanceTo(first.position) > 0.5);
  // Heranzoomen zielt weiter auf Schale und Uhr, nicht auf Vitas Rücken.
  assert.ok(last.target.distanceTo(first.target) < 0.05, `${last.target.distanceTo(first.target)}`);
});

test("FA-E-41: Das Pult sagt, ob die Folgekamera zu sehen ist und ob die Kamera gerade zurückkehrt", () => {
  const desk = createDesk(() => HOME), seen = () => [desk.covered, desk.returning];
  assert.deepEqual(seen(), [false, false]);
  const cut = desk.claim("dialog", 10);
  cut.cut(NEAR.goal); desk.update(DT);
  assert.deepEqual(seen(), [true, false]);
  cut.release(1); desk.update(DT);
  assert.deepEqual(seen(), [false, true]);
  desk.update(1);
  assert.deepEqual(seen(), [false, false]);
  const over = desk.claim("szene", 20);
  over.cut(() => over.under()); desk.update(DT);
  assert.deepEqual(seen(), [false, false], "wer über dem Bild darunter wächst, verdeckt es nicht");
  over.release(0);
  const ride = desk.claim("fahrt", 20);
  ride.move({ to: NEAR.goal, sec: 1 }); desk.update(0.5);
  assert.equal(desk.covered, false);
  desk.update(0.6);
  assert.equal(desk.covered, true);
  const glide = createGlide(viewOf([0, 0, 9], [0, 0, 0], 30));
  glide.go(0, () => viewOf([0, 0, 5], [0, 0, 0], 30), 3);
  assert.deepEqual([0, 2.9, 3].map(glide.covered), [false, false, true]);
});

const EXAM = ["k1.r05.schwer", "k1.r05.umgedreht"], def = roomOf("pruefungssaal"), spot = (h: string) => { const { x, y } = def.hotspots![h]!.walkTo; return [x, y] as [number, number]; };
/** Welche Ansicht gilt, wenn Vita bei `at` steht und nach `to` geht */
const wanted = (at: [number, number], to?: [number, number], { flags = EXAM, shown, loaded }: { flags?: string[]; shown?: string; loaded?: boolean } = {}) =>
  nearWanted(world, def, { player: { x: at[0], y: at[1], facing: "back", path: to ? [to] : [] }, flags: new Set(["zeit.s1w19", ...flags]), inventory: new Map() }, shown, loaded);

test("FA-E-41: Nah ist es ab der Wahl der schweren Aufgabe, solange nichts verdorben und nichts gelöst ist", () => {
  const table = spot("hotspot-schwefel"), chosen = spot("hotspot-aufgabe");
  assert.equal(wanted(chosen, undefined, { flags: ["k1.r05.schwer"] }), "pruefungstisch", "gleich nach dem Gespräch");
  assert.equal(wanted(table), "pruefungstisch");
  for (const flags of [[], ["k1.r05.leicht"], [...EXAM, "k1.r05.klumpen"], [...EXAM, "k1.r05.geloest"]]) assert.equal(wanted(table, undefined, { flags }), undefined, flags.join());
});

test("FA-E-41: Es zählt das Ziel des Wegs. Ein Klick aufs Regal wirkt sofort, einer auf den Boden erst nach 1 m", () => {
  const table = spot("hotspot-schwefel"), shelf = spot("hotspot-vorrat"), shown = "pruefungstisch", off = (cm: number): [number, number] => [table[0] - cm / 0.5, table[1]];
  assert.equal(wanted(table, shelf, { shown }), undefined);
  assert.equal(wanted(shelf, table), shown);
  assert.equal(wanted(table, spot("hotspot-sanduhr"), { shown }), shown);
  const floor: [number, number] = [500, 760];
  assert.equal(wanted(table, floor, { shown }), shown);
  assert.equal(wanted(off(95), floor, { shown }), shown);
  assert.equal(wanted(off(105), floor, { shown }), undefined);
  // Wer schon weg war, kommt nur zum Tisch zurück, nicht im Vorbeigehen. Nach dem Laden ist noch nichts zu sehen, da genügt 1 m.
  assert.deepEqual([wanted(off(80)), wanted(off(80), undefined, { shown }), wanted(off(80), undefined, { loaded: true })], [undefined, shown, shown]);
});
