// Eingefrorene Figur: gleiche Haltung wie im Clip, Korrekturen treffen nur, was am Gelenk hängt, und das Skelett bleibt heil.
import assert from "node:assert/strict";
import { test } from "node:test";
import { template } from "../../druckerei-leute/figur.ts";
import { triangles } from "../solid.ts";
import { bend, poser } from "./pose.ts";
import { frozen, stillPose } from "./freeze.ts";

const source = await template(), HANDS = source.parts.get("haut")!, BOOTS = source.parts.get("stiefel")!, GRIP = { clip: "reach", at: 0.5 };
const apart = (a: ArrayLike<number>, b: ArrayLike<number>) => Array.from(a).reduce((most, v, i) => Math.max(most, Math.abs(v - b[i]!)), 0);

test("FA-E-32: ohne Korrektur ist die eingefrorene Haltung die des Clips, und danach steht das Skelett wie vorher", () => {
  const before = poser(source)(), clip = poser(source)(GRIP);
  assert.ok(apart(stillPose(source, GRIP), clip) < 1e-9);
  // Mantelschoß und Wurzel haben keine Spur im Clip, sie stellt kein Mixer von selbst zurück
  stillPose(source, { ...GRIP, turn: { root: [0, 30, 0], upperarm_r: [40, 10, 0], head: [20, 0, 0], schoss_0_0: [25, 0, 0] } });
  assert.ok(apart(poser(source)(), before) < 1e-9, "Ruhehaltung hat sich verändert");
  assert.ok(apart(poser(source)(GRIP), clip) < 1e-9, "Clip hat sich verändert");
});
test("FA-E-32: ein gedrehter Oberarm nimmt nur seine Hand mit, Stiefel und andere Hand bleiben stehen", () => {
  const plain = stillPose(source, GRIP), turned = stillPose(source, { ...GRIP, turn: { upperarm_r: [30, 0, 0] } }), was = bend(HANDS, plain), is = bend(HANDS, turned);
  const side = (right: boolean) => { let most = 0; for (let i = 0; i < was.length; i += 3) if (HANDS.position[i]! > 0 === right) most = Math.max(most, Math.hypot(is[i]! - was[i]!, is[i + 1]! - was[i + 1]!, is[i + 2]! - was[i + 2]!)); return most; };
  assert.ok(side(true) > 0.1, `rechte Hand ${side(true)}`);
  assert.ok(side(false) < 1e-9, `linke Hand ${side(false)}`);
  assert.ok(apart(bend(BOOTS, plain), bend(BOOTS, turned)) < 1e-9);
});
test("FA-E-32: das feste Netz ist gekürzt, trägt keine Gewichte und bleibt am Ort der Vorlage", async () => {
  const pose = stillPose(source, GRIP), shape = await frozen(HANDS, pose, { error: 0.02, triangles: 2000, color: 0, loose: true }), all = bend(HANDS, pose), box = (list: ArrayLike<number>, k: number) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < list.length; i += 3) { lo = Math.min(lo, list[i]!); hi = Math.max(hi, list[i]!); } return [lo, hi]; };
  assert.ok(triangles(shape) <= 2000 && triangles(shape) > 1000, `${triangles(shape)} Dreiecke`);
  assert.deepEqual(Object.keys(shape.attributes).filter((n) => n.startsWith("skin")), []);
  for (const k of [0, 1, 2]) assert.ok(apart(box(shape.attributes.position!.array, k), box(all, k)) < 0.008, `Achse ${k}`);
});
test("FA-E-32: fehlender Clip und unbekanntes Gelenk brechen mit Fehlercode ab", () => {
  assert.throws(() => stillPose(source, { clip: "fliegen", at: 0 }), /^Error: figure\.clip-missing: .*„fliegen“/);
  assert.throws(() => stillPose(source, { ...GRIP, turn: { fluegel: [1, 0, 0] } }), /^Error: figure\.skin-mismatch: .*fluegel/);
});
