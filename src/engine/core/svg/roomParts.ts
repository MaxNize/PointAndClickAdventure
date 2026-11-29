// Raumteile (Asset-Vertrag: Raum, „Teile“): `data-part` im room.svg im Abgleich mit `parts` und `animations` in
// room.json (NF-V-01, FA-E-23).
import { HOTSPOTS } from "../scene/layers.ts";
import type { ContentError, Room } from "../schema/index.ts";
import { dataParts, duplicates, inTopGroup, topGroup } from "./parts.ts";
import type { SvgNode } from "./tree.ts";

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Teilnamen, die room.json verwendet, mit dem Ort ihrer ersten Verwendung. */
function usedInJson(room: Room): Map<string, string> {
  const used = new Map<string, string>();
  for (const name of Object.keys(room.parts ?? {})) used.set(name, `parts.${name}`);
  room.animations?.forEach((a, i) => used.has(a.part) || used.set(a.part, `animations.${i}.part`));
  return used;
}

export function roomPartErrors(root: SvgNode, room: Room, file: string, jsonFile: string): ContentError[] {
  const errors: ContentError[] = [];
  const add = (code: string, f: string, message: string) => errors.push({ code, file: f, message });
  const parts = dataParts(root);
  const hotspots = topGroup(root, HOTSPOTS);
  const used = usedInJson(room);
  for (const p of parts) {
    if (!ID.test(p.name)) add("room.part-duplicate", file, `Zeile ${p.line}: Teilname „${p.name}“ verletzt das ID-Format`);
    if (hotspots && inTopGroup(p, hotspots)) add("room.part-in-hotspots", file, `Zeile ${p.line}: Teil „${p.name}“ liegt in „${HOTSPOTS}“`);
    if (!used.has(p.name)) add("room.part-unmapped", file, `Zeile ${p.line}: Teil „${p.name}“ steht weder in parts noch in animations`);
  }
  for (const name of duplicates(parts.map((p) => p.name))) add("room.part-duplicate", file, `Teilname „${name}“ ist im Raum doppelt`);
  const inSvg = new Set(parts.map((p) => p.name));
  for (const [name, where] of used) if (!inSvg.has(name)) add("room.part-unknown", jsonFile, `${where}: kein data-part „${name}“ im SVG`);
  return errors;
}
