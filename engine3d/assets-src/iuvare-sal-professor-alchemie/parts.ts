// Alle Teile des neuen Iuvare auf dem Skelett der Lieferung. `REPLACED` ist ganz neu gebaut, der Rest feiner geformt oder unverändert.
import { Color } from "three";
import type { FreshPart, RGB } from "../kit/figur/shape.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { buildCoat } from "./coat.ts";
import { buildHair } from "./hair.ts";
import { buildPockets } from "./pocket.ts";
import { buildLapels } from "./revers.ts";
import { buildForearms, calmFace, hands } from "./sculpt.ts";
import { buildRolls, buildSleeves } from "./sleeves.ts";

const rgb = (hex: string): RGB => { const { r, g, b } = new Color(hex); return [r, g, b]; };
/** Farben der farbigen Fassung, aus der Lieferung */
const COAT = rgb("#c9cfc8"), INSIDE = rgb("#7f8c8c"), HAIR = rgb("#54443c"), LIGHT = rgb("#eef0ee");

/** Teile der Lieferung, die ganz ersetzt sind */
export const REPLACED = ["mantel", "innen", "haar", "salz"] as const;
export function freshParts(source: Source): Map<string, FreshPart> {
  const old = (name: string): SourcePart => source.parts.get(name)!, parts = new Map<string, FreshPart>(source.parts);
  const add = (...made: readonly FreshPart[]) => { for (const part of made) parts.set(part.name, part); };
  for (const name of REPLACED) parts.delete(name);
  const skin = [...old("haut").color.subarray(0, 3)] as unknown as RGB;
  add(calmFace(old("gesicht")), hands(source), buildForearms(source, skin));
  add(...buildHair({ hair: HAIR, light: LIGHT }, source.bones.findIndex((b) => b.name === "head")));
  add(...buildCoat(source, { cloth: COAT, lining: INSIDE }), ...buildPockets(source, { cloth: COAT, lining: INSIDE }), buildLapels(source, COAT), buildSleeves(source, COAT), buildRolls(source, INSIDE));
  return parts;
}
