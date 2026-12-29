// Honors Dreiecke: Verteilung je Teil. Die Grenze folgt aus seiner Rolle. Das Kürzen selbst: kit/figur/density.ts.
import type { Plan } from "../kit/figur/density.ts";
import type { SourcePart } from "../kit/import/read.ts";

/** Dreiecke je Teil. Haar, Weste und Hose tragen den Umriss und bekommen über die Hälfte. */
const SHARE: Readonly<Record<string, number>> = {
  haar: 19_500,
  gesicht: 5000, mund: 1200, auge: 700, iris: 1100, strich: 800, braue: 160, glanz: 160,
  haut: 5400, weste: 8500, futter: 500, aermel: 5400, hemdbrust: 700, kragen: 1500, manschette: 1000, hemdknopf: 120, krawatte: 1000, krawattenband: 80,
  messing: 500, leiste: 260, spange: 420, spangenschnalle: 260, leder: 1000, schnalle: 400, flicken: 640, stiche: 460, punkte: 420, fassung: 300, plakettenrahmen: 260, plakettenfeld: 60, plakette: 60,
  einband: 900, einband2: 800, seiten: 220, seiten2: 200, schild: 40, schild2: 40, leseband: 70, brillenrand: 1700,
  hose: 7000, schuh: 3850, sohle: 960, senkel: 1000, oesen: 300,
};
/** Unter Haar, Weste und Hosenbund sieht man nichts */
type At = (x: number, y: number, z: number) => boolean;
const all = (test: At) => ({ position, index }: SourcePart) => (t: number): boolean => [0, 1, 2].every((k) => { const i = index[t * 3 + k]! * 3; return test(position[i]!, position[i + 1]!, position[i + 2]!); });
const HIDDEN: Readonly<Record<string, (part: SourcePart) => (t: number) => boolean>> = {
  gesicht: all((_, y, z) => y > 1.445 || (y > 1.415 && z < 0.03) || (y > 1.375 && z < -0.05) || y < 1.2), hose: all((_, y) => y > 0.922), futter: all((_, y) => y < 1.17 && y > 0.918),
};
const CARVED = new Set(["hose", "weste"]);
/** Wie stark das Kürzen auf Kanten und Umbrüche achtet */
const SHARP: Readonly<Record<string, number>> = { haar: 0.004, kragen: 0.007, schuh: 0.004, gesicht: 0.009 };

export const PLAN: Plan = {
  figure: "Honor", role: "neben", share: { normal: SHARE, fein: {} },
  poses: [{ clip: "idle", at: 0.3 }, { clip: "walk", at: 0.1 }, { clip: "walk", at: 0.6 }, { clip: "winken", at: 0.5 }, { clip: "punkte-zaehlen", at: 0.5 }, { clip: "reach", at: 0.5 }],
  care: (name, part) => ({ normal: CARVED.has(name) ? 0.005 : SHARP[name] ?? 0.0028, loose: !CARVED.has(name), ...(HIDDEN[name] ? { hidden: HIDDEN[name](part) } : {}) }),
};
