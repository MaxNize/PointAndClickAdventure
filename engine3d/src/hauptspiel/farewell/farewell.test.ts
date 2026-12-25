// Abschied (FA-E-40): Kamera, Wege und Zeiten als Rechnung, ohne Bild.
import assert from "node:assert/strict";
import test from "node:test";
import { MathUtils } from "three";
import { GAMES } from "../../../tools/lib/games.mjs";
import { loadGame } from "../../world/loadGame.ts";
import { heightAt } from "../forecourt/plan.ts";
import { calmOf } from "../opening/calm.ts";
import { LINE, valueAt } from "../opening/ride.ts";
import { HANDOVER, handover } from "./box.ts";
import { createGlide, poseOf, viewOf, type Glide } from "./glide.ts";
import { ARRIVAL, COMES, lengthOf, PARTING, ROOM_ABOVE, SHOTS, stepAt } from "./score.ts";

const { worlds, content } = loadGame(GAMES.hauptspiel!), PARTS = Object.keys(SHOTS);
const standard = (room: string) => { const { position, target, fov } = worlds.get(room)!.cameras.standard!; return viewOf(position, target, fov); };
/** Spielt die Gespräche durch, `pause`: Sekunden bis zum nächsten Teil. Der letzte Blick beginnt immer an der Standardansicht. */
function played(pause: number): { glide: Glide; end: number } {
  const glide = createGlide(standard("vorplatz"));
  PARTS.slice(0, -1).forEach((part, i) => glide.go(i * pause, SHOTS[part]!));
  return { glide, end: PARTS.length * pause + 12 };
}
const limits = (glide: Glide, end: number, name: string) => {
  const calm = calmOf((t) => poseOf(glide.viewAt(t)), 0, end, 0.05), most = (of: "pull" | "pan" | "tilt" | "twist") => Math.max(...calm.map((c) => Math.abs(c[of])));
  assert.ok(most("pull") < 2, `${name}: ${most("pull").toFixed(2)} m/s²`);
  assert.ok(most("pan") < 12 && most("tilt") < 6, `${name}: schwenkt ${most("pan").toFixed(1)} und ${most("tilt").toFixed(1)}° je s`);
  assert.ok(most("twist") < 12, `${name}: Drehbeschleunigung ${most("twist").toFixed(1)}°/s²`);
};

