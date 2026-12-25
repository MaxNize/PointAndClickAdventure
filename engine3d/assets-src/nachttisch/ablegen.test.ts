// Die Box der Mutter geht in die Schublade: Modelle, Ablauf und Vitas Hände passen zusammen.
import assert from "node:assert/strict";
import test from "node:test";
import { AnimationMixer, Box3, Vector3, type Object3D } from "three";
import box from "../box-der-mutter/index.ts";
import { createKit } from "../kit/index.ts";
import { BEATS, boxAt, boxClip, drawerClip, GAP, OPEN, pulled, SECONDS } from "./ablegen.ts";
import table, { DRAWER } from "./index.ts";

const built = { table: await table.build(createKit("nachttisch").kit), box: await box.build(createKit("box-der-mutter").kit) };
const pose = (root: Object3D, clip: ReturnType<typeof boxClip>, t: number) => { const mixer = new AnimationMixer(root); mixer.clipAction(clip).play(); mixer.setTime(Math.min(t, SECONDS - 1e-3)); root.updateMatrixWorld(true); };
const sizeAt = (t: number) => { pose(built.box, boxClip(), t); return new Box3().setFromObject(built.box); };

test("FA-E-41: Die Box liegt in der Schublade und stößt nirgends an, auch wenn sie fast zu ist", () => {
  for (const t of [BEATS.lies, BEATS.pushes, BEATS.shut, SECONDS]) {
    const { min, max } = sizeAt(t), out = pulled(t);
    assert.ok(min.x > -DRAWER.w / 2 + 0.01 && max.x < DRAWER.w / 2 - 0.01, `Breite ${min.x} ${max.x}`);
    assert.ok(min.z > DRAWER.back + 0.009 + out && max.z < DRAWER.front - 0.008 + out, `Tiefe ${min.z} ${max.z}`);
    assert.ok(Math.abs(min.y - DRAWER.floor) < 0.002 && max.y < 0.49, `Höhe ${min.y} ${max.y}`);
  }
});

test("FA-E-41: Auf dem Weg hinein streift sie weder Platte noch Front", () => {
  for (let t: number = BEATS.kneels; t < BEATS.lies; t += 1 / 30) {
    const { min, max } = sizeAt(t);
    if (min.y < DRAWER.y + DRAWER.h / 2) assert.ok(max.z < DRAWER.front - 0.008 + OPEN && min.z > 0.165, `${t.toFixed(2)} s: ${min.z} ${max.z}`);
    if (min.y < 0.53) assert.ok(min.z > 0.19 || max.y < 0.49, `${t.toFixed(2)} s: Platte`);
  }
});

test("FA-E-41: Die Schublade beginnt geschlossen und bleibt am Ende einen Spalt offen, die Box fährt mit ihr", () => {
  assert.equal(pulled(0), 0);
  assert.equal(pulled(SECONDS), GAP);
  const lade = built.table.getObjectByName("lade")!;
  pose(built.table, drawerClip(), SECONDS);
  assert.ok(Math.abs(lade.getWorldPosition(new Vector3()).z - GAP) < 1e-4);
  for (let t: number = BEATS.pushes; t < SECONDS; t += 0.1) assert.ok(Math.abs(boxAt(t)[2] - pulled(t) - (boxAt(SECONDS)[2] - GAP)) < 1e-6);
});
