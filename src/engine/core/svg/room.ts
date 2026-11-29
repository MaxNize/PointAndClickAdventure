// Raumstruktur im SVG (Asset-Vertrag: Raum, room.svg): Ebenen, Hotspots und Teile im Abgleich mit room.json (NF-V-01).
import { HOTSPOTS, roomLayerErrors } from "../scene/layers.ts";
import type { ContentError, Room } from "../schema/index.ts";
import { roomPartErrors } from "./roomParts.ts";
import { walk, type SvgNode } from "./tree.ts";

const HOTSPOT = /^hotspot-/;

/** Alle Elemente mit ID `hotspot-…`, dazu ob sie in der obersten Gruppe `hotspots` liegen. */
function svgHotspots(root: SvgNode) {
  const found: Array<{ id: string; line: number; inGroup: boolean }> = [];
  walk(root, (n, ancestors) => {
    const id = n.attrs.id;
    if (id === undefined || !HOTSPOT.test(id)) return;
    const top = ancestors[1];
    found.push({ id, line: n.line, inGroup: top?.name === "g" && top.attrs.id === HOTSPOTS });
  });
  return found;
}

function hotspotErrors(root: SvgNode, room: Room, file: string, jsonFile: string): ContentError[] {
  const errors: ContentError[] = [];
  const inJson = new Set(Object.keys(room.hotspots ?? {}));
  const found = svgHotspots(root);
  for (const h of found) {
    if (!h.inGroup)
      errors.push({ code: "room.hotspot-outside-group", file, message: `Zeile ${h.line}: „${h.id}“ liegt nicht in der Gruppe „${HOTSPOTS}“` });
    if (!inJson.has(h.id))
      errors.push({ code: "svg.hotspot-unmapped", file, message: `Zeile ${h.line}: „${h.id}“ hat keinen Eintrag in room.json` });
  }
  const inSvg = new Set(found.map((h) => h.id));
  for (const id of inJson)
    if (!inSvg.has(id)) errors.push({ code: "room.hotspot-missing-in-svg", file: jsonFile, message: `hotspots.${id}: kein Element im SVG` });
  return errors;
}

/** @param file Pfad der room.svg, @param jsonFile Pfad der room.json */
export function roomSvgErrors(root: SvgNode, room: Room, file: string, jsonFile: string): ContentError[] {
  const groupIds = root.children.filter((c) => c.name === "g").map((g) => g.attrs.id ?? null);
  return [
    ...roomLayerErrors(groupIds, room, file),
    ...hotspotErrors(root, room, file, jsonFile),
    ...roomPartErrors(root, room, file, jsonFile),
  ];
}
