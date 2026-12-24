// Prüft die Graukästen aus base.json: Hotspots und Raumteile gibt es, und jeder Hotspot ist auch ohne Modell zu treffen.
import type { Room } from "@engine/core/schema/index.ts";
import { suggest, type Issue } from "./issues.ts";
import type { ComposedRoom } from "./room3d.ts";
import { partNames, type AssetNodes, type CheckOptions } from "./roomChecks.ts";
import type { Room3D } from "./schema.ts";

/** Assets, deren Kästen den Klickkörper `node` mitbringen */
const greyHomes = ({ assets }: Pick<Room3D, "assets">, node: string) =>
  assets.filter((a) => a.grey?.some((g) => g.hotspot !== undefined && `hotspot:${g.hotspot}` === node)).map((a) => a.id);

/** Asset, dessen Kasten zu diesem Hotspot gehört. Seine GLB muss den Klickkörper später auch haben. */
export const greyHome = (room: Room3D, hotspot: string): string | undefined => greyHomes(room, room.hotspots[hotspot]?.node ?? "")[0];

/** `file`: base.json, nur dort stehen Assets */
type Ctx = { room: Room3D; def: Room; add(code: string, path: string, message: string): void };

function checkNames({ room, def, add }: Ctx) {
  const hotspots = Object.keys(def.hotspots ?? {}), parts = partNames(def);
  room.assets.forEach(({ grey = [] }, i) => grey.forEach((g, j) => {
    const at = `assets[${i}].grey[${j}]`;
    if (g.hotspot !== undefined && !hotspots.includes(g.hotspot)) add("room3d.hotspot-unknown", `${at}.hotspot`, `„${g.hotspot}“ gibt es in room.json nicht. ${suggest(g.hotspot, hotspots)}`);
    if (g.part !== undefined && !parts.includes(g.part)) add("room3d.part-unknown", `${at}.part`, `„${g.part}“ ist kein data-part von „${room.id}“. ${suggest(g.part, parts)}`);
  }));
}

function checkTarget({ room, add }: Ctx, h: string, node: string, nodes: AssetNodes) {
  const homes = greyHomes(room, node), built = room.assets.map((a) => a.id).filter((id) => nodes.get(id)?.includes(node)), grey = homes.filter((id) => !nodes.has(id));
  // Zwei gebaute Assets mit demselben Knoten meldet schon checkRoom.
  if (grey.length && grey.length + built.length > 1) add("room3d.node-ambiguous", `hotspots.${h}`, `Klickkörper „${node}“ gibt es in mehreren Assets: ${[...built, ...grey].join(", ")}. Alle Kästen eines Hotspots gehören in dasselbe Asset`);
  if (homes.length + built.length === 0) add("room3d.grey-missing", `hotspots.${h}`, `Klickkörper „${node}“ gibt es weder in einem Graukasten noch in einem gebauten Asset, erwartet unter „grey“ eines Assets { "box": […], "at": […], "hotspot": "${h}" }`);
}

/** `hotspotAsset`: Asset, dessen Kasten im Code steht (greybox.ts), nur für die Räume der Demo */
export function checkGrey({ room }: ComposedRoom, def: Room, { nodes = new Map(), hotspotAsset }: CheckOptions = {}): Issue[] {
  const issues: Issue[] = [], ctx: Ctx = { room, def, add: (code, path, message) => issues.push({ level: "error", code, file: `world3d/${room.id}/base.json`, path, message }) };
  checkNames(ctx);
  // Türen bringen ihre Klickkörper selbst mit. Unbekannte Hotspots meldet schon checkRoom.
  for (const [h, { node }] of Object.entries(room.hotspots)) if (!room.doors[h] && def.hotspots?.[h] && hotspotAsset?.(h) === undefined) checkTarget(ctx, h, node, nodes);
  return issues;
}
