// Iuvares Dreiecke: Verteilung je Teil. Die Grenze folgt aus seiner Rolle. Das Kürzen selbst: kit/figur/density.ts.
import type { Plan } from "../kit/figur/density.ts";
import type { SourcePart } from "../kit/import/read.ts";

/** Dreiecke je Teil. Der Kittel ist seine größte Fläche und trägt mit dem Haar den Umriss. */
const SHARE: Readonly<Record<string, number>> = {
  haar: 15_000, salz: 800,
  gesicht: 5200, mund: 1200, auge: 800, iris: 1100, strich: 900, lidfalte: 160, braue: 160, glanz: 160,
  haut: 3600, unterarm: 700, mantel: 16_200, innen: 2400, revers: 2200, tasche: 2400, taschenfutter: 300, aermel: 5200, umschlag: 3000, weste: 2200, hemd: 1300, schal: 1600, leder: 700, messing: 700, hose: 3400, schuh: 2900, sohle: 800,
};
/** Unter Haar, Weste und Kittel sieht man nichts */
type At = (x: number, y: number, z: number) => boolean;
const all = (test: At) => ({ position, index }: SourcePart) => (t: number): boolean => [0, 1, 2].every((k) => { const i = index[t * 3 + k]! * 3; return test(position[i]!, position[i + 1]!, position[i + 2]!); });
const HIDDEN: Readonly<Record<string, (part: SourcePart) => (t: number) => boolean>> = {
  gesicht: all((_, y, z) => y > 1.66 || (y > 1.62 && z < 0.03) || (y > 1.57 && z < -0.05) || y < 1.385),
  weste: all((x, y, z) => z < -0.02 || Math.abs(x) > 0.1 || y > 1.4), hemd: all((x, y, z) => z < 0.01 || Math.abs(x) > 0.05 || y < 1.2), hose: all((_, y, z) => y > 1.085 || (y > 0.86 && z < -0.01)),
};
/** Wie stark das Kürzen auf Kanten und Umbrüche achtet */
const SHARP: Readonly<Record<string, number>> = { haar: 0.004, gesicht: 0.009, schuh: 0.004, hose: 0.005 };

export const PLAN: Plan = {
  figure: "Iuvare", role: "neben", share: { normal: SHARE, fein: {} },
  poses: [{ clip: "idle", at: 0.3 }, { clip: "walk", at: 0.1 }, { clip: "walk", at: 0.6 }, { clip: "winken", at: 0.5 }, { clip: "daumen-hoch", at: 0.5 }, { clip: "reach", at: 0.5 }],
  care: (name, part) => ({ normal: SHARP[name] ?? 0.0028, loose: true, ...(HIDDEN[name] ? { hidden: HIDDEN[name](part) } : {}) }),
};
