// Alle Teile der neuen Unbekannten Person auf dem Skelett der Lieferung.
import { Color } from "three";
import type { Source, SourcePart } from "../kit/import/read.ts";
import type { Net } from "../kit/figur/mesh.ts";
import type { FreshPart, RGB } from "../kit/figur/shape.ts";
import { buildBadge } from "./badge.ts";
import { calmFace, hands } from "./body.ts";
import { buildCoat } from "./coat.ts";
import { buildHair } from "./hair.ts";
import { buildHood } from "./hood.ts";
import { buildShoes, buildTrousers } from "./legs.ts";
import { sewing, skinOf } from "./sewing.ts";
import { drawnFolds } from "./shade.ts";
import { buildSleeves } from "./sleeve.ts";

const rgb = (hex: string): RGB => { const { r, g, b } = new Color(hex); return [r, g, b]; };
/** Farben der farbigen Fassung, aus der Lieferung */
const COAT = rgb("#5c525e"), LINING = rgb("#4a424c"), TROUSERS = rgb("#4f4651"), SHOE = rgb("#453d47"), SOLE = rgb("#2a242c"), HAIR = rgb("#5c525e"), GOLD = rgb("#e6b04a"), METAL = rgb("#8a7f88");

/** Teile der Lieferung, die ganz ersetzt sind. `material` behält seinen Namen und sein eigenes Netz. */
export const REPLACED = ["mantel", "innen", "hose", "schuh", "sohle", "haar", "material"] as const;
export function freshParts(source: Source): Map<string, FreshPart> {
  const old = (...names: string[]): SourcePart[] => names.map((n) => source.parts.get(n)!), parts = new Map<string, FreshPart>(source.parts);
  const put = (part: FreshPart) => parts.set(part.name, part), near = (net: Net, ...names: string[]) => put(net.part(old(...names)));
  for (const name of REPLACED) parts.delete(name);
  const sewn = sewing(source, { cloth: COAT, lining: LINING });
  buildCoat(sewn); buildSleeves(source, sewn); buildHood(sewn);
  for (const part of sewn.done()) put(part.name === "mantel" ? drawnFolds(part) : part);
  const { glow, mount } = buildBadge({ glow: GOLD, metal: METAL });
  for (const net of [glow, mount]) put(net.part([], skinOf(source)));
  put(calmFace(old("gesicht")[0]!)); put(hands(source)); put(buildHair(HAIR, source.bones.findIndex((b) => b.name === "head"), old("gesicht")[0]!));
  near(buildTrousers(TROUSERS), "hose");
  const { leather, sole } = buildShoes({ leather: SHOE, sole: SOLE });
  near(leather, "schuh", "sohle"); near(sole, "sohle");
  return parts;
}
