// Eröffnung des Hauptspiels (FA-E-40): Kamera, Linie und Zeiten als Rechnung, ohne Bild.
import assert from "node:assert/strict";
import test from "node:test";
import { MathUtils, Vector3 } from "three";
import { GAMES } from "../../../tools/lib/games.mjs";
import { loadGame } from "../../world/loadGame.ts";
import { heightAt } from "../forecourt/plan.ts";
import { cardAt } from "./card.ts";
import { calmOf, turnsBack, type Calm } from "./calm.ts";
import { cartAt, LINE, lookAt, RIDE, valueAt } from "./ride.ts";
import { createSteer } from "./steer.ts";

const STEP = 1 / 60, { marks } = RIDE;
const shots = () => Array.from({ length: Math.floor(marks.end / STEP) + 1 }, (_, i) => { const t = i * STEP, cart = cartAt(t); return { t, cart, ...lookAt(t) }; });
const way = (s: { position: readonly number[]; target: readonly number[] }) => new Vector3(...s.target).sub(new Vector3(...s.position)).normalize();

test("FA-E-40: Die Fahrt bleibt über dem Boden, dreht höchstens 90° je Sekunde und springt nicht", () => {
  let last: ReturnType<typeof shots>[number] | undefined;
  for (const s of shots()) {
    const [x, y, z] = s.position, at = `${s.t.toFixed(2)} s`;
    assert.ok(y - heightAt(x, z) > 0.25, `${at}: ${(y - heightAt(x, z)).toFixed(2)} m über dem Boden`);
    if (last) {
      assert.ok(way(last).angleTo(way(s)) * MathUtils.RAD2DEG / STEP < 90, `${at}: dreht zu schnell`);
      assert.ok(Math.hypot(...s.position.map((p, i) => p - last!.position[i]!)) / STEP < 45, `${at}: fährt zu schnell`);
    }
    last = s;
  }
});

test("FA-E-40: Die Fahrt hält Abstand zu Rumpf und Beinen des Gefährts", () => {
  for (const { t, position: [x, y, z], cart } of shots()) {
    const along = Math.abs(x - cart[0]), side = Math.abs(z - cart[1]);
    assert.ok(along > 2.3 || side > 1.75 || y > 3, `${t.toFixed(2)} s: ${along.toFixed(2)} m längs, ${side.toFixed(2)} m quer`);
  }
});

test("FA-E-40: Unter dem Zitat liegt der Horizont auf der Linie des Titels", () => {
  for (const t of [0, marks.verses.at(-1)!, marks.ride - 0.5]) {
    const s = lookAt(t), [x, y, z] = s.position, pitch = Math.asin(way(s).y), edge = Math.atan2(-y, z - 2.4);
    assert.ok(Math.abs(0.5 + Math.tan(pitch - edge) / Math.tan((s.fov * MathUtils.DEG2RAD) / 2) / 2 - LINE.y) < 0.015, `${t} s, Kamera ${x}`);
  }
});

// Ruhig heißt: kein Ruck, kein Hin und Her. Ein Mensch am Steuer eines Krans bleibt unter 2 m/s², die lange Anfahrt überbrückt 190 m und
// darf mehr. Ein bewusster Schnitt wäre erlaubt, müsste dann aber als solcher in den Daten stehen. Bis jetzt braucht die Fahrt keinen.
test("FA-E-40: Die Kamera ruckt nicht und schwenkt nicht hin und her", () => {
  const { ride, end } = marks, calm = calmOf(lookAt, 0, end, 0.05), near = RIDE.path.find((s) => s.with)!.t, worst = (list: readonly Calm[], of: (c: Calm) => number) => Math.max(...list.map((c) => Math.abs(of(c))));
  assert.ok(worst(calm, (c) => c.pull) < 9, `Anfahrt: ${worst(calm, (c) => c.pull).toFixed(1)} m/s²`);
  assert.ok(worst(calm.filter((c) => c.t > near), (c) => c.pull) < 4, `am Gefährt: ${worst(calm.filter((c) => c.t > near), (c) => c.pull).toFixed(1)} m/s²`);
  assert.ok(worst(calm, (c) => c.pan) < 14 && worst(calm, (c) => c.tilt) < 8, "schwenkt zu schnell");
  assert.ok(worst(calm, (c) => c.twist) < 12, `Drehbeschleunigung ${worst(calm, (c) => c.twist).toFixed(1)} °/s²`);
  const back = turnsBack(calm);
  assert.ok(back.every((t, i) => !i || t - back[i - 1]! > 2), `Schwenk kippt bei ${back.map((t) => t.toFixed(1)).join(", ")} s`);
  const run = calm.filter((c) => c.t > ride && c.t < near), start = lookAt(ride).position, stop = lookAt(near - 2.5).position, [dx, dz] = [stop[0] - start[0], stop[2] - start[2]], long = Math.hypot(dx, dz);
  assert.ok(run.every((c) => c.pan > -0.5), "die Anfahrt schwenkt nur nach rechts");
  for (let t = ride; t < near - 2.5; t += 0.1) { const [x, , z] = lookAt(t).position; assert.ok(Math.abs((x - start[0]) * dz - (z - start[2]) * dx) / long < 0.8, `${t.toFixed(1)} s: neben der Geraden`); }
});

