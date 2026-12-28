// Dreiecke der Unbekannten Person: Verteilung je Teil. Die Grenze folgt aus ihrer Rolle. Das Kürzen selbst: kit/figur/density.ts.
import type { Plan } from "../kit/figur/density.ts";
import type { SourcePart } from "../kit/import/read.ts";

/** Dreiecke je Teil. Mantel und Haar tragen die Figur. Das Gesicht ist im Dunkeln eine glatte Fläche, das Abzeichen bleibt ungekürzt, sonst franst sein Rand. Die Hose braucht auch oben Punkte: Dort misst das Spiel, wie dick der Schenkel auf der Bank liegt. */
const SHARE: Readonly<Record<string, number>> = { gesicht: 4600, haut: 7200, haar: 24_000, mantel: 24_500, innen: 2800, hose: 4400, schuh: 3200, sohle: 1200, fassung: 1900, material: 900 };
/** Nähte des Mantels bleiben zu, sonst stünden dort einzelne Dreiecke mit fremder Normale im Licht. */
const SEAMED = new Set(["mantel"]);
/** Schädel unter dem Haar und Hals im Kragen: dort sieht ihn niemand. */
const covered = ({ position, index }: SourcePart) => (t: number): boolean => { const at = (axis: number) => [0, 1, 2].map((k) => position[index[t * 3 + k]! * 3 + axis]!); return Math.max(...at(1)) < 1.33 || (Math.min(...at(1)) > 1.545 && Math.max(...at(2)) < 0.06); };

export const PLAN: Plan = {
  figure: "Unbekannte Person", role: "neben", share: { normal: SHARE, fein: {} },
  poses: [{ clip: "idle", at: 0.3 }, { clip: "walk", at: 0.1 }, { clip: "walk", at: 0.6 }, { clip: "winken", at: 0.5 }, { clip: "reach", at: 0.5 }, { clip: "vorstellen", at: 0.5 }],
  care: (name, part) => ({ normal: SEAMED.has(name) ? 0.006 : name === "haar" ? 0.004 : 0.0025, loose: !SEAMED.has(name), ...(name === "gesicht" ? { hidden: covered(part) } : {}) }),
};
