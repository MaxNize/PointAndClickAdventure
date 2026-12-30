// Querwand am linken Ende des Bogengangs mit einem niedrigen Bogen. Maße in Metern, Ursprung wie in base.json: quer läuft z, nach vorn x.
import type { V2 } from "../kit/solid.ts";
import { arch, openAt } from "../platz-ring/bay.ts";
import type { Frame, Masonry } from "../platz-ring/masonry.ts";
import { ashlar, course } from "../wachgang-huelle/arcade.ts";
import { PIER, WALL } from "../wachgang-huelle/plan.ts";

/** Vorderseite der Wand (x), Dicke, von Pfeiler 1 bis zur Stirnseite (z) */
export const GATE = { face: 0.5, deep: 0.28, from: PIER.front + 0.02, to: 5.25, /** Mitte der Öffnung */ mid: 4.3, half: 0.58, spring: 1.86, point: 1.06 } as const;
/** Schwelle: Höhe am Rand, Tiefe der Mulde in der Mitte, Vorderkante (x) */
export const STEP = { high: 0.075, worn: 0.045, front: 0.69, back: 0.16 } as const;
const COURSE = 0.386, FOOT = 0.32;

/** Strecken einer Lage links und rechts der Öffnung, die Keilsteine verdecken den Rand */
function spans(low: number, high: number): V2[] {
  const line = arch(GATE, 13), half = low >= FOOT ? openAt(line, GATE.half, low) : GATE.half, r = half && high > GATE.spring ? half + 0.05 : half;
  return r ? [[GATE.from, GATE.mid - r], [GATE.mid + r, GATE.to]] : [[GATE.from, GATE.to]];
}
type Roll = () => number;
export function gate(m: Masonry, roll: Roll): void {
  const f: Frame = (u, v, w) => [GATE.face + w, v, u], { deep, mid, half, spring } = GATE;
  const rows: V2[] = [[0, FOOT]];
  for (let v = FOOT; v < WALL.top - 0.3; v += COURSE) rows.push([v, v + COURSE]);
  // Die Stirnseite vorn ist tief gemauert, sonst sähe man an ihr vorbei hinter die Wand.
  rows.forEach((v, k) => { for (const span of spans(...v)) course(m, f, span, v, roll, { from: span[0] > mid ? -1.4 : -deep, to: k ? 0 : 0.05, tone: -0.12 - 0.03 * k, dirt: 0.05 }); });
  course(m, f, [GATE.from, GATE.to + 0.05], [rows.at(-1)![1], WALL.top], roll, { from: -deep, to: 0.14, edge: 0.04 }, 1.1);
  for (const span of [[mid - half - 0.34, mid - half + 0.04], [mid + half - 0.04, GATE.to + 0.04]] as V2[]) ashlar(m, f, span, [spring - 0.1, spring + 0.05], { from: -deep, to: 0.08, tone: 0.05, edge: 0.03 });
  const line = arch(GATE, 11), out = ([u, v]: V2, by: number): V2 => { const l = Math.hypot(u, v - spring) || 1; return [u + (u / l) * by, v + ((v - spring) / l) * by]; }, on: Frame = (u, v, w) => f(mid + u, v, w);
  line.slice(1).forEach((q, i) => { const p = line[i]!, key = i === 5, by = key ? 0.4 : 0.29 + 0.05 * roll(); m.prism(on, [p, out(p, by), out(q, by), q], { from: -deep, to: key ? 0.1 : 0.045 + 0.02 * roll(), edge: 0.026, tone: -0.3 + 0.35 * (roll() - 0.5), dirt: 0.08 }); });
}
/** Oberseite der Schwelle: in der Mitte ausgetreten, vorn abgerundet */
export function tread(x: number, z: number): number {
  const across = (z - GATE.mid) / 0.3, edge = Math.max(0, (x - (STEP.front - 0.09)) / 0.09);
  return STEP.high - STEP.worn * Math.exp(-(across ** 2)) * (0.75 + 0.25 * Math.min(1, Math.max(0, (x - 0.3) / 0.3))) - 0.03 * edge ** 2;
}
