import assert from "node:assert/strict";
import test from "node:test";
import { bakeRoom } from "./bake.ts";
import { buildSahBvh } from "./bvh.ts";
import { average, doorSpots } from "./doors.ts";
import { WIDE, type Ambient, type BakeLamp } from "./gather.ts";
import { ball, box, testRoom } from "./testScene.ts";

const DARK: Ambient = { sky: [0, 0, 0], ground: [0, 0, 0], floor: 0, reach: 2.5 }, OPTIONS = { rays: 128, soft: 4, cores: 2 };
const lamp = (more: Partial<BakeLamp>): BakeLamp => ({ name: "lampe", type: "point", position: [0, 0, 0], target: [0, -1, 0], color: [4, 4, 4], range: 0, decay: 2, cone: [0, 0], radius: 0, full: true, only: false, slot: 0, ...more });
/** Raum 4 × 3 × 6 m, die Tür steckt in der Wand bei x = 2 */
const hall = () => Object.assign(testRoom([{ geometry: box(4, 3, 6, 4), inward: true, albedo: 0.01 }]), { doors: [{ asset: "tuer", min: [1.95, -1.5, -0.5], max: [2.4, 0.7, 0.5] }] });

test("FA-E-34: Eine Tür misst auf der Wand daneben, auf beiden Seiten", () => {
  const room = hall(), { spots: [s], point, normal } = doorSpots(room, buildSahBvh(room.tri));
  assert.equal(s!.low.length, 8); assert.equal(s!.high.length, 8);
  for (const i of [...s!.low, ...s!.high]) {
    assert.ok(Math.abs(point[i * 3]! - 2) < 1e-4, `x ${point[i * 3]}`); assert.equal(normal[i * 3], -1);
    assert.ok(Math.abs(point[i * 3 + 2]!) > 0.55, "neben der Tür, nicht davor");
  }
  assert.ok(point[s!.low[0]! * 3 + 1]! < -1.2 && point[s!.high[0]! * 3 + 1]! > 0.4);
});

test("FA-E-34: Die Tür bekommt die Bestrahlungsstärke der Wand", async () => {
  const { doors: [d] } = await bakeRoom(hall(), [lamp({ position: [0, 0, 0] })], DARK, OPTIONS), low = d!.low[2]!;
  const expected = [0.58, 0.64, 0.7, 0.76].reduce((sum, z) => { const l = Math.hypot(2, 1.28, z); return sum + (4 * 2) / l ** 3 / 4; }, 0);
  assert.ok(Math.abs(low[1]! / expected - 1) < 0.06, `${low[1]} statt ${expected}`);
  assert.ok(low[3]! < 0, "das Licht kommt aus dem Raum");
});

test("FA-E-34: Proben, die in etwas stecken, zählen an der Tür nicht mit", () => {
  const values = new Float32Array(3 * WIDE).fill(1); values.fill(9, WIDE, 2 * WIDE);
  assert.deepEqual(average(values, [0, 1, 2], Float32Array.of(0, 0.9, 0.2)), new Array(WIDE).fill(1));
});

test("FA-E-34: Eine Lampe nur für die Lichtdatei prallt nicht ab und steht für Figuren im Messpunkt", async () => {
  // Kleine Dreiecke: Dort lesen Treffer das direkte Licht aus den Stützstellen, bei großen rechnen sie es selbst.
  const room = testRoom([{ geometry: ball(1), inward: true, albedo: 0.5 }]), plain = await bakeRoom(room, [lamp({})], DARK, { ...OPTIONS, map: "none" }), only = await bakeRoom(room, [lamp({ only: true })], DARK, { ...OPTIONS, map: "none" });
  const sum = (v: Float32Array) => v.reduce((s, x, i) => s + (i % WIDE < 3 ? x : 0), 0);
  assert.equal(sum(only.layers["ruhe-nah"]), 0, "kein Abpraller");
  assert.ok(sum(plain.layers["ruhe-nah"]) > 0);
  assert.equal(sum(only.probes.direct["ruhe-fern"]), 0, "Figuren haben sie nicht in Echtzeit");
  assert.ok(Math.abs(sum(only.probes.layers["ruhe-fern"]) / sum(plain.probes.direct["ruhe-fern"]) - 1) < 1e-3, "also steht sie im gebackenen Teil");
});
