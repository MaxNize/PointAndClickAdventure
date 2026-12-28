// Ein Joch des Rings: Quader in Lagen, ein Bogen aus Keilsteinen, Halbsäulen und Gesims. Wo die Mauer gebrochen ist, fehlen ganze Steine.
import type { V2 } from "../kit/solid.ts";
import type { Frame, Masonry } from "./masonry.ts";

export type BaySpec = {
  low: number; high: number; /** Unterkante der Pfeiler, tiefer als der Boden der Mulde */ foot: number;
  half: number; spring: number; /** 1 rund, größer spitz */ point: number; side: number; deep: number;
  /** Wie hoch hier noch Steine liegen */ top(u: number): number;
  /** geschlossener Bogen: eine Nische statt einer Öffnung */ blind: boolean;
};
type Roll = () => number;
/** Tiefe der Keilsteine und Höhe einer Lage */
const RIM = 0.62, COURSE = 0.82;
const toneOf = (roll: Roll) => 0.75 * (roll() - 0.62);

/** Punkte des Bogens von links nach rechts */
export function arch({ half, spring, point }: Pick<BaySpec, "half" | "spring" | "point">, parts: number): V2[] {
  return Array.from({ length: parts + 1 }, (_, i) => { const t = Math.PI * (1 - i / parts), x = Math.cos(t); return [half * x, spring + half * (Math.sin(t) + (point - 1) * (1 - Math.abs(x)) * 1.15)]; });
}
/** Halbe Öffnung in dieser Höhe, 0 über dem Scheitel */
export function openAt(line: readonly V2[], half: number, y: number): number {
  if (y <= line[0]![1]) return half;
  for (let i = 1; i <= line.length / 2; i++) { const [x0, y0] = line[i - 1]!, [x1, y1] = line[i]!; if (y <= y1) return -(x0 + ((x1 - x0) * (y - y0)) / (y1 - y0 || 1)); }
  return 0;
}

