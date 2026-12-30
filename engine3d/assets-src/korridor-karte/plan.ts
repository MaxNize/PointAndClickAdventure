// Zeichnung des Hausplans: drei Stockwerke übereinander, wie jemand sie aus dem Kopf zeichnet. Beschriftet und angekreuzt sind nur die drei Stationen,
// die Vita beim Ansehen nennt. Kein Strich verbindet sie, und niemand steht dabei. Maße in Metern auf dem Blatt, Ursprung unten in der Mitte.
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Stationen von oben nach unten: Name aus dem Spiel, Ort der Schrift und des Kreuzes */
export const STATIONS = [
  { name: "Wohnflur", at: [-0.107, 0.345], cross: [0.052, 0.303] },
  { name: "Keller", at: [-0.107, 0.114], cross: [-0.03, 0.07] },
  { name: "Ausgang", at: [0.044, 0.014], cross: [0.101, 0.052] },
] as const satisfies readonly { name: string; at: V2; cross: V2 }[];

type Line = readonly V2[];
const box = (a: number, b: number, lo: number, hi: number): Line[] => [[[a, lo], [b, lo]], [[b, lo], [b, hi]], [[b, hi], [a, hi]], [[a, hi], [a, lo]]];
/** Treppe von oben gesehen: Stufen quer zum Lauf */
const stairs = (x: number, y: number, w: number, h: number, n = 6): Line[] => [...box(x, x + w, y, y + h), ...Array.from({ length: n - 1 }, (_, i): Line => { const at = x + (w * (i + 1)) / n; return [[at, y], [at, y + h]]; })];
/** Tür: Lücke mit aufgeschlagenem Blatt */
const door = (x: number, y: number, s: number): Line[] => [[[x, y], [x + 0.012 * s, y + 0.011]], [[x + 0.012 * s, y + 0.011], [x + 0.0155 * s, y + 0.006], [x + 0.0165 * s, y]]];

/** Mauern, dick gezeichnet */
export const WALLS: Line[] = [
  // Oben der Flur mit den Zimmern dahinter
  ...box(-0.108, 0.108, 0.278, 0.334), [[-0.072, 0.278], [-0.072, 0.246]], [[-0.036, 0.278], [-0.036, 0.246]], [[0, 0.278], [0, 0.246]], [[-0.108, 0.278], [-0.108, 0.246], [0.036, 0.246], [0.036, 0.278]],
  // In der Mitte die Halle
  ...box(-0.092, 0.092, 0.142, 0.226), [[-0.092, 0.17], [-0.052, 0.17], [-0.052, 0.142]], [[0.092, 0.17], [0.056, 0.17], [0.056, 0.142]],
  // Unten der Keller, rechts läuft die Rampe hinaus
  ...box(-0.108, 0.024, 0.034, 0.104), [[-0.062, 0.104], [-0.062, 0.062]], [[-0.016, 0.034], [-0.016, 0.076]], [[0.024, 0.074], [0.112, 0.074]], [[0.024, 0.038], [0.112, 0.038]],
];
/** Fenster, Türen, Treppen, Säulen, Pfeile: dünn */
export const DETAILS: Line[] = [
  ...[-0.082, -0.036, 0.01].flatMap((x): Line[] => [[[x, 0.3375], [x + 0.026, 0.3375]], [[x, 0.331], [x + 0.026, 0.331]]]),
  ...[-0.098, -0.062, -0.026, 0.01].flatMap((x) => door(x, 0.278, 1)), ...stairs(0.064, 0.284, 0.036, 0.02), ...stairs(0.044, 0.196, 0.036, 0.02), ...stairs(-0.084, 0.196, 0.034, 0.02), ...stairs(-0.1, 0.04, 0.03, 0.017, 5),
  ...door(-0.012, 0.142, 1), ...door(0.012, 0.142, -1), ...door(-0.058, 0.062, -1),
  ...[[-0.026, 0.184], [0.026, 0.184], [-0.026, 0.158], [0.026, 0.158]].map(([x, y]): Line => Array.from({ length: 9 }, (_, i): V2 => [x! + Math.cos((i * Math.PI) / 4) * 0.0035, y! + Math.sin((i * Math.PI) / 4) * 0.0035])),
  // Rampe: Bretter quer
  ...Array.from({ length: 7 }, (_, i): Line => [[0.034 + i * 0.0115, 0.041], [0.034 + i * 0.0115, 0.071]]),
];

/** Mit freier Hand nachgezogen: Linien zittern und laufen an den Ecken etwas über */
export function freehand(kit: Kit, lines: readonly Line[], shake: number, seed: number): V2[][] {
  return lines.map((line, k) => line.flatMap((p, i): V2[] => {
    const q = line[i + 1], move = ([x, y]: V2): V2 => [x + (kit.noise(x * 60, y * 60, seed + k) - 0.5) * shake, y + (kit.noise(y * 60, x * 60, seed + k + 40) - 0.5) * shake];
    if (!q) return [move(p)];
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.012));
    return Array.from({ length: n }, (_, j): V2 => move([p[0] + ((q[0] - p[0]) * j) / n, p[1] + ((q[1] - p[1]) * j) / n]));
  }));
}
/** Kreuz aus zwei schnellen Strichen */
export const cross = ([x, y]: V2, r = 0.0115): V2[][] => [[[x - r, y - r * 0.85], [x + r * 0.1, y + r * 0.05], [x + r * 1.1, y + r]], [[x - r * 0.9, y + r * 1.05], [x, y - r * 0.05], [x + r, y - r]]];
