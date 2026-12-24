// Was aus den 31 Teilen der Vorlage wird: 17 Netze, je eins für Oberfläche und Verhalten im Dunkeln. Fehler in Millimetern.
import type { MaterialName } from "../../src/materials/names.ts";
import type { SourceName } from "./source.ts";

/**
 * Größter Fehler in mm. Dazu, was eine um ein Bogenmaß verdrehte Normale und eine um 1 falsche Farbe in m kosten. Metall spiegelt,
 * dort zählt die Normale am meisten. In Iris und Rock zählt die Farbe: Iris und Faltenschatten bestehen nur aus Punktfarben.
 */
export type Limit = { mm: number; normal?: number; color?: number };

export type Net = {
  name: string; material: MaterialName;
  /** Dunkle Fassung (`extras.dark`): Name eines Materials, "" = unsichtbar. Bei `figur-*` stellt sie nur den Ton des Reglers ein. */ dark: string;
  /** Teil → größter Fehler */ parts: Partial<Record<SourceName, Limit>>;
  /** Eigenleuchten in Farbe */ glow?: number;
  castShadow?: false;
  /** Liegt unter `part:nur-dunkel`, in Farbe ausgeblendet */ darkOnly?: true;
  /** Eigene Grenzen für kleine Stücke bis `SMALL` Dreiecke: Nieten, Zähne der Brille, Ösen */ small?: Limit;
};

export const NETS: readonly Net[] = [
  { name: "gesicht", material: "figur-gesicht", dark: "figur", parts: { gesicht: { mm: 0.17 } } },
  { name: "zuege", material: "figur-gesicht", dark: "", castShadow: false, parts: { auge: { mm: 0.12, color: 0.1 }, strich: { mm: 0.1 }, lidfalte: { mm: 0.06 }, braue: { mm: 0.1 }, mund: { mm: 0.1 } } },
  { name: "glanz", material: "figur-glanz", dark: "", glow: 0.9, castShadow: false, parts: { glanz: { mm: 0.12 }, blase: { mm: 0.6 } } },
  { name: "linse", material: "figur-glanz", dark: "leuchten-gold", glow: 0.12, parts: { linse: { mm: 0.2 } } },
  { name: "stein", material: "figur-glanz", dark: "figur-hell", parts: { stein: { mm: 0.05 } } },
  // Augen und Wangen glimmen nur in der dunklen Fassung. In Farbe sind sie in der Vorlage abgeschaltet.
  { name: "lichter", material: "leuchten-gold", dark: "leuchten-gold", castShadow: false, darkOnly: true, parts: { augenlicht: { mm: 0.1 }, wangenlicht: { mm: 0.1 } } },
  { name: "haut", material: "figur-haut", dark: "figur", parts: { haut: { mm: 0.17, normal: 0.004 } } },
  { name: "haar", material: "figur-haar", dark: "figur", parts: { haar: { mm: 0.7 } } },
  { name: "stoff-dunkel", material: "figur-stoff", dark: "figur", parts: { muetze: { mm: 0.6, normal: 0.03 }, rock: { mm: 0.7, normal: 0.02 }, strumpf: { mm: 0.35 } } },
  { name: "stoff-hell", material: "figur-stoff", dark: "figur-hell", parts: { bluse: { mm: 0.7, normal: 0.03, color: 0.03 }, "rock-hell": { mm: 0.65, normal: 0.02 }, schnur: { mm: 0.5, normal: 0.02 }, kork: { mm: 0.4 } } },
  { name: "leder-dunkel", material: "figur-leder", dark: "figur", parts: { "leder-dunkel": { mm: 0.6, normal: 0.03 }, korsett: { mm: 0.4, normal: 0.04 }, stiefel: { mm: 0.7, normal: 0.01 } } },
  { name: "leder-hell", material: "figur-leder", dark: "figur-hell", parts: { leder: { mm: 0.6 }, "korsett-hell": { mm: 0.3 } } },
  { name: "metall", material: "messing", dark: "figur-hell", parts: { messing: { mm: 0.5, normal: 0.6 } }, small: { mm: 1.1, normal: 0.15 } },
  { name: "schleppe", material: "figur-schleier", dark: "figur-hell", parts: { schleppe: { mm: 0.4, normal: 0.02 } } },
  { name: "glas", material: "glas", dark: "glas", castShadow: false, parts: { glas: { mm: 0.6 } } },
  { name: "trank", material: "leuchten-gruen", dark: "leuchten-gruen", castShadow: false, parts: { trank: { mm: 0.3 } } },
  { name: "trank-orange", material: "leuchten-orange", dark: "leuchten-orange", castShadow: false, parts: { "trank-orange": { mm: 0.3 } } },
];

/** Die Vorlage rechnet für diese Teile keine Verdeckung, und sie verdecken auch nichts. */
export const UNSHADED: ReadonlySet<SourceName> = new Set(["auge", "glanz", "strich", "braue", "lidfalte", "mund", "linse", "glas", "kork", "trank", "blase", "trank-orange", "augenlicht", "wangenlicht"]);

export const SMALL = 130;
export const BUDGET = 72_000;
