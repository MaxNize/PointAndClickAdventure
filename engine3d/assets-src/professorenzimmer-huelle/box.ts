// Außenmaße eines gebauten Assets, für die Tests des Zimmers. Ohne `node` alles, was man sieht, sonst nur dieser Knoten.
import { Box3, type Object3D } from "three";
import { createKit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { AssetDef } from "../kit/types.ts";

export function shell(def: AssetDef, node?: string): { min: V3; max: V3 } {
  const root = def.build(createKit(def.id).kit) as Object3D, box = new Box3(), hidden = root.children.filter((o) => o.name.startsWith("hotspot:"));
  if (node === undefined) root.remove(...hidden);
  const from = node === undefined ? root : root.getObjectByName(node);
  if (!from) throw new Error(`${def.id}: kein Knoten „${node}“`);
  root.updateMatrixWorld(true);
  box.setFromObject(from, true);
  return { min: box.min.toArray() as V3, max: box.max.toArray() as V3 };
}
