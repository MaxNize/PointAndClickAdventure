// Alle Teile der neuen Regina auf dem Skelett der Vorlage, dazu je Teil die Stofffamilie des neuen dunklen Stoffs.
import { Color } from "three";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { buildBoots, buildStockings, button } from "./legs.ts";
import { buildHair, onHead } from "./hair.ts";
import { buildBadge, buildBow, buildBraid, buildJewels } from "./braid.ts";
import { Net } from "../kit/figur/mesh.ts";
import { pieces, reshaped } from "./sculpt.ts";
import { buildSkirt } from "./skirt.ts";
import { buildCape } from "./cape.ts";
import { CAPE } from "./capeMotion.ts";
import { wrapSkin } from "../kit/figur/wrap.ts";
import { v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";

const rgb = (hex: string): RGB => { const { r, g, b } = new Color(hex); return [r, g, b]; };
/** Farben der farbigen Fassung, aus der Vorlage */
const BLUE = rgb("#39456e"), DEEP = rgb("#2f3a60"), SILK = rgb("#6b7aa8"), SILVER = rgb("#dfe6f0"), METAL = rgb("#d8dbe2"), KNIT = rgb("#e6dfe2");

/** Teile der Vorlage, die ganz ersetzt sind */
export const REPLACED = ["cape", "capesaum", "rock", "saum", "strumpf", "stiefel", "sohle", "band", "haar", "messing", "papier", "plakette", "sternsilber"] as const;
export function freshParts(source: Source): Map<string, FreshPart> {
  const old = (...names: string[]): SourcePart[] => names.map((n) => source.parts.get(n)!), bone = (name: string) => source.bones.findIndex((b) => b.name === name), head = bone("head");
  const parts = new Map<string, FreshPart>(source.parts), put = (net: Net, from: readonly SourcePart[]) => parts.set(net.name, net.part(from));
  for (const name of REPLACED) parts.delete(name);
  for (const [name, part] of reshaped(source)) parts.set(name, part);
  const cape = buildCape({ cloth: BLUE, lining: SILK, braid: SILVER, thread: SILVER }), jewels = buildJewels({ glow: SILVER, silver: METAL }, pieces(old("sternsilber")[0]!));
  const drape = wrapSkin(CAPE, bone);
  for (const net of Object.values(cape)) parts.set(net.name, net.part([], drape));
  for (const net of buildSkirt({ cloth: DEEP, lining: DEEP, hem: SILVER, sash: SILVER })) put(net, net.name === "schaerpe" ? old("band", "mieder").map((p) => above(p, 0.9)) : old("rock", "saum"));
  for (const net of buildStockings({ knit: KNIT, cuff: SILVER })) put(net, old("strumpf"));
  const [leather, sole, bootButtons] = buildBoots({ leather: rgb("#4a3a44"), sole: rgb("#1e1620"), button: METAL }) as [Net, Net, Net];
  put(leather, old("stiefel", "sohle")); put(sole, old("sohle")); put(bootButtons, old("stiefel"));
  parts.set("haar", buildHair(rgb("#ffffff"), bone)); parts.set("kranz", onHead(buildBraid(rgb("#ffffff")), head));
  const buttons = new Net("knopf", METAL), silver = new Net("plakettenrand", METAL), gold = new Net("plakette", rgb("#f2c14a"));
  for (const { at, size } of pieces(old("messing")[0]!)) if (size < 0.012) button(buttons, at.clone().add(v3(0, 0, 0.0006)), v3(at.x * 0.9, 0, at.z).normalize(), 0.0042, 0.0028);
  put(buttons, old("mieder"));
  buildBadge(silver, gold); put(silver, old("mieder")); put(gold, old("mieder"));
  put(buildBow(SILVER), old("mieder", "hemd").map((p) => above(p, 1.2)));
  // Am Kopf stecken die Sterne im Kranz, die Brosche sitzt auf der Brust
  const neck = bone("chest");
  for (const net of Object.values(jewels) as Net[]) parts.set(net.name, net.part([], (p) => [[p.y > 1.4 ? head : neck, 1]]));
  return parts;
}
/** Nur die Punkte eines Teils über einer Höhe, als Quelle für Gewichte */
function above(part: SourcePart, y: number): SourcePart {
  const keep = Array.from({ length: part.position.length / 3 }, (_, i) => i).filter((i) => part.position[i * 3 + 1]! > y), take = <T extends Float32Array | Uint16Array>(list: T, n: number): T => (list.constructor as unknown as { from(l: number[]): T }).from(keep.flatMap((i) => [...list.subarray(i * n, i * n + n)]));
  return { ...part, position: take(part.position, 3), joint: take(part.joint, 4), weight: take(part.weight, 4) };
}