test("FA-E-40: Die Kamera des Abschieds gleitet, gleich wie schnell jemand weiterklickt", () => {
  for (const pause of [0.3, 1, 3, 8, 20]) { const { glide, end } = played(pause); limits(glide, end, `alle ${pause} s`); }
  const last = createGlide(standard("vorplatz"));
  last.go(0, SHOTS["erster-schnitt"]!);
  limits(last, 20, "letzter Blick");
});
test("FA-E-40: Die Kamera im Zimmer zieht ruhig und gerade zurück", () => {
  const glide = createGlide(ARRIVAL.gap), home = standard("zimmer");
  glide.go(ARRIVAL.back, { from: home, to: home, sec: 1 }, ARRIVAL.backSec);
  limits(glide, 12, "Ankunft");
  assert.ok(ARRIVAL.back + ARRIVAL.backSec <= ARRIVAL.end, "sie steht, bevor sie wieder dem Spiel folgt");
});
test("FA-E-40: Die Kamera des Abschieds bleibt über dem Boden", () => {
  for (const pause of [0.3, 3]) { const { glide, end } = played(pause); for (let t = 0; t < end; t += 0.1) { const [x, y, z] = glide.viewAt(t).position; assert.ok(y - heightAt(x, z) > 0.8, `${t.toFixed(1)} s`); } }
});
test("FA-E-40: Über jedem Kopf bleibt Platz für die Sprechblase", () => {
  for (const [part, { from, to }] of Object.entries(SHOTS)) for (const { position: [, y, z], pitch, fov } of [from, to]) {
    if (part === "erster-schnitt") continue;
    const far = z - 2.2, tall = part === "gutta-abholung" ? 1.814 : 1.62, up = (tall - y) / far - Math.tan(pitch * MathUtils.DEG2RAD);
    assert.ok(0.5 - up / Math.tan((fov * MathUtils.DEG2RAD) / 2) / 2 > ROOM_ABOVE, part);
  }
});
test("FA-E-40: Der Lichtspalt unter der Tür liegt genau auf der Linie des Kapitelnamens", () => {
  const { position: [x, y, z], pitch, fov } = ARRIVAL.gap, half = Math.tan((fov * MathUtils.DEG2RAD) / 2), door = worlds.get("zimmer")!.assets.find((a) => a.id === "tuer-zimmer")!;
  assert.ok(Math.abs(0.5 + (y / z - Math.tan(pitch * MathUtils.DEG2RAD)) / half / 2 - LINE.y) < 0.012);
  assert.ok(Math.abs(1 / (2 * z * half * (16 / 9)) - (LINE.to - LINE.from)) < 0.02, "der Spalt ist so breit wie die Linie");
  assert.ok(Math.abs(door.at![0] * 0.005 - x) < 1e-6 && x === ARRIVAL.door);
});
test("FA-E-40: Gutta und Vita gehen gemeinsam, bleiben beim Ruf stehen, und Cura winkt noch, wenn sie weitergehen", () => {
  const { vita, gutta, curaWaves, vitaWaves, name, cut } = PARTING;
  for (let t = 0; t < cut; t += 0.1) { const [a, b] = [stepAt(vita, t), stepAt(gutta, t)], apart = Math.hypot(a.x - b.x, a.z - b.z); assert.ok(apart > 0.6 && apart < 2, `${t.toFixed(1)} s: ${apart.toFixed(2)} m`); }
  assert.equal(stepAt(vita, 6).moving, false);
  assert.ok(stepAt(vita, vitaWaves[0][1] + 1).moving && curaWaves[1][0] > vita.go[1][0] - 0.1 && stepAt(vita, curaWaves[1][1]).moving && name < cut - 4);
  assert.ok(lengthOf(COMES) > COMES.near);
});
test("FA-E-40: Die Sequenzen dauern so lange wie ihre Bilder", () => {
  const { minMs, msPerChar } = content.game!.text, sec = (id: string) => content.cutscenes.get(id)!.steps.reduce((sum, s) => sum + (s.type === "wait" ? s.ms : s.type === "say" ? Math.max(minMs, s.text.length * msPerChar) : 0), 0) / 1000;
  assert.ok(Math.abs(sec("erster-schnitt") - PARTING.cut) < 0.05, `${sec("erster-schnitt")} s`);
  assert.ok(sec("ankunft") >= ARRIVAL.end && sec("ankunft") < ARRIVAL.end + 1, `${sec("ankunft")} s`);
  assert.equal(valueAt(ARRIVAL.open, ARRIVAL.end), 0);
  assert.ok(stepAt(ARRIVAL.guttaOut, ARRIVAL.open[3]![0] + 0.4).z < -0.4, "Gutta ist draußen, bevor die Tür zugeht");
});
test("FA-E-40: Die Box geht von Hand zu Hand: Erst fassen beide fest zu, dann lässt Cura los, nie hält sie niemand", () => {
  const [from, to] = HANDOVER.both;
  for (let t = 0; t <= HANDOVER.give; t += 0.02) {
    const { mother, motherOpen, vita, vitaOpen, toVita } = handover(t), firm = (share: number, open: number) => share > 0.999 && open < 0.001;
    assert.ok(firm(mother, motherOpen) || firm(vita, vitaOpen), `${t.toFixed(2)} s: niemand hält sie`);
    if (t >= from && t <= to) assert.ok(firm(mother, motherOpen) && firm(vita, vitaOpen), `${t.toFixed(2)} s: nicht beide`);
    if (toVita > 0) assert.ok(firm(vita, vitaOpen) && motherOpen > 0.1, `${t.toFixed(2)} s: Die Box geht, während Cura noch zufasst`);
  }
  assert.ok(to - from >= 0.8 && handover(HANDOVER.give).mother === 0 && handover(HANDOVER.give).toVita === 1);
});
