// Honors Weste: sein bestes Stück, aus dünn getragenem Schultuch. Zwei Vorderteile und ein Rücken mit echten Armlöchern, V-Ausschnitt, übertretende
// Knopfleiste, Abnäher und Leistentaschen. Hinten zieht eine Spange sie in die Taille.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, ridge, smooth, wrap, type RGB, type Surface } from "../kit/figur/shape.ts";
import { bell, mm, onBody, panel, ring, TAU, turnOfX, weld } from "./body.ts";

const HALF = Math.PI / 2;
/** Armloch: oben, unten, wie weit es nach vorn und hinten reicht */
export const HOLE = { top: 1.1885, low: 1.1135, front: 0.57, rear: 0.5 } as const;
const HEM = 0.9135, TOP = 1.2175, STRAP = 1.034;
/** Höhen der Reihen: am Armloch dicht, wo sein Rand quer läuft */
const ROWS = [
  ...Array.from({ length: 8 }, (_, i) => mix(TOP, HOLE.top, i / 8)), ...Array.from({ length: 26 }, (_, i) => (HOLE.top + HOLE.low) / 2 + ((HOLE.top - HOLE.low) / 2) * Math.cos((i / 26) * Math.PI)), ...Array.from({ length: 65 }, (_, i) => mix(HOLE.low, HEM, i / 64)),
];
const between = (list: readonly number[], at: number): number => { const i = Math.min(list.length - 2, Math.floor(at)); return mix(list[i]!, list[i + 1]!, at - i); };
const hole = (y: number): number => { const t = Math.abs((y - (HOLE.top + HOLE.low) / 2) / ((HOLE.top - HOLE.low) / 2)); return t >= 1 ? 0 : (1 - t ** 2.2) ** (1 / 2.2); };
/** Vordere Kante: unten tritt seine linke Seite über, darüber öffnet sich der Ausschnitt */
const over = keyed([[0.9, -0.0078], [1.108, -0.0078], [1.124, -0.004], [1.138, 0.0035], [1.165, 0.0128], [1.195, 0.0225], [TOP, 0.0315]]), under = keyed([[0.9, -0.006], [1.108, -0.006], [1.124, -0.0015], [1.138, 0.0035], [1.165, 0.0128], [1.195, 0.0225], [TOP, 0.0315]]);
export const BUTTONS = [1.0885, 1.0475, 1.0065, 0.9665] as const;

/** Falten, Nähte und Zug auf dem Tuch, `turn` von −π bis π */
function relief(turn: number, y: number): number {
  const x = ring(turn, y) * Math.sin(turn), side = Math.abs(Math.sin(turn)), rear = Math.max(0, -Math.cos(turn)), face = Math.max(0, Math.cos(turn)), wild = noise3(Math.sin(turn) * 3.2, y * 34, Math.cos(turn) * 3.2 + 7);
  // Von jedem Knopf laufen feine Zugfalten zur Seite
  const pulls = BUTTONS.reduce((sum, b, i) => { const d = y - b, out = Math.abs(x), lean = (i % 2 ? 0.16 : -0.1) * out; return sum + (0.0031 - 0.0004 * i) * bell(out, 0.022, 0.019) * (ridge(d - lean, 0.0052) + 0.7 * ridge(d + 0.0105 + lean * 0.6, 0.005)); }, 0) * face;
  const dart = -0.0011 * bell(Math.abs(turn) - (0.63 + 0.7 * (y - 1.03)), 0, 0.035) * smooth(1.108, 1.085, y), arm = 0.0034 * bell(Math.abs(turn), 0.92, 0.36) * ridge(y - 1.1015 + 0.03 * (Math.abs(turn) - 0.95), 0.0078) + 0.0027 * bell(Math.abs(turn), 1.02, 0.32) * ridge(y - 1.083 + 0.042 * (Math.abs(turn) - 0.95), 0.0078);
  // Über dem Gürtel bauscht sich das Tuch und legt sich in kleine Falten
  const tuck = 0.0036 * bell(y, 0.9585, 0.013) * (0.6 + fold(turn * 6.5 + 1.3 * Math.sin(turn * 2 + 1) + wild)) * (0.35 + 0.65 * side) + 0.0012 * smooth(0.931, 0.92, y) * fold(turn * 8 + wild);
  const waist = 0.0042 * rear ** 2 * bell(y, STRAP, 0.034) * fold(turn * 11 + (y - STRAP) * 14 * Math.sign(turn) + wild * 0.6) - 0.0016 * rear ** 3 * bell(y, STRAP, 0.012);
  const blade = 0.0032 * rear * bell(Math.abs(turn), 2.62, 0.3) * bell(y, 1.135, 0.034) + 0.003 * rear * ridge(y - 1.1 - 0.05 * (Math.abs(turn) - 2.1), 0.006) * bell(Math.abs(turn), 2.15, 0.3), spine = -0.001 * bell(Math.abs(wrap(turn - Math.PI)), 0, 0.02) * smooth(1.215, 1.2, y);
  return pulls + dart + arm + tuck + waist + blade + spine + 0.0007 * wild;
}
/** Oberfläche der Weste: Alles, was auf ihr sitzt, fragt hier */
export const vestAt = (turn: number, y: number, lift = 0): Vector3 => onBody(turn, y, relief(wrap(turn), y) + lift);

