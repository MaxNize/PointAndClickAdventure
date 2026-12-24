// Eröffnung des Hauptspiels (FA-E-40): Kamera, Linie und Zeiten als Rechnung, ohne Bild.
import assert from "node:assert/strict";
import test from "node:test";
import { MathUtils, Vector3 } from "three";
import { GAMES } from "../../../tools/lib/games.mjs";
import { loadGame } from "../../world/loadGame.ts";
import { heightAt } from "../forecourt/plan.ts";
import { cardAt } from "./card.ts";
import { cartAt, CUTS, LINE, lookAt, valueAt, type Cut } from "./ride.ts";
import { createSteer } from "./steer.ts";

const STEP = 1 / 60, cuts = Object.entries(CUTS as Record<string, Cut>);
const shots = (cut: Cut) => Array.from({ length: Math.floor(cut.marks.end / STEP) + 1 }, (_, i) => { const t = i * STEP, cart = cartAt(cut, t); return { t, cart, ...lookAt(cut, t, cart) }; });
const way = (s: { position: readonly number[]; target: readonly number[] }) => new Vector3(...s.target).sub(new Vector3(...s.position)).normalize();

for (const [name, cut] of cuts) {
  test(`FA-E-40: Fahrt „${name}“ bleibt über dem Boden, dreht höchstens 90° je Sekunde und springt nicht`, () => {
    let last: ReturnType<typeof shots>[number] | undefined;
    for (const s of shots(cut)) {
      const [x, y, z] = s.position, at = `${s.t.toFixed(2)} s`;
      assert.ok(y - heightAt(x, z) > 0.25, `${at}: ${(y - heightAt(x, z)).toFixed(2)} m über dem Boden`);
      if (last) {
        assert.ok(way(last).angleTo(way(s)) * MathUtils.RAD2DEG / STEP < 90, `${at}: dreht zu schnell`);
        assert.ok(Math.hypot(...s.position.map((p, i) => p - last!.position[i]!)) / STEP < 45, `${at}: fährt zu schnell`);
      }
      last = s;
    }
  });
  test(`FA-E-40: Fahrt „${name}“ hält Abstand zu Rumpf und Beinen des Gefährts`, () => {
    for (const { t, position: [x, y, z], cart } of shots(cut)) {
      const along = Math.abs(x - cart[0]), side = Math.abs(z - cart[1]);
      assert.ok(along > 2.3 || side > 1.75 || y > 3, `${t.toFixed(2)} s: ${along.toFixed(2)} m längs, ${side.toFixed(2)} m quer`);
    }
  });
  test(`FA-E-40: Unter dem Zitat liegt der Horizont von „${name}“ auf der Linie des Titels`, () => {
    for (const t of [0, cut.marks.verses.at(-1)!, cut.marks.ride - 0.5]) {
      const s = lookAt(cut, t, cartAt(cut, t)), [x, y, z] = s.position, pitch = Math.asin(way(s).y), edge = Math.atan2(-y, z - 2.4);
      assert.ok(Math.abs(0.5 + Math.tan(pitch - edge) / Math.tan((s.fov * MathUtils.DEG2RAD) / 2) / 2 - LINE.y) < 0.015, `${t} s, Kamera ${x}`);
    }
  });
}

test("FA-E-40: Die Fahrt endet genau auf der Standardansicht des Vorplatzes", () => {
  const { worlds } = loadGame(GAMES.hauptspiel!), { position, target, fov } = worlds.get("vorplatz")!.cameras.standard!;
  for (const [, cut] of cuts) { const end = lookAt(cut, cut.marks.end, cartAt(cut, cut.marks.end)); assert.deepEqual([end.position, end.target, Math.round(end.fov * 1e6) / 1e6], [position, target, fov]); }
});

test("FA-E-40: Zitat, Schild und Balken sind am Ende weg", () => {
  for (const [, cut] of cuts) {
    const { verses, source, line, sign } = cardAt(cut.marks, cut.marks.end);
    assert.deepEqual([...verses, source, line, sign, valueAt(cut.letterbox, cut.marks.end)].map((v) => v === 0), Array(verses.length + 4).fill(true));
  }
});

/** Spielt die Steuerung ohne Browser */
function play(calm: boolean) {
  const heard = new Map<string, (e: unknown) => void>(), old = globalThis.addEventListener;
  globalThis.addEventListener = ((type: string, on: (e: unknown) => void) => { heard.set(type, on); }) as typeof addEventListener;
  const run = { t: 0, ended: false }, steer = createSteer(CUTS.lang, { calm, now: () => run.t, jump: (to) => { run.t = to; }, done: () => { run.ended = true; } });
  globalThis.addEventListener = old;
  const pass = (sec: number) => { for (let i = 0; i < sec * 60 && !run.ended; i++) { const passed = steer.update(STEP); run.t += passed; } };
  return { run, steer, pass, begin: () => { run.t = steer.start; }, click: () => heard.get("pointerdown")!({}), key: (key: string) => heard.get("keydown")!({ key, repeat: false, preventDefault() {}, stopImmediatePropagation() {} }) };
}

test("FA-E-40: Ein Klick im Zitat springt zur Fahrt, danach braucht es zwei, Escape beendet sofort", () => {
  const a = play(false), { ride } = CUTS.lang.marks;
  a.pass(3); a.click(); a.pass(1);
  assert.ok(a.run.t >= ride && a.run.t < ride + 2 && !a.run.ended);
  a.click(); a.pass(0.5);
  assert.ok(a.steer.hint > 0 && !a.run.ended);
  a.pass(3); a.click(); a.pass(0.5);
  assert.equal(a.run.ended, false, "der Hinweis war schon weg, der Klick zählt neu");
  a.click(); a.pass(0.5);
  assert.equal(a.run.ended, true);
  const b = play(false);
  b.pass(20); b.key("Escape");
  assert.equal(b.run.ended, true);
});

test("FA-E-40: „Bewegung verringern“ zeigt stehende Bilder und endet nach rund 24 s", () => {
  const { run, pass, begin } = play(true), seen = new Set<number>();
  begin();
  let sec = 0;
  for (; sec < 60 && !run.ended; sec += 0.25) { pass(0.25); seen.add(run.t); }
  assert.ok(sec > 20 && sec < 30, `${sec} s`);
  assert.deepEqual([...seen], CUTS.lang.stills.map(([at]) => at));
});
