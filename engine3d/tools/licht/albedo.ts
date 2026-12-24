// Mittlere Farbe je Material, so wie das Rezept sie auf einer sauberen Fläche zeichnet. Gemessen im Browser mit
// `node tools/licht/measureAlbedo.mjs`, nach einer Änderung an den Rezepten neu messen. Metall streut nicht, gibt sein Licht aber gerichtet
// weiter: Für das Abprallen zählt deshalb seine Farbe mit, um METAL gedämpft.
import type { MaterialName } from "../../src/materials/names.ts";
import table from "./albedo.json" with { type: "json" };

type Entry = { /** linear */ color: number[]; metal: number };
const ALBEDO = table as Record<string, Entry | undefined>;
const METAL = 0.6;

/** Fängt und wirft beim Backen nichts: durchsichtig, selbstleuchtend oder unbeleuchtet. Licht geht hindurch. */
export const PASSES = /^(glas|leuchten|schnitt|wasser|himmel|bild)/;

/** `tone`: Tönung aus der Vertexfarbe, 1 = neutral. `tint` 0 bis 1: wie weit die Farbe zum Grau hin gemischt wird. */
export function albedoOf(name: MaterialName, tone: number, tint = 0): [number, number, number] {
  const entry = ALBEDO[name];
  if (!entry) throw new Error(`licht.albedo-missing: Material „${name}“ hat keine gemessene Farbe. Neu messen: node tools/licht/measureAlbedo.mjs`);
  const k = tone * (1 - entry.metal * (1 - METAL)), [r, g, b] = entry.color as [number, number, number], grey = r * 0.2126 + g * 0.7152 + b * 0.0722;
  return [r, g, b].map((v) => Math.min(0.95, (v + (grey - v) * tint) * k)) as [number, number, number];
}