/** Feste Abstände an jeder Kante: Umbruch, Steppnaht, ruhige Fläche */
const EDGE = [0, 1.3, 3, 4, 5, 7.2].map(mm), LAST = EDGE.length - 1;
/** Weg der Spalte `i` von `n` quer über eine Bahn der Breite `width` */
function across(i: number, n: number, width: number): number {
  const tight = Math.min(1, width / 0.019);
  if (i <= LAST) return between(EDGE, i) * tight;
  if (i >= n - LAST) return width - between(EDGE, n - i) * tight;
  return mix(EDGE[LAST]! * tight, width - EDGE[LAST]! * tight, (i - LAST) / (n - 2 * LAST));
}
const stitch = (d: number): number => -0.0009 * bell(d, 0.004, 0.0008) + 0.0005 * bell(d, 0.0019, 0.0014), seam = (d: number): number => -0.001 * bell(d, 0, 0.0011);
type Span = readonly [from: number, to: number, y: number];
/** Bahn zwischen zwei Winkeln. `ends`: Kante oder Naht am linken und rechten Rand, 1 ist Kante */
function strip(n: number, span: (y: number) => Span, ends: (y: number) => readonly [number, number], lift: (turn: number, y: number) => number): Surface {
  return (u, v) => {
    const [from, to, y] = span(between(ROWS, v * (ROWS.length - 1))), width = (to - from) * ring((from + to) / 2, y), d = across(u * n, n, width), turn = from + (d / Math.max(1e-6, width)) * (to - from), [a, b] = ends(y);
    const edge = mix(seam(d), stitch(d), a) + mix(seam(width - d), stitch(width - d), b);
    return vestAt(turn, y, edge * Math.min(1, width / 0.019) + lift(turn, y)).setY(vestAt(turn, y, 0).y - smooth(0.931, HEM, y) * point(Math.abs(turn)) + 0.003 * smooth(1.2, TOP, y) * Math.max(0, -Math.cos(turn)));
  };
}
/** Vorn läuft jede Seite unten in eine kurze Spitze aus */
const point = (turn: number): number => 0.0115 * Math.max(0, 1 - Math.abs(turn - 0.2) / (turn > 0.2 ? 0.85 : 0.34));
const FRONT = 46, REAR = 78;
export function buildVest(paint: { cloth: RGB; lining: RGB }): Net[] {
  const cloth = new Net("weste", paint.cloth), lining = new Net("futter", paint.lining), rows = ROWS.length - 1, open = (y: number) => (hole(y) > 0 ? 1 : 0);
  const left = strip(FRONT, (y) => [turnOfX(over(y), y), HALF - HOLE.front * hole(y), y], (y) => [1, open(y)], (turn, y) => 0.0017 * smooth(0.36, 0.2, turn) * smooth(1.135, 1.118, y));
  const right = strip(FRONT, (y) => [-(HALF - HOLE.front * hole(y)), -turnOfX(under(y), y), y], (y) => [open(y), 1], () => 0);
  const rear = strip(REAR, (y) => [HALF + HOLE.rear * hole(y), TAU - HALF - HOLE.rear * hole(y), y], (y) => [open(y), open(y)], () => 0);
  panel(cloth, [FRONT, rows], left, { thick: 0.0024, open: "ous", inside: lining, anchor: FRONT });
  panel(cloth, [FRONT, rows], right, { thick: 0.0024, open: "ous", inside: lining, anchor: 0 });
  panel(cloth, [REAR, rows], rear, { thick: 0.0024, open: "ous", inside: lining, anchor: REAR / 2 });
  weld(cloth);
  return [cloth, lining];
}
