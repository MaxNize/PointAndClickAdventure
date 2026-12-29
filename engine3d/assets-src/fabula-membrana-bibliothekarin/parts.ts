// Alle Teile der neuen Fabula auf dem Skelett der Lieferung. `REPLACED` ist ganz neu gebaut, der Rest feiner geformt oder unverändert.
import { Color } from "three";
import type { Net } from "../kit/figur/mesh.ts";
import { v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import { wrapSkin } from "../kit/figur/wrap.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { buildBook, buildQuill } from "./book.ts";
import { buildCape, CAPE } from "./cape.ts";
import { buildBelt, buildCollar, buildCuffs, buildSkirt } from "./dress.ts";
import { buildHair } from "./hair.ts";
import { dressParts, only, reshaped } from "./sculpt.ts";

const rgb = (hex: string): RGB => { const { r, g, b } = new Color(hex); return [r, g, b]; };
/** Farben der farbigen Fassung, aus der Lieferung */
const DRESS = rgb("#4f5e52"), WOOL = rgb("#7a5a4a"), LINEN = rgb("#efe4c8"), YARN = rgb("#c9b48a"), HAIR = rgb("#a39a90"), LEATHER = rgb("#8a3f36"), PAPER = rgb("#efe6cf"), QUILL = rgb("#f1e6cc"), INK = rgb("#2c1c18");

/** Teile der Lieferung, die ganz ersetzt sind */
export const REPLACED = ["kleid", "strick", "kragen_", "saum", "haar", "papier", "dunkel", "einband", "feder"] as const;
export function freshParts(source: Source): Map<string, FreshPart> {
  const old = (name: string): SourcePart => source.parts.get(name)!, bone = (name: string) => source.bones.findIndex((b) => b.name === name), at = (name: string) => source.bones[bone(name)]!.getWorldPosition(v3(0, 0, 0));
  const parts = new Map<string, FreshPart>(source.parts), put = (net: Net, from: readonly SourcePart[]) => parts.set(net.name, net.part(from)), stuck = (net: Net, name: string) => parts.set(net.name, net.part([], () => [[bone(name), 1]]));
  const height = (name: string, low: number, high: number) => { const part = old(name); return only(part, ([v]) => part.position[v! * 3 + 1]! > low && part.position[v! * 3 + 1]! < high); };
  for (const name of REPLACED) parts.delete(name);
  for (const [name, part] of reshaped(source)) parts.set(name, part);
  const { skirt, body } = dressParts(source), drape = wrapSkin(CAPE, bone);
  for (const net of buildSkirt({ cloth: DRESS, lining: DRESS, hem: YARN })) put(net, [skirt]);
  put(buildBelt(YARN), [height("saum", 0.9, 1)]);
  for (const net of Object.values(buildCape({ wool: WOOL, lining: WOOL, yarn: YARN }))) parts.set(net.name, net.part([], drape));
  put(buildCollar(LINEN), [height("kragen_", 1.15, 1.3), body]);
  put(buildCuffs(LINEN, ["l", "r"].map((s) => ({ elbow: at(`forearm_${s}`), wrist: at(`hand_${s}`) }))), [height("kragen_", 0.7, 0.9)]);
  for (const net of buildBook({ leather: LEATHER, paper: PAPER, ink: INK, ribbon: LEATHER })) stuck(net, "prop_l");
  for (const net of buildQuill({ vane: QUILL })) stuck(net, "head");
  parts.set("haar", buildHair(HAIR, bone("head")));
  // Oberes Feld der Plakette: Es war dasselbe Papier wie das Buch
  parts.set("plakettenfeld", { ...height("papier", 1, 1.2), name: "plakettenfeld" });
  return parts;
}