function voussoirs(m: Masonry, f: Frame, b: BaySpec, line: readonly V2[], roll: Roll): void {
  const eye: V2 = [0, b.spring - 0.2 * b.half];
  const push = ([x, y]: V2, by: number): V2 => { const d = Math.hypot(x - eye[0], y - eye[1]); return [x + ((x - eye[0]) / d) * by, y + ((y - eye[1]) / d) * by]; };
  for (let i = 1; i < line.length; i++) {
    const p = line[i - 1]!, q = line[i]!, mid = (line.length - 1) / 2, key = Math.abs(i - 0.5 - mid) < 0.6, out = RIM * (key ? 1.35 : 0.92 + 0.16 * roll());
    if (Math.min(b.top(p[0]), b.top(q[0])) < (p[1] + q[1]) / 2 + 0.3) continue;
    m.prism(f, [p, push(p, out), push(q, out), q], { from: -b.deep, to: 0.1 + (key ? 0.08 : 0.04 * roll()), edge: 0.045, tone: toneOf(roll) + 0.12 });
  }
}
/** Eine Lage auf einer Seite, von außen bis an die Öffnung. Ungerade Lagen beginnen mit einem halben Stein. */
function lay(m: Masonry, f: Frame, b: BaySpec, roll: Roll, { s, inner, v0, v1, odd }: { s: number; inner: number; v0: number; v1: number; odd: boolean }): void {
  for (let u = b.side, k = 0; u > inner + 0.02; k++) {
    const wide = Math.min(u - inner, (k === 0 && odd ? 0.55 : 0.95) + 0.35 * roll()), rest = u - inner - wide < 0.35 ? u - inner : wide, [a, c] = s < 0 ? [-u, -u + rest] : [u - rest, u];
    u -= rest;
    if (b.top((a + c) / 2) < (v0 + v1) / 2 + 0.25 * roll()) continue;
    m.block(f, [a + 0.006, c - 0.006], [v0, v1], { from: -b.deep, to: -0.035 * roll(), tone: toneOf(roll), dirt: 0.25 * roll() });
  }
}
/** Schließt, was zwischen den Lagen offen bliebe: Ohne beides blitzt der Himmel hell durch die Mauer. */
function close(m: Masonry, f: Frame, b: BaySpec, { inner, gap, v0, v1 }: { inner: number; gap: number; v0: number; v1: number }): void {
  const o = f(0, 0, 0), n = f(0, 0, 1), away: [number, number, number] = [n[0] - o[0], 0, n[2] - o[2]], low = v0 < b.spring && inner > gap;
  for (const s of [-1, 1]) {
    // Dunkler Grund in der Lagerfuge
    const [u0, u1] = [s * (inner + 0.08), s * b.side];
    if (b.top((u0 + u1) / 2) > v1 + 0.5) m.quad([f(u0, v1 - 0.02, -0.3), f(u1, v1 - 0.02, -0.3), f(u1, v1 + 0.032, -0.3), f(u0, v1 + 0.032, -0.3)], away, { tone: -1, dirt: 0.8 });
    // Dasselbe in der Laibung, dort blickt man quer durch die Mauer.
    const side = f(-s, 0, 0), at = s * (inner + 0.06), end = -b.deep + 0.02;
    if (b.top(s * inner) > v1 + 0.5) m.quad([f(at, v1 - 0.02, end), f(at, v1 - 0.02, -0.04), f(at, v1 + 0.032, -0.04), f(at, v1 + 0.032, end)], [side[0] - o[0], 0, side[2] - o[2]], { tone: -1, dirt: 0.8 });
    // Kämpferstein: Die Lage weicht den Keilsteinen aus, unter dem Bogenansatz bliebe sonst ein Zacken offen.
    if (low && b.top(s * inner) >= b.spring + 0.3) m.block(f, s < 0 ? [-inner - 0.04, -b.half] : [b.half, inner + 0.04], [v0, b.spring + 0.03], { from: -b.deep, to: 0.02, tone: 0.1 });
  }
}
function courses(m: Masonry, f: Frame, b: BaySpec, line: readonly V2[], roll: Roll): void {
  const many = Math.round((b.high - 0.55 - b.foot) / COURSE), tall = (b.high - 0.55 - b.foot) / many;
  for (let row = 0; row < many; row++) {
    const v0 = b.foot + row * tall, v1 = v0 + tall - 0.012, gap = v1 < b.low ? 0 : openAt(line, b.half, Math.max(v0, b.low)), inner = gap > 0 && v1 > b.spring ? gap + 0.16 : gap;
    for (const s of [-1, 1]) lay(m, f, b, roll, { s, inner, v0, v1, odd: row % 2 === 1 });
    close(m, f, b, { inner, gap, v0, v1 });
  }
}
/** Halbsäule zwischen zwei Jochen, aus Trommeln */
function column(m: Masonry, f: Frame, b: BaySpec, roll: Roll): void {
  const end = Math.min(b.high - 0.6, b.top(b.side)), start = Math.max(b.foot, b.low - (b.low > 0 ? 0 : 4)), many = Math.max(1, Math.round((end - start) / 1.25)), R = 0.4;
  if (end - start < 0.8) return;
  for (let k = 0; k < many; k++) {
    const v0 = start + ((end - start) * k) / many, v1 = start + ((end - start) * (k + 1)) / many - 0.015, tone = toneOf(roll) + 0.1, at = (i: number, v: number) => { const a = (i / 7) * Math.PI; return f(b.side + Math.cos(a) * R, v, Math.sin(a) * R * 1.05); };
    for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * Math.PI, o = f(0, 0, 0), n = f(Math.cos(a), 0, Math.sin(a)); m.quad([at(i, v0), at(i + 1, v0), at(i + 1, v1), at(i, v1)], [n[0] - o[0], 0, n[2] - o[2]], { tone }); }
  }
  if (b.top(b.side) > b.high - 0.1) for (const [v0, v1, r] of [[b.high - 0.95, b.high - 0.72, 0.5], [b.high - 0.72, b.high - 0.5, 0.6]] as const) m.block(f, [b.side - r, b.side + r], [v0, v1], { from: 0, to: r + 0.06, tone: 0.1 });
}
/** Gesims mit Zahnschnitt, nur wo das Geschoss ganz ist */
function cornice(m: Masonry, f: Frame, b: BaySpec, roll: Roll): void {
  const many = Math.round((2 * b.side) / 1.2), wide = (2 * b.side) / many;
  for (let i = 0; i < many; i++) {
    const u = -b.side + i * wide;
    if (roll() < 0.06) continue;
    m.block(f, [u + 0.005, u + wide - 0.005], [b.high - 0.26, b.high], { from: -b.deep, to: 0.52, edge: 0.05, tone: toneOf(roll) + 0.25 });
    m.block(f, [u + 0.005, u + wide - 0.005], [b.high - 0.55, b.high - 0.26], { from: -b.deep, to: 0.24, tone: toneOf(roll) + 0.1 });
    for (const t of [0.25, 0.75]) m.block(f, [u + wide * t - 0.13, u + wide * t + 0.13], [b.high - 0.42, b.high - 0.26], { from: 0.2, to: 0.42, edge: 0.02, tone: 0.1 });
  }
}
export function bay(m: Masonry, f: Frame, b: BaySpec, roll: Roll): void {
  const line = arch(b, 13);
  courses(m, f, b, line, roll);
  voussoirs(m, f, b, line, roll);
  column(m, f, b, roll);
  if (b.top(0) >= b.high && b.top(-b.side) >= b.high && b.top(b.side) >= b.high) cornice(m, f, b, roll);
  if (!b.blind) return;
  for (let v = b.low; v < b.high - 0.5; v += 1.2) for (const [u0, u1] of [[-b.half - 0.2, 0], [0, b.half + 0.2]] as const) m.quad([f(u0, v, -b.deep + 0.1), f(u1, v, -b.deep + 0.1), f(u1, v + 1.2, -b.deep + 0.1), f(u0, v + 1.2, -b.deep + 0.1)], [f(0, 0, 1)[0] - f(0, 0, 0)[0], 0, f(0, 0, 1)[2] - f(0, 0, 0)[2]], { tone: -0.7, dirt: 0.4 });
}