test("FA-E-40: Die Fahrt endet genau auf der Standardansicht des Vorplatzes", () => {
  const { worlds } = loadGame(GAMES.hauptspiel!), { position, target, fov } = worlds.get("vorplatz")!.cameras.standard!;
  const aim = (from: readonly number[], to: readonly number[]) => new Vector3(...to).sub(new Vector3(...from)).normalize();
  const end = lookAt(marks.end);
  assert.ok(aim(end.position, end.target).angleTo(aim(position, target)) < 1e-6 && new Vector3(...end.position).distanceTo(new Vector3(...position)) < 1e-6 && Math.abs(end.fov - fov) < 1e-6);
});

test("FA-E-40: Zitat, Schild und Balken sind am Ende weg", () => {
  const { verses, source, line, sign } = cardAt(marks, marks.end);
  assert.deepEqual([...verses, source, line, sign, valueAt(RIDE.letterbox, marks.end)].map((v) => v === 0), Array(verses.length + 4).fill(true));
});

/** Spielt die Steuerung ohne Browser */
function play(calm: boolean) {
  const old = globalThis.addEventListener, run = { t: 0, ended: false };
  globalThis.addEventListener = () => {};
  const steer = createSteer({ calm, now: () => run.t, jump: (to) => { run.t = to; }, done: () => { run.ended = true; } });
  globalThis.addEventListener = old;
  const pass = (sec: number) => { for (let i = 0; i < sec * 60 && !run.ended; i++) { const passed = steer.update(STEP); run.t += passed; } };
  return { run, steer, pass, begin: () => { run.t = steer.start; } };
}

test("FA-E-40: Überspringen führt vom Zitat zur Fahrt und von dort ins Spiel, auch gleich nacheinander", () => {
  const a = play(false), { ride } = marks;
  a.pass(3);
  assert.equal(a.steer.running(), "zitat");
  a.steer.skip();
  assert.equal(a.steer.running(), "fahrt", "schon in der Blende, ein alter Druck gilt nicht weiter");
  a.pass(1);
  assert.ok(a.run.t >= ride && a.run.t < ride + 2 && !a.run.ended);
  a.steer.skip(); a.pass(0.5);
  assert.equal(a.run.ended, true);
});

test("FA-E-40: Überspringen gilt auch mitten in einer Blende, ohne dass es heller oder dunkler springt", () => {
  for (const calm of [false, true]) for (const wait of [0.1, 0.3, 0.45, 0.6]) {
    const a = play(calm);
    a.begin();
    if (!calm) { a.pass(3); a.steer.skip(); }
    a.pass(wait);
    const before = a.steer.dark;
    a.steer.skip(); a.pass(STEP);
    assert.ok(Math.abs(a.steer.dark - before) < 0.1, `calm ${calm}, ${wait} s: ${before} → ${a.steer.dark}`);
    a.pass(1);
    assert.equal(a.run.ended, true, `calm ${calm}, ${wait} s`);
  }
});

test("FA-E-40: „Bewegung verringern“ zeigt zuerst das ganze Zitat mit seiner Quelle, lange genug zum Lesen", () => {
  const [at, sec] = RIDE.stills[0]!, { verses, source, line } = cardAt(marks, at), whole = cardAt(marks, marks.source + 1.5);
  assert.deepEqual([...verses, line], Array(verses.length + 1).fill(1));
  assert.equal(source, whole.source);
  assert.ok(source > 0.8 && valueAt(RIDE.open, at) === 0, "noch Nacht unter dem Zitat");
  assert.ok(sec >= marks.quoteOut - marks.verses[0]!, "mindestens so lange wie in der Fahrt");
});

test("FA-E-40: „Bewegung verringern“ zeigt stehende Bilder und endet nach rund 27 s", () => {
  const { run, pass, begin } = play(true), seen = new Set<number>();
  begin();
  let sec = 0;
  for (; sec < 60 && !run.ended; sec += 0.25) { pass(0.25); seen.add(run.t); }
  assert.ok(sec > 20 && sec < 30, `${sec} s`);
  assert.deepEqual([...seen], RIDE.stills.map(([at]) => at));
});
