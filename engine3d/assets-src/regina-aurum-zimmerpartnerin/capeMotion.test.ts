// Umhang bei erhobenem Arm (FA-E-35): Er liegt auf dem Arm, ohne zu schrumpfen, und bleibt in Ruhe, wie er entworfen ist.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AnimationMixer, Matrix4, Vector3 } from "three";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { capeAt } from "./cape.ts";
import { capeSkin, liftOf, withCape } from "./capeMotion.ts";

const { source } = await planFigure(...(({ delivery, changes }) => [delivery, changes] as const)(readAdopted("regina-aurum-zimmerpartnerin", new URL("./", import.meta.url))));
const clips = withCape(source), skin = capeSkin((name) => source.bones.findIndex((b) => b.name === name)), DEG = Math.PI / 180;
/** Saum von vorn über die Seite nach hinten, in Metern lang, und seine höchste Stelle */
function hem(clip: string, at: number, side: 1 | -1): { long: number; top: number } {
  const mixer = new AnimationMixer(source.root), action = mixer.clipAction(clips.find((c) => c.name === clip)!).play();
  action.time = at; mixer.update(0); source.root.updateWorldMatrix(true, true);
  const line = Array.from({ length: 60 }, (_, i) => capeAt(side * (36 + i * 2) * DEG, 1)).map((p) => skin(p, 0).reduce((sum, [j, w]) => sum.addScaledVector(p.clone().applyMatrix4(new Matrix4().multiplyMatrices(source.bones[j]!.matrixWorld, source.inverses[j]!)), w), new Vector3()));
  mixer.stopAllAction(); source.root.updateWorldMatrix(true, true);
  return { long: line.slice(1).reduce((s, p, i) => s + p.distanceTo(line[i]!), 0), top: Math.max(...line.map((p) => p.y)) };
}

test("FA-E-35: Beim Winken liegt Reginas Umhang auf dem Arm und behält seine Saumlänge (15 %)", () => {
  const still = hem("idle", 0.1, -1), up = hem("winken", 1.1, -1);
  assert.ok(up.top > still.top + 0.12, `Der Saum steigt nur um ${((up.top - still.top) * 100).toFixed(1)} cm`);
  assert.ok(Math.abs(up.long / still.long - 1) < 0.15, `Saum ${(up.long * 100).toFixed(1)} statt ${(still.long * 100).toFixed(1)} cm`);
});

test("FA-E-35: Hängende Arme lassen den Umhang in Ruhe, und er folgt ohne Sprung", () => {
  assert.ok(liftOf(0) < 1e-6);
  for (let a = 1; a <= 120; a++) { const step = (liftOf(a * DEG) - liftOf((a - 1) * DEG)) / DEG; assert.ok(step >= 0 && step < 2.3, `${a}°: ${step.toFixed(2)}`); }
});
