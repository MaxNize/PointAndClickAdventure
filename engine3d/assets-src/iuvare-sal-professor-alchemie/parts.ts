// Alle Teile des neuen Iuvare auf dem Skelett der Lieferung. `REPLACED` ist ganz neu gebaut, der Rest feiner geformt oder unverändert.
import type { FreshPart } from "../kit/figur/shape.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { calmFace } from "./sculpt.ts";

/** Teile der Lieferung, die ganz ersetzt sind */
export const REPLACED = [] as const;
export function freshParts(source: Source): Map<string, FreshPart> {
  const old = (name: string): SourcePart => source.parts.get(name)!, parts = new Map<string, FreshPart>(source.parts);
  for (const name of REPLACED) parts.delete(name);
  parts.set("gesicht", calmFace(old("gesicht")));
  return parts;
}
