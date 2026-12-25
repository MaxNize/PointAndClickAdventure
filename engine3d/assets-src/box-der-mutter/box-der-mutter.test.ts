import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Vector3, type Object3D } from "three";
import { createKit } from "../kit/index.ts";
import stool, { SEAT } from "../schemel/index.ts";
import box from "./index.ts";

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

test("FA-E-33: Der Klickkörper am Schemel umschließt die Box, die daraufsteht", async () => {
  const root = await stool.build(createKit("schemel").kit), target = bounds(named(root, "hotspot:hotspot-box"));
  assert.ok(target.min.y < SEAT && target.max.y > SEAT + 0.141);
  assert.ok(target.max.x - target.min.x > 0.379 && target.max.z - target.min.z > 0.269);
});
