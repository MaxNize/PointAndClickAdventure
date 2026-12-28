// Fabulas Dreiecke: Verteilung je Teil. Die Grenze folgt aus ihrer Rolle. Das Kürzen selbst: kit/figur/density.ts.
import type { Plan } from "../kit/figur/density.ts";
import type { SourcePart } from "../kit/import/read.ts";

/** Dreiecke je Teil. Haar und Strick tragen den Umriss und bekommen zusammen die Hälfte. */
const SHARE: Readonly<Record<string, number>> = {
  haar: 19_400,
  gesicht: 4200, mund: 1200, auge: 800, iris: 1100, strich: 900, lidfalte: 160, braue: 160, glanz: 160, brillenrand: 1762,
  haut: 5600, oberteil: 3000, aermel: 3800, rock: 7600, rockfutter: 800, saum: 1700, guertel: 1300,
  cape: 4600, zopf: 4800, futter: 500, capesaum: 2600, kragen: 1300, manschette: 700,
  strumpf: 400, schuh: 1700, sohle: 400, einband: 900, papier: 1100, dunkel: 290, feder: 600, kiel: 160,
};
/** Unter Haar, Cape und Rock sieht man nichts */
const underHair = ({ position, index }: SourcePart) => (t: number): boolean => [0, 1, 2].every((k) => { const i = index[t * 3 + k]! * 3; return position[i + 1]! > 1.44 || (position[i + 1]! > 1.31 && position[i + 2]! < 0.01); });
const underCape = ({ position, index }: SourcePart) => (t: number): boolean => [0, 1, 2].every((k) => { const i = index[t * 3 + k]! * 3; return position[i + 1]! > 1.12 && position[i + 2]! < 0.03; });
const underSkirt = ({ position, index }: SourcePart) => (t: number): boolean => [0, 1, 2].every((k) => position[index[t * 3 + k]! * 3 + 1]! > 0.3);
const HIDDEN: Readonly<Record<string, (part: SourcePart) => (t: number) => boolean>> = { gesicht: underHair, oberteil: underCape, strumpf: underSkirt };
const SEAMED = new Set(["oberteil", "aermel"]);

export const PLAN: Plan = {
  figure: "Fabula", role: "neben", share: { normal: SHARE, fein: {} },
  poses: [{ clip: "idle", at: 0.3 }, { clip: "walk", at: 0.1 }, { clip: "walk", at: 0.6 }, { clip: "winken", at: 0.5 }, { clip: "reach", at: 0.9 }, { clip: "geschichte-erzaehlen", at: 0.5 }],
  care: (name, part) => ({ normal: SEAMED.has(name) ? 0.006 : name === "haar" ? 0.004 : 0.0025, loose: !SEAMED.has(name), ...(HIDDEN[name] ? { hidden: HIDDEN[name](part) } : {}) }),
};
