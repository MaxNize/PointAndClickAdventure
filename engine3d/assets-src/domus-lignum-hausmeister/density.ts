// Dreiecke des Hausmeisters: Verteilung je Teil. Die Grenze folgt aus seiner Rolle. Das Kürzen selbst: kit/figur/density.ts.
import type { Plan } from "../kit/figur/density.ts";
import type { SourcePart } from "../kit/import/read.ts";

/** Dreiecke je Teil in `normal`. Kleidung trägt ihn: Schürze und Hemd bekommen am meisten, das Haar ein Fünftel. */
const SHARE: Readonly<Record<string, number>> = {
  haar: 14_300, bart: 4200,
  gesicht: 4400, mund: 1000, auge: 700, iris: 900, strich: 700, lidfalte: 180, braue: 180, glanz: 160,
  haut: 8200, unterarm: 900, hemd: 9500, weste: 5000, hose: 8500,
  schoss: 5900, tasche: 1500, schossfutter: 800, latz: 4700, band: 4600, schlaufe: 250,
  schuh: 5000, sohle: 1900, senkel: 1500, oesen: 500,
  holz: 2400, knoepfe: 750, "mopp-fransen": 7600, schluessel: 1300, eisen: 1400, messing: 400, plakette: 180,
};
/** In `fein` gibt es nur eine Grenze: Die Hände kommen aus einem sehr dichten Feld. */
const FINE: Readonly<Record<string, number>> = { haut: 20_000 };
/** Der Schädel liegt hinten und seitlich unter dem Haarkranz, der Hals im Kragen. Dort sieht ihn niemand. */
const unseen = ({ position, index }: SourcePart) => (t: number): boolean => [0, 1, 2].every((k) => { const i = index[t * 3 + k]! * 3, y = position[i + 1]!, z = position[i + 2]!; return y < 1.33 || (y > 1.46 && y < 1.57 && z < -0.03); });
/** Kleine feste Teile, bei denen eine verlorene Kante sofort auffällt */
const TIGHT = new Set(["schluessel", "eisen", "senkel", "knoepfe", "mopp-fransen"]);

export const PLAN: Plan = {
  figure: "Hausmeister", role: "wichtig", share: { normal: SHARE, fein: FINE },
  poses: [{ clip: "idle", at: 0.3 }, { clip: "walk", at: 0.1 }, { clip: "walk", at: 0.6 }, { clip: "winken", at: 0.5 }, { clip: "wischen", at: 0.2 }, { clip: "wischen", at: 0.7 }, { clip: "reach", at: 0.5 }],
  care: (name, part) => ({ normal: name === "haar" || name === "bart" ? 0.004 : TIGHT.has(name) ? 0.0015 : 0.003, ...(name === "gesicht" ? { hidden: unseen(part) } : {}) }),
};
