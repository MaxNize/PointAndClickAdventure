// Reginas Dreiecke: Grenze und Verteilung je Teil. Das Kürzen selbst: kit/figur/density.ts.
import type { Detail, Plan } from "../kit/figur/density.ts";
import type { SourcePart } from "../kit/import/read.ts";

/** Diese Fassung landet in der GLB. Als Wert in der Quelle und nicht als Umgebungsvariable, denn der Zwischenspeicher der Assets kennt
 *  nur Quellen: Sonst läge die feine Fassung unter dem Schlüssel der normalen. */
export const DETAIL = "normal" as Detail;

/** Dreiecke je Teil in `normal`. Zuerst verteilt, dann gebaut: Haar trägt die Figur und bekommt ein Drittel. */
const SHARE: Readonly<Record<string, number>> = {
  haar: 28_100, kranz: 4000,
  gesicht: 5000, mund: 1200, auge: 800, iris: 1000, strich: 700, lidfalte: 180, braue: 180, glanz: 160,
  haut: 8000, hemd: 7400, mieder: 5200, cape: 6600, futter: 900, borte: 2300, capesaum: 1484,
  rock: 6600, rockfutter: 1300, saum: 2200, schaerpe: 1800,
  strumpf: 2200, bund: 1100, stiefel: 4600, sohle: 1000, knoepfe: 900,
  knopf: 800, plakettenrand: 400, plakette: 200, schleife: 2300, silber: 1100,
};
/** In `fein` gibt es nur eine Grenze: Die Hände kommen aus einem sehr dichten Feld. */
const FINE: Readonly<Record<string, number>> = { haut: 20_000 };
/** Ärmel: Über die Naht der Vorlage hinweg gekürzt, stünden dort einzelne Dreiecke mit fremder Normale im Licht. */
const SEAMED = new Set(["hemd", "mieder"]);
/** Der Schädel liegt unter Haar und Kranz, dort sieht ihn niemand. */
const underHair = ({ position, index }: SourcePart) => (t: number): boolean => [0, 1, 2].every((k) => { const i = index[t * 3 + k]! * 3; return position[i + 1]! > 1.5 || (position[i + 1]! > 1.35 && position[i + 2]! < 0.005); });

export const PLAN: Plan = {
  figure: "Regina", limit: { normal: 100_000, fein: 250_000 }, share: { normal: SHARE, fein: FINE },
  // `swing` biegt das Haar: Ohne das fielen gerade die Punkte weg, an denen es sich im Spiel krümmt, und es knickte wie Papier
  poses: [{ clip: "idle", at: 0.3 }, { clip: "walk", at: 0.1, swing: 20 }, { clip: "walk", at: 0.6, swing: -20 }, { clip: "winken", at: 0.5, swing: 24 }, { clip: "reach", at: 0.9, swing: -24 }, { clip: "bruder-frage", at: 0.5 }],
  care: (name, part) => ({ normal: SEAMED.has(name) ? 0.006 : name === "haar" ? 0.004 : 0.0025, loose: !SEAMED.has(name), ...(name === "gesicht" ? { hidden: underHair(part) } : {}) }),
};
