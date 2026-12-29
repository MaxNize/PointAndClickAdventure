// Iuvares Dreiecke: Verteilung je Teil. Die Grenze folgt aus seiner Rolle. Das Kürzen selbst: kit/figur/density.ts.
import type { Plan } from "../kit/figur/density.ts";
import type { SourcePart } from "../kit/import/read.ts";
import { holeShare } from "./coat.ts";

/** Dreiecke je Teil. Der Kittel ist seine größte Fläche und trägt mit dem Haar den Umriss. */
const SHARE: Readonly<Record<string, number>> = {
  haar: 13_300, salz: 800,
  gesicht: 5200, mund: 900, auge: 600, iris: 800, strich: 650, lidfalte: 160, braue: 160, glanz: 160,
  haut: 3200, unterarm: 900, mantel: 15_000, innen: 1900, revers: 2200, tasche: 2400, taschenfutter: 300, aermel: 4600, umschlag: 2500, weste: 2600, hemd: 1300, schal: 3000, leder: 1100, messing: 900, hose: 3900, schuh: 3700, sohle: 900,
};
/** Unter Haar, Weste und Kittel sieht man nichts */
type At = (x: number, y: number, z: number) => boolean;
const all = (test: At) => ({ position, index }: SourcePart) => (t: number): boolean => [0, 1, 2].every((k) => { const i = index[t * 3 + k]! * 3; return test(position[i]!, position[i + 1]!, position[i + 2]!); });
const HIDDEN: Readonly<Record<string, (part: SourcePart) => (t: number) => boolean>> = {
  gesicht: all((_, y, z) => y > 1.66 || (y > 1.62 && z < 0.03) || (y > 1.57 && z < -0.05) || y < 1.385),
  weste: all((x, y, z) => z < -0.02 || Math.abs(x) > 0.1 || y > 1.4), hemd: all((x, _, z) => z < 0.015 || Math.abs(x) > 0.055), hose: all((_, y, z) => y > 1.075 || (y > 0.9 && z < -0.02)), schuh: all((_, y) => y > 0.138),
  mantel: all((x, y, z) => y > 1.35 && holeShare(Math.atan2(x, z), y) < 0.62),
};
/** Wie stark das Kürzen auf Kanten und Umbrüche achtet */
const SHARP: Readonly<Record<string, number>> = { haar: 0.004, gesicht: 0.003, schuh: 0.004, hose: 0.005 };

export const PLAN: Plan = {
  figure: "Iuvare", role: "neben", share: { normal: SHARE, fein: {} },
  poses: [{ clip: "idle", at: 0.3 }, { clip: "walk", at: 0.1 }, { clip: "walk", at: 0.6 }, { clip: "winken", at: 0.5 }, { clip: "daumen-hoch", at: 0.5 }, { clip: "reach", at: 0.5 }],
  care: (name, part) => ({ normal: SHARP[name] ?? 0.0028, loose: true, ...(HIDDEN[name] ? { hidden: HIDDEN[name](part) } : {}) }),
};
