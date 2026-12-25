import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, MathUtils, Matrix4, type Mesh, type Object3D, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { DOOR, METALS, PILLAR, ROOM } from "../korridor-huelle/measures.ts";
import { outOf } from "../wandleuchter/index.ts";
import door from "./index.ts";
import { ORBIT } from "./leaf.ts";
import { BOLTS } from "./lock.ts";

const base = (room: string) => JSON.parse(fs.readFileSync(new URL(`../../hauptspiel/world3d/${room}/base.json`, import.meta.url), "utf8"));
const built = async () => {
  const root = await door.build(createKit("tuer-pruefungssaal").kit);
  return { root, leaf: root.getObjectByName("pivot:tuerblatt") as Object3D };
};
const pointsOf = (o: Object3D, to: Matrix4): Vector3[] => {
  const out: Vector3[] = [];
  o.updateWorldMatrix(true, true);
  o.traverse((c) => { const at = (c as Mesh).geometry?.attributes.position; if (at) for (let i = 0; i < at.count; i++) out.push(new Vector3().fromBufferAttribute(at, i).applyMatrix4(c.matrixWorld).applyMatrix4(to)); });
  return out;
};

test("FA-E-33: Das offene Blatt der Saaltür geht an Pfeiler, Leuchter und Rückwand vorbei", async () => {
  const { leaf } = await built(), room = new Matrix4().makeRotationY(Math.PI / 2).setPosition(ROOM.left, 0, DOOR.z), x = PILLAR.x[0];
  const pillar = new Box3(new Vector3(x - 0.17, 0, 0), new Vector3(x + 0.17, 2.4, PILLAR.proud + 0.03)), sconce = new Box3(new Vector3(x - 0.15, 1.74, 0), new Vector3(x + 0.15, 2.4, PILLAR.proud + 0.01 + outOf(0) + 0.047));
  for (let deg = 0; deg <= base("korridor").doors["hotspot-tuer-pruefungssaal"].leaf; deg += 6) {
    leaf.rotation.y = MathUtils.degToRad(deg);
    const all = pointsOf(leaf, room);
    assert.ok(!all.some((p) => pillar.containsPoint(p) || sconce.containsPoint(p) || p.z < 0.1), `${deg}°`);
  }
});

test("FA-E-33: Unter der Saaltür bleibt ein Spalt, das Blatt passt in seine Öffnung", async () => {
  const { leaf } = await built(), box = new Box3().setFromObject(leaf, true);
  assert.ok(box.min.y > 0.026 && box.min.y < 0.036, `${box.min.y}`);
  assert.ok(box.max.y < DOOR.height - 0.02 && box.min.x > -DOOR.half + 0.017, `${box.max.y} ${box.min.x}`);
});

test("FA-E-33: Vorn umgeben sechs Metalle das Gold, hinten hat jedes der sieben seinen Riegel", () => {
  const all = [...METALS.wall, ...METALS.front].sort();
  assert.deepEqual([...ORBIT.map(([metal]) => metal), "gold"].sort(), all);
  assert.deepEqual([...BOLTS].sort(), all);
  assert.deepEqual([BOLTS[0], BOLTS.at(-1)], ["blei", "gold"]);
});
