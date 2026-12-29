// Alle Teile des neuen Honor auf dem Skelett der Lieferung.
import type { FreshPart } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";

export function freshParts(source: Source): Map<string, FreshPart> {
  return new Map<string, FreshPart>(source.parts);
}
