// Vorhang: Falten durchdringen sich in keinem Augenblick, der Clip beginnt und endet in Ruhe, Budget einer Hälfte.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AnimationMixer, Group, Vector3, type Bone, type SkinnedMesh } from "three";
import type { CurtainSpec } from "./curtain.ts";
import { crossings, plain, slices } from "./drapeSlices.ts";
import { createKit } from "./index.ts";
import { triangles } from "./solid.ts";

const { kit } = createKit("vorhang-test"), HALF = { lead: 0, top: 3, folds: 14, tie: { y: 1.32, width: 0.4 } };
const LEFT: CurtainSpec = { ...HALF, name: "links", fixed: -2.1, seed: "a" }, RIGHT: CurtainSpec = { ...HALF, name: "rechts", fixed: 2.1, seed: "b", delay: 0.05 };

test("FA-E-32: Vorhang: keine Falte durchdringt eine andere, weder in Bewegung noch zwischen den Hälften", () => {
  const specs = [{ ...LEFT, ...plain }, { ...RIGHT, ...plain }], stage = new Group().add(...specs.map((s) => kit.curtain(s))), clip = kit.curtainClip("auf", 1.8, specs), mixer = new AnimationMixer(stage), p = new Vector3();
  // Außenseite mit Kante steht vor der Innenseite, siehe cloth.ts
  const outer = specs.map((s) => { const g = kit.drape({ ...s, tie: undefined })[0][0]; return g.attributes.position.count; });
  mixer.clipAction(clip).play();
  for (let t = 0; t < 1.8; t += 0.09) {
    mixer.setTime(t); stage.updateMatrixWorld(true);
    const [left, right] = stage.children.map((c, i) => slices((v) => (c.children.find((o) => (o as SkinnedMesh).isSkinnedMesh) as SkinnedMesh).getVertexPosition(v, p), specs[i], outer[i]));
    for (const [i, line] of [...left, ...right].entries()) assert.equal(crossings(line), 0, `${t.toFixed(2)} s, Schnitt ${i}`);
    left.forEach((line, i) => assert.ok(Math.max(...line.map((q) => q[0])) < Math.min(...right[i].map((q) => q[0])), `${t.toFixed(2)} s: Hälften überlappen in Schnitt ${i}`));
  }
});

test("FA-E-32: Clip: beginnt zu, endet gerafft, an beiden Enden in Ruhe, Ringe stoßen nie aneinander", () => {
  const stage = new Group().add(kit.curtain(LEFT)), mixer = new AnimationMixer(stage), bone = (n: number, row = 0) => stage.getObjectByName(`links_${row}_${n}`) as Bone, rest = bone(13).position.x;
  mixer.clipAction(kit.curtainClip("auf", 1.8, [LEFT])).play();
  const at = (t: number) => { mixer.setTime(t); return [bone(13).position.x, bone(13, 3).position.x]; };
  assert.ok(Math.abs(at(0)[0] - rest) < 1e-3 && Math.abs(at(0)[1] - rest) < 1e-3);
  for (const t of [0, 1.7999 - 1 / 30]) at(t).forEach((x, i) => assert.ok(Math.abs(at(t + 1 / 30)[i] - x) < 0.004, `bei ${t} s nicht in Ruhe`));
  assert.ok(at(1.7999)[0] < -2.1 + 0.68);
  // Saum läuft erst nach und kommt dann vor den Ringen an.
  const early = at(0.5), late = at(1.2);
  assert.ok(early[1] - early[0] > 0.12 && late[1] - late[0] < -0.03, `${early} ${late}`);
  for (let t = 0; t < 1.8; t += 0.05) { mixer.setTime(t); for (let n = 1; n < 14; n++) assert.ok(bone(n).position.x - bone(n - 1).position.x > 0.035); }
});

test("FA-E-32: Eine Hälfte mit Fransen, Borte und Ringen: unter 9.000 Dreiecken und 40 Gelenken", () => {
  let count = 0, joints = 0;
  kit.curtain(LEFT).traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) count += triangles((o as SkinnedMesh).geometry); if ((o as Bone).isBone) joints++; });
  assert.ok(count < 9000, `${count} Dreiecke`);
  assert.ok(joints < 40, `${joints} Gelenke`);
});
