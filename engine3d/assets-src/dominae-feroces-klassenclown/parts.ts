// Alle Teile des neuen Dominae auf dem Skelett der Lieferung. `REPLACED` ist ganz neu gebaut, der Rest feiner geformt oder unverändert.
import { Color } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { buildHair } from "./hair.ts";
import { buildBody, buildCuffs, buildPatches, buildSleeves, type Arm } from "./jacket.ts";
import { buildBoots, trousers } from "./legs.ts";
import { buildForearms, calmFace, hands, torsoAndArms } from "./sculpt.ts";
import { buildScarf, buildShirt, buildStar } from "./shirt.ts";

const rgb = (hex: string): RGB => { const { r, g, b } = new Color(hex); return [r, g, b]; };
/** Farben der farbigen Fassung, aus der Lieferung */
const JACKET = rgb("#4a7a74"), RUST = rgb("#c9603a"), SHIRT = rgb("#f3e2b8"), SCARF = rgb("#ff7a5c"), YELLOW = rgb("#e8b93c"), PURPLE = rgb("#7a4a8a"), CREAM = rgb("#efe6cf"), HAIR = rgb("#d8482e"), SKIN = rgb("#e8b48e");

/** Teile der Lieferung, die ganz ersetzt sind */
export const REPLACED = ["hemd", "jacke", "aermel2", "flicken", "flicken2", "schuh", "sohle", "tuch", "haar", "spassstern"] as const;
export function freshParts(source: Source): Map<string, FreshPart> {
  const old = (name: string): SourcePart => source.parts.get(name)!, bone = (name: string) => source.bones.findIndex((b) => b.name === name), at = (name: string) => source.bones[bone(name)]!.getWorldPosition(v3(0, 0, 0));
  const parts = new Map<string, FreshPart>(source.parts), put = (from: readonly SourcePart[], ...nets: readonly Net[]) => { for (const net of nets) parts.set(net.name, net.part(from)); };
  const arms: Arm[] = ([["r", 1], ["l", -1]] as const).map(([k, s]) => ({ shoulder: at(`upperarm_${k}`), elbow: at(`forearm_${k}`), wrist: at(`hand_${k}`), s }));
  const [torso, sleeves] = torsoAndArms(source, "jacke"), [body] = torsoAndArms(source, "hemd"), chest = (net: Net, name: string) => parts.set(net.name, net.part([], () => [[bone(name), 1]]));
  for (const name of REPLACED) parts.delete(name);
  parts.set("gesicht", calmFace(old("gesicht")));
  parts.set("haut", hands(source));
  parts.set("hose", trousers(old("hose")));
  put([torso], ...buildBody({ cloth: JACKET, lining: JACKET }));
  const [cuffs, stitches] = buildCuffs(arms, YELLOW, YELLOW) as [Net, Net], seams = new Net("naht", YELLOW), patched = buildPatches({ flicken: YELLOW, flicken2: PURPLE }, seams);
  put([sleeves], ...buildSleeves(arms, { cloth: JACKET, other: RUST }), cuffs, stitches, buildForearms(arms, SKIN));
  put([torso], ...patched, seams);
  put([body], buildShirt(SHIRT));
  put([old("tuch")], ...buildScarf(SCARF, SCARF));
  chest(buildStar(SCARF), "chest");
  const [leather, sole, lace] = buildBoots({ leather: RUST, sole: CREAM, lace: CREAM }) as [Net, Net, Net];
  put([old("schuh"), old("sohle")], leather, lace);
  put([old("sohle")], sole);
  parts.set("haar", buildHair(HAIR, bone("head")));
  return parts;
}
