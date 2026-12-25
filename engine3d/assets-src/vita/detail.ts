// Wie fein die neue Vita gebaut wird. Beide Fassungen kommen aus derselben Quelle: Skelett, Bewegungen, Materialien, Knoten und
// Umriss sind gleich, nur die Dichte des Netzes ist verschieden. Alles, was Dreiecke kostet, steht hier.
import { limitFor, type Detail } from "../kit/figur/limits.ts";
import type { SourceName } from "./source.ts";

/** Diese Fassung landet in der GLB. Als Wert in der Quelle und nicht als Umgebungsvariable, denn der Zwischenspeicher der Assets kennt
 *  nur Quellen: Sonst läge die feine Fassung unter dem Schlüssel der normalen. */
export const BUILD: Detail = "normal";
export type Density = {
  /** Feste Grenze der ganzen Figur nach ihrer Rolle, mit Haar, Spitze, Schleppe und Kolben */ triangles: number;
  hair: { /** Ringe je Strähne, Anteil */ rings: number; /** Seiten einer breiten, mittleren und feinen Strähne */ sides: readonly [number, number, number] };
  skirt: { /** Spalten je Bogen */ columns: number; rows: number; inside: number; /** So weit reicht eine Lage unter die darüber, in Metern */ under: number; /** Stege je Bogen und Teilstücke je Öse */ bars: number; loop: number };
  train: { /** Punkte entlang des Saums */ bins: number };
  /** Größter Fehler beim Vereinfachen in mm */ mm: Partial<Record<SourceName, number>>;
};
export const DENSITY: Record<Detail, Density> = {
  normal: {
    triangles: limitFor("spielfigur", "normal"),
    hair: { rings: 0.85, sides: [6, 5, 3] }, skirt: { columns: 6, rows: 9, inside: 3, under: 0.04, bars: 5, loop: 2 }, train: { bins: 110 },
    mm: { bluse: 0.36, korsett: 0.3, muetze: 0.42, haut: 0.16, glas: 0.18, trank: 0.2, stiefel: 0.42, schleppe: 0.42 },
  },
  fein: {
    triangles: limitFor("spielfigur", "fein"),
    hair: { rings: 1, sides: [8, 8, 8] }, skirt: { columns: 8, rows: 12, inside: 5, under: 1, bars: 7, loop: 4 }, train: { bins: 150 },
    mm: { bluse: 0.22, korsett: 0.16, muetze: 0.25, haut: 0.07, glas: 0.1, trank: 0.1, stiefel: 0.25, schleppe: 0.3 },
  },
};
