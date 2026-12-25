import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Vector3, type Object3D } from "three";
import { createKit } from "../kit/index.ts";
import table, { DRAWER } from "../nachttisch/index.ts";
import { BODY, flared } from "./body.ts";
import box from "./index.ts";
import { LID } from "./lid.ts";

const named = (root: Object3D, name: string): Object3D => {
  let found: Object3D | undefined;
  root.traverse((o) => { if (o.name === name) found = o; });
  assert.ok(found, name);
  return found;
};
const bounds = (o: Object3D) => new Box3().setFromObject(o, true);

test("FA-E-33: Die Box passt in zwei Hände, ihr Deckel ist ein eigener Knoten und stößt beim Öffnen nirgends an", async () => {
  const root = await box.build(createKit("box-der-mutter").kit), size = bounds(root).getSize(new Vector3()), lid = named(root, "pivot:deckel");
  assert.ok(size.x < 0.225 && size.y < 0.145 && size.z < 0.172, `${size.toArray()}`);
  const closed = bounds(lid).min.y, body = bounds(named(root, "pivot:beschlag")).max.y;
  assert.ok(closed > 0.06 && body < 0.0895);
  // Aufgeklappt gibt der Deckel den Kasten frei: Seine Vorderkante steht über der Hinterkante des Kastens
  lid.rotation.x = (-100 * Math.PI) / 180;
  root.updateMatrixWorld(true);
  assert.ok(bounds(lid).max.z < -0.02, `${bounds(lid).max.z}`);
  const left = named(root, "anchor:box-griff-l"), right = named(root, "anchor:box-griff-r");
  assert.ok(right.position.x - left.position.x > 0.2);
});

test("FA-E-33: Der Klickkörper am Nachttisch umschließt die Front der Schublade, in der die Box liegt", async () => {
  const root = await table.build(createKit("nachttisch").kit), target = bounds(named(root, "hotspot:hotspot-schublade"));
  assert.ok(target.min.y < DRAWER.y - DRAWER.h / 2 && target.max.y > DRAWER.y + DRAWER.h / 2 && target.max.x - target.min.x > DRAWER.w);
  assert.ok(target.max.z > DRAWER.front + 0.04);
});

test("FA-E-33: Die goldene Naht liegt im Spalt, weder Holz noch Deckel stehen klobig über", async () => {
  const root = await box.build(createKit("box-der-mutter").kit), seam = bounds(named(root, "pivot:naht")), size = seam.getSize(new Vector3());
  const wood = bounds(root).getSize(new Vector3());
  assert.ok(wood.x - size.x > 0.004 && size.y < 0.004, `Naht ${size.toArray()}, Box ${wood.toArray()}`);
  assert.ok((LID.w - BODY.w) / 2 < 0.004 && flared(BODY.w, 0) <= LID.w + 0.001, "der Deckel steht höchstens 4 mm über");
});
