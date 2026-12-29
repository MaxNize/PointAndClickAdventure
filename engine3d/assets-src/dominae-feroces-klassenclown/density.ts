// Dominaes Dreiecke: Verteilung je Teil. Die Grenze folgt aus seiner Rolle. Das Kürzen selbst: kit/figur/density.ts.
import type { Plan } from "../kit/figur/density.ts";
import type { SourcePart } from "../kit/import/read.ts";

/** Dreiecke je Teil. Haar, Jacke und Ärmel tragen den Umriss und bekommen über die Hälfte. */
const SHARE: Readonly<Record<string, number>> = {
  haar: 20_600,
  gesicht: 4400, mund: 1200, auge: 800, iris: 1100, strich: 900, lidfalte: 160, braue: 160, glanz: 160,
  haut: 5600, unterarm: 380, jacke: 8600, futter: 900, aermel: 4600, aermel2: 2500, buendchen: 1300, flicken: 420, flicken2: 420, stiche: 420, naht: 480,
  hemd: 2700, hose: 7200, schuh: 3500, sohle: 700, senkel: 1000, tuch: 2300, tuchkante: 480, leder: 420, messing: 400, papier: 120, plakette: 120,
};
/** Unter Haar, Jacke und Hosenbein sieht man nichts */
type At = (x: number, y: number, z: number) => boolean;
const all = (test: At) => ({ position, index }: SourcePart) => (t: number): boolean => [0, 1, 2].every((k) => { const i = index[t * 3 + k]! * 3; return test(position[i]!, position[i + 1]!, position[i + 2]!); });
const HIDDEN: Readonly<Record<string, (part: SourcePart) => (t: number) => boolean>> = {
  gesicht: all((_, y, z) => y > 1.49 || (y > 1.445 && z < 0.02) || y < 1.215), hemd: all((_, y, z) => z < -0.012 || (z < 0.01 && y > 1.02)), hose: all((_, y) => y > 0.99),
};
const CARVED = new Set(["hose"]);

export const PLAN: Plan = {
  figure: "Dominae", role: "neben", share: { normal: SHARE, fein: {} },
  poses: [{ clip: "idle", at: 0.3 }, { clip: "walk", at: 0.1 }, { clip: "walk", at: 0.6 }, { clip: "winken", at: 0.5 }, { clip: "jubeln", at: 0.5 }, { clip: "pose", at: 0.5 }],
  care: (name, part) => ({ normal: CARVED.has(name) ? 0.006 : name === "haar" ? 0.004 : 0.0028, loose: !CARVED.has(name), ...(HIDDEN[name] ? { hidden: HIDDEN[name](part) } : {}) }),
};
