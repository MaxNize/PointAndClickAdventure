// Die Bogenwand: Pfeiler und Mauer aus Quadern in Lagen, Bögen aus Keilsteinen, Kämpfer und Gesims. Jeder Stein hat eine feine Vorderseite,
// damit Schmutz und Licht darauf verlaufen.
import type { V2 } from "../kit/solid.ts";
import { arch } from "../platz-ring/bay.ts";
import type { Frame, Look, Masonry } from "../platz-ring/masonry.ts";
import { ARCH, GAPS, NICHE, PIER, PIERS, STUMPS, WALL } from "./plan.ts";

type Roll = () => number;
type Size = Look & { from: number; to: number; edge?: number };
/** Maschen der Vorderseite (m) und Höhe einer Lage */
const CELL = 0.11, COURSE = 0.386;
const toneOf = (roll: Roll) => -0.5 + 0.45 * (roll() - 0.5);

/** Quader mit gefaster Kante und fein geteilter Vorderseite */
export function ashlar(m: Masonry, f: Frame, [u0, u1]: V2, [v0, v1]: V2, { edge = 0.022, ...size }: Size): void {
  if (u1 - u0 < 0.05 || v1 - v0 < 0.05) return;
  m.block(f, [u0, u1], [v0, v1], { ...size, edge, open: true, rub: 0.3 });
  const [a, b, c, d] = [u0 + edge, u1 - edge, v0 + edge, v1 - edge], nu = Math.max(1, Math.round((b - a) / CELL)), nv = Math.max(1, Math.round((d - c) / CELL)), o = f(0, 0, 0), n = f(0, 0, 1);
  const at = (i: number, j: number) => f(a + ((b - a) * i) / nu, c + ((d - c) * j) / nv, size.to);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) m.quad([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], [n[0] - o[0], n[1] - o[1], n[2] - o[2]], size);
}
/** Eine Lage von `u0` bis `u1`, die Stoßfugen springen von Lage zu Lage. */
export function course(m: Masonry, f: Frame, [u0, u1]: V2, v: V2, roll: Roll, size: Size, wide = 0.7): void {
  for (let u = u0, first = true; u < u1 - 0.02; first = false) {
    const w = (first ? 0.45 + 0.55 * roll() : 0.85 + 0.35 * roll()) * wide, end = u1 - u - w < 0.3 ? u1 : u + w;
    ashlar(m, f, [u + 0.004, end - 0.004], [v[0], v[1] - 0.008], { ...size, to: size.to - 0.022 * roll(), tone: toneOf(roll) + (size.tone ?? 0), dirt: 0.12 * roll() + (size.dirt ?? 0) });
    u = end;
  }
}
/** Strecken einer Lage zwischen den Bögen. Die Keilsteine stehen vor und verdecken den Rand. */
function spans(low: number): V2[] {
  const h = low - ARCH.spring, r = ARCH.half + 0.1, away = h < r ? Math.sqrt(r * r - h * h) : 0;
  if (!away) return [[WALL.left, WALL.right]];
  return [WALL.left, ...GAPS.map((x) => x + away)].map((from, i): V2 => [from, i < GAPS.length ? GAPS[i]! - away : WALL.right]);
}
/** Eine Lage im Pfeiler ab der Höhe `low`: neben der Nische zwei schmale Steine, sonst zwei mit springender Fuge */
function stones(low: number, k: number, niche: boolean, roll: Roll): { parts: V2[]; low: number } {
  const { half } = PIER, split = (k % 2 ? -0.18 : 0.2) + 0.1 * (roll() - 0.5);
  if (niche && low <= NICHE.high - 0.2) return { parts: [[-half, -NICHE.half], [NICHE.half, half]], low };
  return { parts: [[-half, split], [split, half]], low: niche ? Math.max(low, NICHE.high) : low };
}
function pier(m: Masonry, f: Frame, x: number, niche: boolean, roll: Roll): void {
  const { half, deep } = PIER, rows = 6, base = 0.32, tall = (ARCH.spring - base) / rows, wide = half + 0.05, inner = niche ? NICHE.half : 0;
  // Der Sockel springt vor, vor der Nische ist er offen.
  for (const [a, b] of [[-wide, -inner], [inner, wide]] as const) ashlar(m, f, [x + a + 0.003, x + b - 0.003], [0, base - 0.008], { from: -deep, to: 0.06, tone: toneOf(roll) - 0.15, dirt: 0.1, edge: 0.035 });
  if (niche) ashlar(m, f, [x - inner, x + inner], [0, NICHE.high], { from: -deep, to: -NICHE.deep, tone: -0.9, dirt: 0.1 });
  for (let k = 0; k < rows; k++) {
    const { parts, low } = stones(base + k * tall, k, niche, roll);
    for (const [a, b] of parts) ashlar(m, f, [x + a + 0.003, x + b - 0.003], [low, base + (k + 1) * tall - 0.008], { from: -deep, to: -0.018 * roll(), tone: toneOf(roll), dirt: 0.12 * roll() });
  }
  ashlar(m, f, [x - half - 0.08, x + half + 0.08], [ARCH.spring - 0.1, ARCH.spring + 0.07], { from: -deep, to: 0.09, tone: 0.05, edge: 0.03 });
}
function ring(m: Masonry, f: Frame, x: number, roll: Roll): void {
  const line = arch(ARCH, 13), out = ([u, v]: V2, by: number): V2 => { const l = Math.hypot(u, v - ARCH.spring) || 1; return [u + (u / l) * by, v + ((v - ARCH.spring) / l) * by]; }, on: Frame = (u, v, w) => f(x + u, v, w);
  line.slice(1).forEach((q, i) => { const p = line[i]!, key = i === 6, by = key ? 0.52 : 0.4 + 0.05 * roll(); m.prism(on, [p, out(p, by), out(q, by), q], { from: -PIER.deep, to: key ? 0.11 : 0.05 + 0.02 * roll(), edge: 0.03, tone: toneOf(roll) + 0.12, dirt: 0.08 }); });
}
export function arcade(m: Masonry, roll: Roll): void {
  const f: Frame = (u, v, w) => [u, v, PIER.front + w], size = { from: -PIER.deep, to: 0 }, ends: V2[] = [[WALL.left, PIERS[0] - PIER.half], [PIERS[4] + PIER.half, WALL.right]];
  PIERS.forEach((x, i) => pier(m, f, x, (NICHE.piers as readonly number[]).includes(i), roll));
  GAPS.forEach((x) => ring(m, f, x, roll));
  for (let v = 0; v < ARCH.spring - 0.01; v += ARCH.spring / 7) for (const end of ends) course(m, f, end, [v, v + ARCH.spring / 7], roll, { ...size, tone: -0.2 });
  for (let k = 0; k < 7; k++) { const v = ARCH.spring + k * COURSE; for (const span of spans(v)) course(m, f, span, [v, v + COURSE], roll, { ...size, tone: -0.05 * k }); }
  course(m, f, [WALL.left, WALL.right], [ARCH.spring + 7 * COURSE, WALL.top], roll, { from: -PIER.deep, to: 0.16, edge: 0.04 }, 1.1);
  for (const x of STUMPS) for (let k = 0; k < 6; k++) ashlar(m, f, [x - 0.5, x + 0.5], [k * 0.43, k * 0.43 + 0.422], { from: 0, to: 0.36 - 0.02 * roll(), tone: toneOf(roll) - 0.1, dirt: 0.1 });
}
