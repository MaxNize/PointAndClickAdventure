// Alle Teile des neuen Iuvare auf dem Skelett der Lieferung. `REPLACED` ist ganz neu gebaut, der Rest feiner geformt oder unverändert.
import { Color } from "three";
import type { FreshPart, RGB } from "../kit/figur/shape.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { buildBoots } from "./boots.ts";
import { joined } from "./cloth.ts";
import { buildCoat } from "./coat.ts";
import { buildHair } from "./hair.ts";
import { buildTrousers } from "./legs.ts";
import { buildPockets } from "./pocket.ts";
import { buildLapels } from "./revers.ts";
import { buildScarf } from "./scarf.ts";
import { buildForearms, calmFace, hands, softJaw } from "./sculpt.ts";
import { buildRolls, buildSleeves } from "./sleeves.ts";
import { buildVestParts } from "./vest.ts";
import { buildBadge, buildVials } from "./vials.ts";

const rgb = (hex: string): RGB => { const { r, g, b } = new Color(hex); return [r, g, b]; };
/** Farben der farbigen Fassung, aus der Lieferung */
const COAT = rgb("#c9cfc8"), INSIDE = rgb("#7f8c8c"), HAIR = rgb("#54443c"), LIGHT = rgb("#eef0ee"), VEST = rgb("#5a6a74"), SHIRT = rgb("#eef0ec"), SCARF = rgb("#8fb5b0"), LEATHER = rgb("#6a3f28"), BRASS = rgb("#e6b04a"), SALT = rgb("#e6f8f2"), TROUSERS = rgb("#4a4a54"), BOOT = rgb("#6a4a34"), SOLE = rgb("#21150d");

/** Teile der Lieferung, die ganz ersetzt sind */
export const REPLACED = ["mantel", "innen", "haar", "salz", "weste", "hemd", "schal", "leder", "messing", "salzkristall", "glas", "papier", "plakette", "hose", "schuh", "sohle"] as const;
export function freshParts(source: Source): Map<string, FreshPart> {
  const old = (name: string): SourcePart => source.parts.get(name)!, parts = new Map<string, FreshPart>(source.parts);
  const add = (...made: readonly FreshPart[]) => { for (const part of made) parts.set(part.name, part); };
  for (const name of REPLACED) parts.delete(name);
  const skin = [...old("haut").color.subarray(0, 3)] as unknown as RGB;
  add(calmFace(softJaw(old("gesicht"))), hands(source), buildForearms(source, skin));
  add(...buildHair({ hair: HAIR, light: LIGHT }, source.bones.findIndex((b) => b.name === "head")));
  add(buildTrousers(source, TROUSERS), ...buildBoots({ leather: BOOT, sole: SOLE }).map((net) => net.part([old("schuh"), old("sohle")])));
  const { parts: vest, metal } = buildVestParts(source, { vest: VEST, shirt: SHIRT, leather: LEATHER, metal: BRASS }), [scarf, pin] = buildScarf(source, { cloth: SCARF, glow: SALT }), vials = buildVials(source, { leather: LEATHER, glow: SALT, glass: SALT });
  add(...buildCoat(source, { cloth: COAT, lining: INSIDE }), ...buildPockets(source, { cloth: COAT, lining: INSIDE }), buildLapels(source, COAT), buildSleeves(source, COAT), buildRolls(source, INSIDE));
  const badge = buildBadge(parts.get("revers")!, { metal: BRASS, paper: rgb("#efe6cf"), field: rgb("#eef2f2") }), belt = vest.pop()!;
  add(...vest, scarf!, joined("leder", [belt, vials.leather]), joined("messing", [metal, badge.metal]), joined("salzkristall", [pin!, vials.glow]), vials.glass, badge.paper, badge.field);
  return parts;
}
