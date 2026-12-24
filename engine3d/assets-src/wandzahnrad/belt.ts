// Weg eines Riemens um beliebig viele Scheiben in einer Ebene: Tangenten, Bögen, Länge und der Ort zu jeder Strecke.
import type { V2 } from "../kit/index.ts";

export type Pulley = { at: V2; r: number; /** 1: der Riemen läuft im Uhrzeigersinn herum, −1: gegen ihn (Spannrolle von außen). */ side: 1 | -1 };
type Piece = { from: number; length: number; at(d: number): V2; /** Laufrichtung in Grad, fortlaufend ohne Sprung. */ turn(d: number): number; bend: number };
export type BeltPath = {
  length: number;
  /** Ort und Laufrichtung (Grad, fortlaufend) nach `s` Metern. */
  at(s: number): { at: V2; turn: number };
  /** Strecken, an denen etwas geschieht: Enden der Tangenten, Bögen in Schritten von höchstens `step` Grad. */
  stops(step: number): number[];
};

const DEG = 180 / Math.PI, mod = (v: number, n: number) => ((v % n) + n) % n;

export function beltPath(pulleys: readonly Pulley[]): BeltPath {
  // Gerade i verlässt Scheibe i und erreicht Scheibe i + 1. `n` ist ihre linke Normale, Berührpunkt = Mitte + side · r · n.
  const lines = pulleys.map((a, i) => {
    const b = pulleys[(i + 1) % pulleys.length], D: V2 = [b.at[0] - a.at[0], b.at[1] - a.at[1]], q = D[0] ** 2 + D[1] ** 2, k = b.side * b.r - a.side * a.r;
    if (q <= k * k) throw new Error("belt.overlap: Zwei Scheiben berühren sich, dazwischen passt kein Riemen");
    const h = Math.sqrt(q - k * k), d: V2 = [(h * D[0] - k * D[1]) / q, (h * D[1] + k * D[0]) / q], touch = (p: Pulley): V2 => [p.at[0] - d[1] * p.side * p.r, p.at[1] + d[0] * p.side * p.r];
    return { from: touch(a), to: touch(b), d, length: h, angle: Math.atan2(d[1], d[0]) * DEG };
  });
  const pieces: Piece[] = [];
  let s = 0, turn = lines[0].angle;
  lines.forEach((line, i) => {
    const start = turn;
    pieces.push({ from: s, length: line.length, at: (d) => [line.from[0] + line.d[0] * d, line.from[1] + line.d[1] * d], turn: () => start, bend: 0 });
    s += line.length;
    const p = pulleys[(i + 1) % pulleys.length], next = lines[(i + 1) % lines.length], sweep = p.side > 0 ? -mod(line.angle - next.angle, 360) : mod(next.angle - line.angle, 360);
    const arc = (Math.abs(sweep) / DEG) * p.r, angle = Math.atan2(line.to[1] - p.at[1], line.to[0] - p.at[0]);
    pieces.push({
      from: s, length: arc, bend: Math.abs(sweep), turn: (d) => start + (sweep * d) / arc,
      at: (d) => { const a = angle + (sweep / DEG) * (d / arc); return [p.at[0] + Math.cos(a) * p.r, p.at[1] + Math.sin(a) * p.r]; },
    });
    s += arc; turn += sweep;
  });
  const total = s, around = turn - lines[0].angle;
  return {
    length: total,
    at(v) {
      const laps = Math.floor(v / total), rest = v - laps * total, piece = pieces.findLast((p) => p.from <= rest)!;
      return { at: piece.at(rest - piece.from), turn: piece.turn(rest - piece.from) + laps * around };
    },
    stops: (step) => pieces.flatMap((p) => { const n = Math.max(1, Math.ceil(p.bend / step)); return Array.from({ length: n }, (_, i) => p.from + (p.length * i) / n); }),
  };
}
