// Schneefall als reine Rechnung, ohne three: Lage, Größe und Deckung jeder Flocke folgen allein aus ihrem Zufall und der Zeit. Das
// Programm in snow.ts rechnet dasselbe, der Test vergleicht beide. Alles raumlokal in Metern und Sekunden.
import { METERS_PER_UNIT } from "../../world/roomShape.ts";
import type { Emitter } from "../../world/schema.ts";
import type { V3 } from "./ballistics.ts";

/** Kasten, in dem es schneit, und Wind in x und z (m/s) */
export type Field = { min: V3; max: V3; wind: readonly [number, number] };
/** Zufall einer Flocke, je 0 bis 1: Ort im Kasten und ihre eigene Zahl für Klasse, Größe, Tempo und Takt */
export type Seed = readonly [number, number, number, number];

/** Klassen: bis zu welchem Anteil sie reichen, Durchmesser von und bis (m), Fallgeschwindigkeit (m/s). Fein, mittel, weiche Büschel. */
export const CLASSES = [
  { to: 0.7, size: [0.008, 0.011], fall: 0.45 },
  { to: 0.95, size: [0.013, 0.018], fall: 0.65 },
  { to: 1, size: [0.02, 0.028], fall: 0.85 },
] as const;
/** Größe und Tempo streuen um diesen Anteil */
export const SPREAD = 0.15;
/** Böe: Periode (s) und Anteil am Wind. Unter 1 kehrt der Wind nie um. */
export const GUST = { sec: 17, share: 0.4 };
/** Pendeln: kürzeste und längste Periode (s), Ausschlag je Sekunde Periode (m), höchstens also 12 cm */
export const SWAY = { from: 3, to: 6, reach: 0.02 };
/** Auf diesen Strecken (m) läuft die Deckung zum Rand des Kastens auf 0: seitlich, oben, unten. Deshalb springt beim Umbruch nichts, und am Boden braucht es keinen Aufprall. */
export const EDGE = { side: 0.3, top: 0.3, bottom: 0.12 };
/**
 * Höchste Deckung einer Flocke. Schmaler als `least` Bildpunkte der Innenauflösung wird keine, sonst flimmert sie, dafür wird sie blasser. Bei voller
 * Tiefenschärfe ist es das `blurred`-Fache: Sie rechnet mit der Fläche dahinter und risse kleine Punkte vor unscharfem Grund in Fransen.
 */
export const LOOK = { cover: 0.55, least: 2, blurred: 2.5 };
/** Vielfache der eigenen Zahl, daraus wird weiterer Zufall */
export const MIX = { size: 37.7, fall: 91.3, period: 53.9, x: 17.3, z: 71.1 };

const fract = (v: number) => v - Math.floor(v), clamp = (v: number) => Math.min(1, Math.max(0, v)), TURN = 2 * Math.PI;

/** Kasten eines Emitters `snow`. Dass `area` und `top` da sind, prüft das Schema. */
export function fieldOf({ area = [[0, 0], [0, 0]], top = 0, bottom = 0, wind = [0, 0] }: Pick<Emitter, "area" | "top" | "bottom" | "wind">): Field {
  const [[left, back], [right, front]] = area, m = METERS_PER_UNIT;
  return { min: [left * m, bottom, back * m], max: [right * m, top, front * m], wind };
}

export const flakeCount = ({ min, max }: Field, rate: number, amount: number): number =>
  Math.max(1, Math.round((max[0] - min[0]) * (max[1] - min[1]) * (max[2] - min[2]) * rate * amount));

/** Weg des Winds bis `t`, als Integral: Eine Flocke steht nach jeder Pause dort, wo sie hingehört. `calm` 0 bis 1 nimmt die Böe heraus, der gleichmäßige Wind bleibt. */
export function driftAt(wind: readonly [number, number], t: number, calm = 0): [number, number] {
  const way = t + (GUST.share * GUST.sec / TURN) * (1 - (1 - calm) * Math.cos((TURN * t) / GUST.sec));
  return [wind[0] * way, wind[1] * way];
}

/** Weg einer Flocke seit Zeit 0, ohne Umbruch am Rand des Kastens */
function wayAt(wind: Field["wind"], own: number, fall: number, t: number, calm: number): V3 {
  const [x, z] = driftAt(wind, t, calm), period = SWAY.from + (SWAY.to - SWAY.from) * fract(own * MIX.period), turn = (TURN * t) / period, reach = SWAY.reach * period * (1 - calm);
  return [x + reach * Math.sin(turn + TURN * fract(own * MIX.x)), -fall * t, z + reach * Math.sin(turn * 0.8 + TURN * fract(own * MIX.z))];
}

/** `cover`: Anteil der vollen Deckung, 0 am Rand des Kastens. `moved`: Weg seit `before`. `calm`: „Bewegung verringern“ jetzt und zur Zeit `before`, bei 1 fällt die Flocke gerade. */
export function flakeAt({ min, max, wind }: Field, seed: Seed, t: number, before = t, [calm, calmed]: readonly [number, number] = [0, 0]): { p: V3; size: number; fall: number; cover: number; moved: V3 } {
  const own = seed[3], kind = CLASSES.find((c) => own < c.to) ?? CLASSES[2], vary = (m: number) => 1 - SPREAD + 2 * SPREAD * fract(own * m);
  const size = kind.size[0] + (kind.size[1] - kind.size[0]) * fract(own * MIX.size), fall = kind.fall * vary(MIX.fall);
  const way = wayAt(wind, own, fall, t, calm), was = wayAt(wind, own, fall, before, calmed);
  const at = [0, 1, 2].map((i) => fract(seed[i]! + way[i]! / (max[i]! - min[i]!)) * (max[i]! - min[i]!)) as V3, [w, h, d] = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const side = (v: number, long: number) => clamp(Math.min(v, long - v) / EDGE.side);
  return {
    p: [min[0] + at[0], min[1] + at[1], min[2] + at[2]], size, fall,
    cover: side(at[0], w) * side(at[2], d) * clamp((h - at[1]) / EDGE.top) * clamp(at[1] / EDGE.bottom),
    moved: [way[0] - was[0], way[1] - was[1], way[2] - was[2]],
  };
}
