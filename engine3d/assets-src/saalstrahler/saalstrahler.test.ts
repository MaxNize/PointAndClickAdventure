// Der Strahl aus der Linse trifft den Vorhang, und die Lampe in world3d zielt auf dieselbe Stelle.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Quaternion, Ray, Vector3 } from "three";
import { METERS_PER_UNIT } from "../../src/world/roomFrame.ts";
import { PLACE, TARGET } from "./index.ts";
import saalstrahler from "./index.ts";
import { createKit } from "../kit/index.ts";

const read = (name: string) => JSON.parse(fs.readFileSync(new URL(`../../world3d/buehne/${name}`, import.meta.url), "utf8"));

test("FA-E-32: Der Strahler im Saal zeigt auf den Vorhang, seine Lampe in lights.json hat dasselbe Ziel", async () => {
  const root = await saalstrahler.build(createKit("saalstrahler").kit);
  root.position.set(PLACE[0], 0, PLACE[1]); root.updateWorldMatrix(true, true);
  const lamp = root.getObjectByName("light:saalstrahler")!, ray = new Ray(lamp.getWorldPosition(new Vector3()), new Vector3(0, 0, 1).applyQuaternion(lamp.getWorldQuaternion(new Quaternion())));
  assert.ok(ray.distanceToPoint(new Vector3(...TARGET)) < 0.03);
  assert.deepEqual(read("base.json").assets.find((a: { id: string }) => a.id === "saalstrahler").at.map((v: number) => v * METERS_PER_UNIT), [...PLACE]);
  assert.deepEqual(read("lights.json").lights.buehnenlicht.target, [...TARGET]);
});
