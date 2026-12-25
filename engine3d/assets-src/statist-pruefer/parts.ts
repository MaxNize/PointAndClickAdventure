// Alle Teile des neuen Prüfers auf dem Skelett der Lieferung.
import { Color } from "three";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { Net } from "../kit/figur/mesh.ts";
import type { FreshPart, RGB } from "../kit/figur/shape.ts";
import { buildBoard, buildQuill } from "./board.ts";
import { calmFace } from "./face.ts";
import { buildGlasses, eyeOf } from "./glasses.ts";
import { buildHair } from "./hair.ts";
import { buildHat } from "./hat.ts";
import { hands } from "./hold.ts";
import { buildShoes, buildTrousers } from "./legs.ts";
import { buildRobe } from "./robe.ts";
import { sewing, skinOf } from "./sewing.ts";
import { buildBadge, buildSash, buildShirt } from "./shirt.ts";
import { buildSleeves } from "./sleeve.ts";
import { rigid } from "./small.ts";

const rgb = (hex: string): RGB => { const { r, g, b } = new Color(hex); return [r, g, b]; };
/** Farben der farbigen Fassung, aus der Lieferung */
const ROBE = rgb("#3a3f44"), LINING = rgb("#4c6668"), SASH = rgb("#7fa8a8"), SHIRT = rgb("#ece6da"), FELT = rgb("#2c3034"), SIGN = rgb("#9adede"), HAIR = rgb("#5a5a60"), IRON = rgb("#6b6f7a"), BRASS = rgb("#e6b04a"), LEATHER = rgb("#1e1c20"), PAPER = rgb("#efe6cf");

/** Teile der Lieferung, die ganz ersetzt sind */
export const REPLACED = ["robe", "schaerpe", "hemd", "hut", "zeichen", "haar", "eisen", "hose", "schuh", "sohle", "holz", "papier", "dunkel", "messing", "plakette"] as const;
export function freshParts(source: Source): Map<string, FreshPart> {
  const old = (...names: string[]): SourcePart[] => names.map((n) => source.parts.get(n)!), head = source.bones.findIndex((b) => b.name === "head"), parts = new Map<string, FreshPart>(source.parts);
  const put = (part: FreshPart) => parts.set(part.name, part), onHead = (net: Net) => put(net.part([], () => [[head, 1]])), onBody = (net: Net) => put(net.part([], skinOf(source))), near = (net: Net, ...names: string[]) => put(net.part(old(...names)));
  for (const name of REPLACED) parts.delete(name);
  const sewn = sewing(source, { cloth: ROBE, lining: LINING }), cuff = new Net("aufschlag", SASH), wrist = new Net("manschette", SHIRT);
  buildRobe(sewn); buildSleeves(source, sewn, cuff, wrist);
  for (const part of sewn.done()) put(part);
  for (const net of [cuff, wrist]) put(net.part([], skinOf(source, [{ from: 0, piece: "sleeve" }])));
  const { shirt, buttons } = buildShirt({ shirt: SHIRT, button: IRON }), { sash, piping } = buildSash({ sash: SASH, glow: SIGN });
  for (const net of [shirt, buttons, sash, piping, buildBadge({ rim: BRASS, field: rgb("#6a7a80") })]) onBody(net);
  const { felt, band, sign } = buildHat({ felt: FELT, band: SASH, sign: SIGN }), { frame, lenses } = buildGlasses(eyeOf(old("augenlicht")[0]!), { wire: IRON, glass: SHIRT });
  for (const net of [felt, band, sign, frame, lenses]) onHead(net);
  put(calmFace(old("gesicht")[0]!)); put(hands(source)); put(buildHair(HAIR, head));
  near(buildTrousers(rgb("#2a2c30")), "hose");
  const { leather, sole } = buildShoes({ leather: LEATHER, sole: rgb("#0a090b") });
  near(leather, "schuh", "sohle"); near(sole, "sohle");
  const { wood, paper, ink, clip } = buildBoard({ wood: rgb("#7a5232"), paper: PAPER, ink: rgb("#2c1c18"), metal: BRASS });
  for (const net of [wood, paper, ink, clip]) put(rigid(net, source, "prop_l"));
  put(rigid(buildQuill({ shaft: PAPER, vane: PAPER }), source, "prop_r"));
  return parts;
}
