// Vom Dreiecksnetz zum Pfad: Schatten als Bild, Ritzen und winzige Löcher zu, Rand abfahren, weiche Kurven. Figurenhöhe 1, Füße 0.
import type { Flat } from "./figure.ts";
import { blank, close, drop, fillTriangle, type Mask, type P } from "./mask.ts";
import { LONGEST } from "./shapes.ts";
import { curves, pathOf, trace } from "./trace.ts";

/** Bildpunkte je Figurenhöhe. Die Zahl ist auch die Feinheit: ein Punkt ist bei 1,70 m gut 1 mm. */
const FINE = 1400, EDGE = 8;
/** Ritzen bis zu dieser Breite schließen sich, Löcher und lose Flecken unter dieser Fläche fallen weg. */
const SLIT = 0.004, SPECK = 0.0001;
/** Dasselbe für knappe Umrisse, also mit einer kleineren Länge als erlaubt: Strähnen und Fingerspalten kosten sonst die meisten Zeichen. */
const SHORT = { slit: 0.016, speck: 0.0004 };
/** So viele Bildpunkte darf eine Kurve danebenliegen: 2 Tausendstel der Höhe, an der Wand knapp 3 mm und damit weniger als der weiche Rand. */
const ROUGH = 2.8;

function shadow({ points, index, height }: Flat): { mask: Mask; left: number } {
  const k = FINE / height, xs = index.map((i) => points[i][0]), left = xs.reduce((a, x) => Math.min(a, x), Infinity) * k - EDGE, right = xs.reduce((a, x) => Math.max(a, x), -Infinity) * k + EDGE;
  const mask = blank(Math.ceil(right - left), FINE + EDGE * 2), at = (i: number): P => [points[i][0] * k - left, FINE + EDGE - points[i][1] * k];
  for (let i = 0; i < index.length; i += 3) fillTriangle(mask, [at(index[i]), at(index[i + 1]), at(index[i + 2])]);
  return { mask, left };
}

/** Mitten der Kanten statt Ecken: Aus der Treppe der Bildpunkte wird fast schon die Linie. */
const midway = (ring: readonly P[]): P[] => ring.map((a, i) => { const b = ring[(i + 1) % ring.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; });

/** Umriss als Pfad. Ist er länger als `longest` Zeichen, legt er gröbere Kurven, bis er passt. */
export function outline(flat: Flat, longest = LONGEST): string {
  const { slit, speck } = longest < LONGEST ? SHORT : { slit: SLIT, speck: SPECK };
  const { mask, left } = shadow(flat), dots = (FINE / flat.height) ** 2, clean = drop(drop(close(mask, Math.round(((slit / 2) * FINE) / flat.height)), 0, speck * dots), 1, speck * dots);
  // Boden und Scheitel nach dem Aufräumen: Ein einzelnes Haar kann oben weggefallen sein
  const top = Math.floor(clean.data.indexOf(1) / clean.width), size = Math.floor(clean.data.lastIndexOf(1) / clean.width) + 1 - top;
  const rings = trace(clean).map(midway), place = ([x, y]: P): P => [(x + left) / size, 1 - (y - top) / size];
  for (let tolerance = ROUGH; tolerance < ROUGH * 5; tolerance *= 1.25) {
    const d = pathOf(rings.map((r) => curves(r, tolerance)), place);
    if (d.length <= longest) return d;
  }
  throw new Error(`Der Umriss passt auch grob nicht in ${longest} Zeichen. Zu viele Löcher oder Fransen: andere Drehung oder Haltung wählen.`);
}
