// Auflösung der gebackenen Lichtkarte, nur zur Kenntnis: Licht darf weicher sein als das Muster.
import fs from "node:fs";
import path from "node:path";
import type { Surface } from "./rooms.ts";

type LightFile = { map?: { size: number }; entries?: { asset: string; node: number; map?: unknown }[] };

/** Meter je Bildpunkt der Karte, wenn sie ganz voll wäre. In Wirklichkeit etwas gröber. Leer, solange nichts gebacken ist. */
export function lightMaps(root: string, surfaces: ReadonlyMap<string, readonly Surface[]>): { room: string; texel: number }[] {
  const dir = path.join(root, "assets-out/licht");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).flatMap((f) => {
    const { map, entries = [] } = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as LightFile;
    const nodes = new Set(entries.filter((e) => e.map).map((e) => `${e.asset}:${e.node}`)), area = [...surfaces.values()].flat().reduce((s, p) => s + (nodes.has(`${p.asset}:${p.node}`) ? p.area : 0), 0);
    return map?.size && area ? [{ room: f.replace(".json", ""), texel: Math.sqrt(area) / map.size }] : [];
  });
}
