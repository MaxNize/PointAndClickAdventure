// Dreiecke des Prüfers: Verteilung je Teil. Die Grenze folgt aus seiner Rolle. Das Kürzen selbst: kit/figur/density.ts.
import type { Plan } from "../kit/figur/density.ts";
import type { SourcePart } from "../kit/import/read.ts";

/** Dreiecke je Teil. Talar und Haar tragen die Figur, die Züge im Gesicht sieht man im Dunkeln nie. */
const SHARE: Readonly<Record<string, number>> = {
  gesicht: 4600, mund: 900, auge: 700, iris: 800, strich: 600, lidfalte: 150, braue: 150, glanz: 130,
  haut: 7600, haar: 10_500, robe: 18_000, futter: 3000, schaerpe: 3600, aufschlag: 1300, hutband: 900, hemd: 2600, manschette: 700, hut: 2400, hose: 2000,
  schuh: 3400, sohle: 1000, holz: 500, papier: 1000, schrift: 60, feder: 1100, klemme: 700, fassung: 2800, glaeser: 520, hemdknopf: 400, plakette: 280, zeichen: 500, paspel: 1500,
};
/** Nähte des Talars bleiben zu, sonst stünden dort einzelne Dreiecke mit fremder Normale im Licht. */
const SEAMED = new Set(["robe"]);
/** Der Schädel liegt unter Hut und Haar, dort sieht ihn niemand. */
const underHat = ({ position, index }: SourcePart) => (t: number): boolean => [0, 1, 2].every((k) => position[index[t * 3 + k]! * 3 + 1]! > 1.715);

export const PLAN: Plan = {
  figure: "Prüfer", role: "neben", share: { normal: SHARE, fein: {} },
  poses: [{ clip: "idle", at: 0.3 }, { clip: "walk", at: 0.1 }, { clip: "walk", at: 0.6 }, { clip: "winken", at: 0.5 }, { clip: "reach", at: 0.5 }, { clip: "benoten", at: 0.3 }],
  care: (name, part) => ({ normal: SEAMED.has(name) ? 0.006 : name === "haar" ? 0.004 : 0.0025, loose: !SEAMED.has(name), ...(name === "gesicht" ? { hidden: underHat(part) } : {}) }),
};
