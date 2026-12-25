import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, MathUtils, type Mesh, type Object3D } from "three";
import { paintAOTree } from "../kit/ao.ts";
import { createKit } from "../kit/index.ts";
import { DOOR } from "../zimmer-huelle/measures.ts";
import door from "./index.ts";

const built = async () => {
  const root = await door.build(createKit("tuer-zimmer").kit), leaf = root.getObjectByName("pivot:tuerblatt") as Object3D;
  return { root, leaf };
};

test("FA-E-33: Unter der Zimmertür bleibt ein Spalt für das Licht des Korridors", async () => {
  const { root, leaf } = await built(), step = root.children.find((o) => "material" in o && (o.material as { name: string }).name.endsWith("dielen"));
  assert.ok(step);
  const gap = new Box3().setFromObject(leaf, true).min.y - new Box3().setFromObject(step, true).max.y;
  assert.ok(gap > 0.012 && gap < 0.03, `${gap}`);
});

test("FA-E-33: Das offene Blatt stößt nicht an die Seitenwand", async () => {
  const { root, leaf } = await built(), base = JSON.parse(fs.readFileSync(new URL("../../hauptspiel/world3d/zimmer/base.json", import.meta.url), "utf8"));
  leaf.rotation.y = MathUtils.degToRad(base.doors["hotspot-tuer-korridor"].leaf);
  root.updateMatrixWorld(true);
  assert.ok(new Box3().setFromObject(leaf, true).min.x + DOOR.x > 0.02);
});

test("FA-E-33: Auch die Korridorseite des Blatts ist hell, kein Holz gilt als vergraben", async () => {
  const { root, leaf } = await built(), moving = new Set(["pivot:tuerblatt"]);
  paintAOTree(root, { distance: 0.25, growth: 0.05, detail: 0.15, ground: true, wall: false }, moving);
  const all: Mesh[] = [];
  leaf.traverse((o) => { if ((o as Mesh).isMesh) all.push(o as Mesh); });
  const wood = all.find((m) => (m.material as { name: string }).name.endsWith("holz"));
  assert.ok(wood);
  const { position, normal, color } = wood.geometry.attributes;
  let open = 0, dark = 0, back = Infinity;
  for (let i = 0; i < position.count; i++) back = Math.min(back, position.getZ(i));
  for (let i = 0; i < position.count; i++) if (position.getZ(i) < back + 0.001 && normal.getZ(i) < -0.95) if ((color.array[i * 4] ?? 0) < 120) dark++; else open++;
  assert.ok(open > 100 && dark < open * 0.02, `${dark} dunkel, ${open} hell`);
});
