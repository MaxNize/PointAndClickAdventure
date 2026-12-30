// Die Gedenkstatue: eine gelieferte Figur, in aufrechter Haltung eingefroren, gekürzt und ganz aus Gold. Alles, was nur Farbe war (Iris, Glanz im
// Auge), fällt weg: Die Augen sind glatt wie bei jedem Standbild.
import fs from "node:fs";
import type { BufferGeometry } from "three";
import { sha256, sumsOf } from "../kit/import/delivery.ts";
import { frozen, type Still, stillPose } from "../kit/import/freeze.ts";
import { fail, readFigure, type Source } from "../kit/import/read.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const FILE = "vorlage.glb", MODEL = new URL("./quelle/vorlage.glb", import.meta.url), ORIGIN = new URL("./quelle/HERKUNFT.md", import.meta.url);

/** Liest die Vorlage. Eine andere Datei als in HERKUNFT.md bricht ab, wie bei jeder gelieferten Figur. */
export function template(): Promise<Source> {
  const bytes = fs.readFileSync(MODEL);
  if (sumsOf(fs.readFileSync(ORIGIN, "utf8")).get(FILE) !== sha256(bytes)) fail("figure.source-changed", `${FILE} passt nicht zur Summe in HERKUNFT.md`);
  return readFigure(bytes);
}

/** Sehr gerade, der Blick geht über die Halle, beide Arme hängen ruhig. In der Vorlage liegt die linke Hand an der Hüfte, die Winkel spiegeln den rechten Arm. */
export const STILL: Still = { clip: "idle", at: 0, turn: { upperarm_l: [-57, -37, 18], forearm_l: [94, -39, -3], hand_l: [20, 8, 48] } };
/** Teil der Vorlage, höchstens so viele Dreiecke, Kante ab so vielen Grad, Helligkeit des Goldes */
type Cast = readonly [part: string, triangles: number, crease: number, tone: number];
export const CASTS: readonly Cast[] = [
  ["gesicht", 8400, 75, 0.1], ["haar", 7800, 55, -0.25], ["haut", 5200, 75, 0.1], ["auge", 500, 80, 0.15], ["lidfalte", 200, 60, -0.3], ["braue", 200, 60, -0.3], ["mund", 900, 75, -0.1],
  ["hemd", 1800, 60, 0.15], ["weste", 2200, 60, -0.05], ["frack", 6400, 60, 0], ["innen", 1500, 60, -0.35], ["hose", 3000, 65, -0.05], ["schuh", 1900, 50, -0.15], ["sohle", 300, 40, -0.4],
  ["tuch", 900, 60, 0.1], ["feder", 190, 60, 0.2], ["messing", 300, 50, 0.1],
];
/** Matter Fleck am Ärmel: Mitte in Metern ab den Füßen und Halbmesser */
export const DULL: { at: V3; r: number } = { at: [-0.185, 1.1, 0.035], r: 0.085 };

/** Altes, stumpfes Gold: In der Sonne soll es glänzen, nicht überstrahlen */
export const OLD = { tone: -0.6, dirt: 0.3 };
const gild = (kit: Kit, g: BufferGeometry, tone: number): BufferGeometry => {
  kit.paint(g, { tone: Math.max(-1, OLD.tone + tone), dirt: OLD.dirt });
  kit.paint(g, { tone: -0.9, dirt: 1, where: ([x, y, z]) => Math.max(0, 1.25 - Math.hypot(x - DULL.at[0], (y - DULL.at[1]) * 0.7, z - DULL.at[2]) / DULL.r + (kit.noise(x * 40, y * 40, z * 40) - 0.5) * 0.6) });
  g.userData.painted = true;
  return g;
};
/** Alle Teile in ihrer Haltung, vergoldet, Füße auf y = 0, Blick +Z */
export async function statue(kit: Kit): Promise<BufferGeometry[]> {
  const source = await template(), pose = stillPose(source, STILL);
  return Promise.all(CASTS.map(async ([name, triangles, crease, tone]) => gild(kit, await frozen(source.parts.get(name) ?? fail("figure.override-unused", `Das Teil „${name}“ gibt es in der Vorlage nicht`), pose, { error: 0.004, triangles, color: 0, loose: true }, crease), tone)));
}
