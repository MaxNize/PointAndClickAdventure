// Alle festen Netze der Kulisse. Gezeichnet werden sie gekürzt und in Stücken (pieces.ts).
import type { BufferGeometry, Material } from "three/webgpu";
import { school } from "./academy/index.ts";
import { arena } from "./arena.ts";
import { distance } from "./distance.ts";
import { stone } from "./incendium.ts";
import { createPieces, type Source } from "./pieces.ts";
import { terrain } from "./shapes.ts";
import { wayside } from "./wayside.ts";

/** In der Reihenfolge des Zeichnens. Nur Steine und Platten am Weg stecken so weit im Boden, dass sich das Nachrechnen lohnt. */
export function sources(): Readonly<Record<"boden" | "incendium" | "ring" | "akademie" | "weg" | "ferne", Source>> {
  const soil = terrain(), at = (geometry: BufferGeometry): Source => ({ geometry });
  return { boden: at(soil), incendium: at(stone()), ring: at(arena()), akademie: at(school()), weg: { geometry: wayside(), soil }, ferne: at(distance()) };
}
export const createScenery = (material: Material) => createPieces(Object.values(sources()), material);
