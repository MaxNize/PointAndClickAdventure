// Richtet ein Asset ein, bevor es in einem Raum steht: Klickkörper, Schatten, Oberflächen, Flüssigkeiten.
import type { BufferGeometry, Mesh, Object3D } from "three/webgpu";
import { calmMotion } from "../app/motion.ts";
import { fullName, type LoadedAsset } from "./assets.ts";
import { holdGeometry } from "./freeRoom.ts";
import { asTarget, type GreyAsset } from "./greyAsset.ts";
import { orderGlass } from "./glassOrder.ts";
import { createLiquid, type Liquid } from "./liquids.ts";
import type { Room3D } from "./schema.ts";
import type { Seat } from "./seats.ts";

/** Was mit einem Raum kommt und geht, neben seiner Gruppe */
export type Furnishings = { greys: GreyAsset["grey"][]; liquids: { /** Raum, der sie stellt */ room: string; name: string; liquid: Liquid }[]; held: BufferGeometry[] };
export const noFurnishings = (): Furnishings => ({ greys: [], liquids: [], held: [] });

/** Flüssigkeiten in einem gebauten Asset, vor `furnish`. Ein gemeinsames Asset kann jeder seiner Räume nennen. */
export function pour(asset: LoadedAsset, tellers: Iterable<Room3D>, into: Furnishings): void {
  for (const w of tellers) for (const [name, def] of Object.entries(w.liquids)) if (asset.node(def.node)) {
    orderGlass(asset.root);
    into.liquids.push({ room: w.id, name, liquid: createLiquid(asset.root, def, { calm: calmMotion }) });
  }
}

export function furnish(asset: LoadedAsset, seat: Seat, into: Furnishings): void {
  // Klickkörper aus der GLB auf die Ebene des Raycasters legen, sie werden nie gezeichnet.
  const marked: Object3D[] = [];
  asset.root.traverse((o) => { if (fullName(o).startsWith("hotspot:")) marked.push(o); });
  for (const o of marked) asTarget(o, fullName(o).slice("hotspot:".length));
  if ("grey" in asset) into.greys.push((asset as GreyAsset).grey);
  else asset.root.traverse((o) => { if ((o as Mesh).isMesh && o.userData.target === undefined) o.castShadow = o.receiveShadow = true; });
  into.held.push(...holdGeometry(asset.root));
  seat.prepare(asset.root);
}
