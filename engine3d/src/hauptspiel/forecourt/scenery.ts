// Alle festen Netze der Kulisse. Gezeichnet werden sie gekürzt und in Stücken (pieces.ts).
import type { BufferGeometry } from "three/webgpu";
import { school } from "./academy/index.ts";
import { arena } from "./arena.ts";
import { distance } from "./distance.ts";
import { stone } from "./incendium.ts";
import { pieces, type Piece, type Source } from "./pieces.ts";
import { terrain } from "./shapes.ts";
import { wayside } from "./wayside.ts";

/** In der Reihenfolge des Zeichnens. Nur Steine und Platten am Weg stecken so weit im Boden, dass sich das Nachrechnen lohnt. */
export function* sources(): Generator<string, Readonly<Record<"boden" | "incendium" | "ring" | "akademie" | "weg" | "ferne", Source>>> {
  const made = function* (geometry: BufferGeometry, soil?: BufferGeometry): Generator<string, Source> { yield "Netze"; return { geometry, ...(soil && { soil }) }; };
  const soil = terrain(), boden = yield* made(soil), incendium = yield* made(yield* stone()), ring = yield* made(arena()), akademie = yield* made(yield* school()), weg = yield* made(yield* wayside(), soil), ferne = yield* made(yield* distance());
  return { boden, incendium, ring, akademie, weg, ferne };
}
/** Schneidet jedes Netz für sich, dazwischen laufen Bilder. */
export function* scenery(): Generator<string, Piece[]> {
  const all: Piece[] = [];
  for (const source of Object.values(yield* sources())) { all.push(...pieces(source)); yield "Stücke"; }
  return all;
}
