// Alle Teile des neuen Hausmeisters auf dem Skelett der Lieferung. Was ersetzt ist, steht in `REPLACED`, der Rest bleibt wie geliefert.
import { Color } from "three";
import { smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { buildApron } from "./apron.ts";
import { trunkSkin } from "./body.ts";
import { buildForearms, buildHands } from "./hands.ts";
import { buildHair } from "./hair.ts";
import { createHead } from "./head.ts";
import { buildShirt } from "./shirt.ts";
import { buildShoes } from "./shoes.ts";
import { buildSmall, buildStick, buildYarn } from "./tools.ts";
import { buildTrousers } from "./trousers.ts";
import { buildVest } from "./vest.ts";

const rgb = (hex: string): RGB => { const { r, g, b } = new Color(hex); return [r, g, b]; };
/** Farben der farbigen Fassung, aus der Lieferung */
const SKIN = rgb("#e8c8ae"), LINEN = rgb("#b8a888"), VEST = rgb("#6f6a58"), CANVAS = rgb("#9a8c70"), TWILL = rgb("#4a443e"), HAIR = rgb("#8d8478"), WOOD = rgb("#7a5232"), YARN = rgb("#c4c1b4"), IRON = rgb("#6b6f7a"), BRASS = rgb("#e6b04a"), KEY = rgb("#e0a92e");

/** Teile der Lieferung, die ganz ersetzt sind. `reisig` und `dunkel` entfallen: An der Klemme hängt nur noch Garn. */
export const REPLACED = ["hemd", "weste", "schurz", "hose", "schuh", "sohle", "haar", "bart", "haut", "holz", "reisig", "dunkel", "messing", "eisen", "papier", "plakette", "schluessel", "mopp-fransen"] as const;
/** Gesicht: Die Normalen folgen überwiegend einer glatten Kugel. Dunkel zeichnen Nase und Mund so keine Züge, das Profil bleibt. */
function calmFace(part: SourcePart): SourcePart {
  const normal = part.normal.slice(), n = v3(0, 0, 0), ball = v3(0, 0, 0);
  for (let i = 0; i < normal.length; i += 3) {
    const [x, y, z] = [part.position[i]!, part.position[i + 1]!, part.position[i + 2]!], share = 0.96 * smooth(0, 0.05, z) * smooth(1.385, 1.415, y) * smooth(1.625, 1.585, y);
    ball.set(x / 0.0135, (y - 1.52) / 0.0132, z / 0.0112).normalize();
    n.fromArray(normal, i).lerp(ball, share).normalize().toArray(normal, i);
  }
  return { ...part, normal };
}
export function freshParts(source: Source): Map<string, FreshPart> {
  const bone = (name: string) => source.bones.findIndex((b) => b.name === name), parts = new Map<string, FreshPart>(source.parts), skin = source.parts.get("gesicht")!, prop = source.bones[bone("prop_r")]!;
  prop.updateWorldMatrix(true, false);
  for (const name of REPLACED) parts.delete(name);
  const all = [calmFace(skin), buildHands(source), buildForearms(SKIN, bone), buildShirt(LINEN, bone), buildVest(VEST).part([], trunkSkin(bone)), ...buildApron(CANVAS, bone), buildTrousers(TWILL, bone),
    ...buildShoes({ leather: rgb("#453226"), sole: rgb("#1a120c"), cord: rgb("#8a7a5e"), metal: BRASS }, bone), ...buildHair(HAIR, bone, createHead(skin)), buildStick(WOOD, prop.matrixWorld, bone), buildYarn(YARN, prop.matrixWorld, bone), ...buildSmall({ gold: KEY, iron: IRON, brass: BRASS, wood: rgb("#8a6238"), cloth: CANVAS, card: rgb("#efe6cf") }, bone)];
  for (const part of all) parts.set(part.name, part);
  return parts;
}
