// Alle Teile des neuen Honor auf dem Skelett der Lieferung. `REPLACED` ist ganz neu gebaut, der Rest feiner geformt oder unverändert.
import { Color } from "three";
import type { Net } from "../kit/figur/mesh.ts";
import { smooth, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { bell, polished } from "./body.ts";
import { buildBooks } from "./books.ts";
import { buildHair } from "./hair.ts";
import { buildTrousers, creaseAt } from "./legs.ts";
import { buildGlasses, calmFace, cleanLashes, hands } from "./sculpt.ts";
import { buildCollar, buildFront, buildTie } from "./shirt.ts";
import { buildShoes } from "./shoes.ts";
import { lifted } from "./shoulder.ts";
import { buildCuffs, buildSleeves } from "./sleeves.ts";
import { buildBadge, buildBelt, buildButtons, buildPatch, buildPockets, buildPoints, buildStrap } from "./trim.ts";
import { buildVest } from "./vest.ts";

const rgb = (hex: string): RGB => { const { r, g, b } = new Color(hex); return [r, g, b]; };
/** Farben der farbigen Fassung, aus der Lieferung */
const VEST = rgb("#5c6274"), LINEN = rgb("#eee6da"), CLOTH = rgb("#454350"), PATCH = rgb("#8a7a66"), SHOE = rgb("#4a3a32"), SOLE = rgb("#1e1614"), BELT = rgb("#6a3f28"), BRASS = rgb("#e6b04a"), PAPER = rgb("#efe6cf"), PLATE = rgb("#7d8596"), HAIR = rgb("#4d4a58"), BLUE = rgb("#4a5a7a"), BROWN = rgb("#7a4a3a");

/** Dünn getragen: an den Knien, an der Bügelfalte und seitlich, wo die Bücher anliegen, ist das Tuch blank. Vorn auf der Mitte des Oberschenkels und auf dem Schienbein liegt ein matter Schimmer, darüber bleibt es stumpf. Auf den Rücken der Falten reibt sich das Tuch zuerst ab */
const wornLegs = (x: number, y: number, z: number): number => Math.max(0.7 * smooth(0.0003, 0.002, creaseAt(x, y, z)) * smooth(0.6, 0.55, y), 0.62 * smooth(0.004, 0.026, z) * Math.max(bell(y, 0.655, 0.072), bell(y, 0.33, 0.08)) * smooth(0.785, 0.73, y), 0.85 * bell(y, 0.507, 0.034) * smooth(0.012, 0.03, z), 0.5 * bell(Math.abs(x), 0.0525, 0.0035) * smooth(0.02, 0.032, z) * smooth(0.1, 0.2, y) * smooth(0.8, 0.62, y), 0.62 * smooth(-0.078, -0.09, x) * bell(y, 0.82, 0.05));
/** An der Weste sind es der Saum, die Knopfleiste und die Stelle unter dem rechten Arm */
const wornVest = (x: number, y: number, z: number): number => Math.max(0.55 * smooth(0.93, 0.915, y), 0.5 * bell(x, 0.008, 0.004) * smooth(0.03, 0.045, z) * smooth(1.12, 1.1, y), 0.45 * smooth(-0.06, -0.074, x) * bell(y, 1.0, 0.05));

/** Teile der Lieferung, die ganz ersetzt sind */
export const REPLACED = ["weste", "hemd", "krawatte", "hose", "dunkel", "schuh", "sohle", "leder", "messing", "papier", "plakette", "flicken", "punkte", "haar", "einband", "einband2", "lidfalte"] as const;
export function freshParts(source: Source): Map<string, FreshPart> {
  const old = (name: string): SourcePart => source.parts.get(name)!, parts = new Map<string, FreshPart>(source.parts), bone = (name: string) => source.bones.findIndex((b) => b.name === name), tie = [...old("krawatte").color.subarray(0, 3)] as unknown as RGB;
  const body = [old("weste")];
  /** Gelenke der einen Seite auf die andere */
  const twins = (from: string, to: string) => new Map(["thigh", "shin", "foot", "toe"].map((name) => [bone(name + from), bone(name + to)] as const));
  const add = (...made: readonly FreshPart[]) => { for (const part of made) parts.set(part.name, part); }, put = (from: readonly SourcePart[], ...nets: readonly Net[]) => add(...nets.map((net) => net.part(from))), wear = (...nets: readonly Net[]) => add(...nets.map((net) => lifted(source, net.part(body))));
  for (const name of REPLACED) parts.delete(name);
  wear(...buildVest({ cloth: VEST, lining: VEST }));
  add(buildSleeves(source, LINEN, old("weste")), ...buildCuffs(source, { cloth: LINEN, button: PAPER }));
  wear(buildFront(LINEN), buildCollar(LINEN), ...buildTie(tie));
  wear(buildButtons(BRASS), buildPockets(VEST), ...buildStrap({ cloth: VEST, metal: BRASS }), ...buildBelt({ leather: BELT, metal: BRASS }));
  wear(...buildPatch({ cloth: PATCH, thread: PAPER }), ...buildPoints({ point: tie, metal: BRASS }), ...buildBadge({ metal: BRASS, paper: PAPER, field: PLATE }));
  add(polished(parts.get("weste")!, wornVest), polished(buildTrousers(CLOTH, old("hose"), new Map([[1, twins("_l", "_r")], [-1, twins("_r", "_l")]]), bone("hips")), wornLegs));
  put([old("schuh"), old("sohle")], ...buildShoes({ leather: SHOE, sole: SOLE, lace: SOLE }));
  const head = bone("head"), prop = bone("prop_l"), eyes = new Set([bone("eye_l"), bone("eye_r")]);
  add(calmFace(old("gesicht")), cleanLashes(old("strich"), eyes));
  add(hands(source), buildHair(HAIR, head), buildGlasses(old("brillenrand"), head));
  add(...buildBooks(source, { cover: BLUE, paper: PAPER, label: PAPER, ribbon: PATCH }, { cover: BROWN, paper: PAPER, label: PAPER, ribbon: PATCH }).map((net) => net.part([], () => [[prop, 1]])));
  return parts;
}
