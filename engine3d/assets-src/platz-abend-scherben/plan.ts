// Lagen der sechs Schalenstücke im Krater, raumfest in Metern: fünf stecken in der Grube, eines liegt dahinter auf der Stufe. Alle standen einmal
// um dieselbe Mitte (`HIT`): Innen sind sie hohl, außen gewölbt, und sie kippen von ihr weg. So liest man sie als Reste einer einzigen Schale.
import { Euler, Matrix4, Vector3 } from "three";
import type { V3 } from "../kit/solid.ts";
import { HIT } from "../platz-abend-huelle/plan.ts";
import { smooth } from "../platz-huelle/plan.ts";
import type { P2 } from "../platz-abend-stein/plan.ts";

/** `at`: Ort der höchsten Spitze. `wide`: Breite am Fuß, `tall`: Länge, `lean`: Neigung von der Mitte weg, `turn`, `roll`: Drehung um die Hochachse und in der eigenen Fläche, alles in Grad. `round`: Halbmesser der Wölbung */
export type Piece = { at: V3; wide: number; tall: number; lean: number; turn: number; roll: number; round: number; thick: number; /** Umriss über der Breite (−1 bis 1) und Länge (0 bis 1), gegen den Uhrzeiger */ shape: readonly P2[] };
const TOOTH: readonly P2[] = [[-0.95, 0], [0.98, 0], [0.92, 0.3], [0.72, 0.42], [0.74, 0.6], [0.5, 0.71], [0.46, 0.86], [0.16, 0.93], [0.02, 1], [-0.17, 0.95], [-0.24, 0.8], [-0.56, 0.74], [-0.6, 0.55], [-0.88, 0.4]];
const FANG: readonly P2[] = [[-1, 0], [0.9, 0], [0.8, 0.34], [0.55, 0.5], [0.5, 0.68], [0.28, 0.76], [0.2, 0.92], [0, 1], [-0.22, 0.9], [-0.5, 0.85], [-0.55, 0.62], [-0.82, 0.5]];
const DISH: readonly P2[] = [[-0.6, 0], [0.55, 0], [0.92, 0.3], [1, 0.62], [0.82, 0.72], [0.7, 0.9], [0.36, 0.93], [0.22, 0.84], [0, 1], [-0.34, 0.97], [-0.5, 0.86], [-0.78, 0.83], [-1, 0.6], [-0.9, 0.28]];
export const PIECES: readonly Piece[] = [
  { at: [19.6, 3, -16], wide: 6.4, tall: 10, lean: 10, turn: 26, roll: 4, round: 5.5, thick: 0.7, shape: TOOTH },
  { at: [-8.3, 3, -8], wide: 6, tall: 10, lean: 9, turn: -24, roll: -5, round: 5, thick: 0.66, shape: FANG },
  { at: [7.9, -0.4, -23.5], wide: 5.2, tall: 6, lean: 40, turn: 14, roll: -24, round: 3.2, thick: 0.6, shape: DISH },
  { at: [-5.2, 0.15, -13], wide: 4, tall: 7.5, lean: 15, turn: -25, roll: 14, round: 3.4, thick: 0.42, shape: FANG },
  { at: [1.4, 0.45, -12], wide: 4, tall: 7.2, lean: -13, turn: 26, roll: -12, round: 3.8, thick: 0.45, shape: TOOTH },
  { at: [15.1, 0.95, -6], wide: 4, tall: 7.8, lean: 22, turn: -18, roll: 12, round: 3.4, thick: 0.42, shape: FANG },
];
/** Tiefer sieht keine Ansicht, dort genügen grobe Maschen */
export const SEEN = -3;

/** Ort auf einem Stück: quer, längs vom Fuß aus, dazu `off` Meter nach außen */
export type Place = (u: number, v: number, off: number) => V3;
export function placed({ at, tall, lean, turn, roll, round }: Piece): Place {
  const rad = Math.PI / 180, away = Math.atan2(at[0] - HIT.x, at[2] - HIT.z), long = round * 2.6, p = new Vector3();
  const local = (u: number, v: number, off: number) => {
    const [a, b] = [u / round, (v - tall / 2) / long], n = Math.hypot(Math.sin(a), Math.sin(b), Math.cos(a) * Math.cos(b));
    return p.set(round * Math.sin(a) + (Math.sin(a) / n) * off, tall / 2 + long * Math.sin(b) + (Math.sin(b) / n) * off, -round * (1 - Math.cos(a)) - long * (1 - Math.cos(b)) + ((Math.cos(a) * Math.cos(b)) / n) * off);
  };
  const spin = new Matrix4().makeRotationFromEuler(new Euler(lean * rad, away + turn * rad, roll * rad, "YXZ")), top = local(0, tall, 0).applyMatrix4(spin), [dx, dy, dz] = [at[0] - top.x, at[1] - top.y, at[2] - top.z];
  return (u, v, off) => { local(u, v, off).applyMatrix4(spin); return [p.x + dx, p.y + dy, p.z + dz]; };
}
/** Umriss in Metern, die geraden Kanten in Zacken gebrochen */
export function outline({ shape, wide, tall }: Piece, roll: () => number): P2[] {
  return shape.flatMap(([a, b], i): P2[] => {
    const [c, d] = shape[(i + 1) % shape.length]!, [x0, y0, x1, y1] = [(a * wide) / 2, b * tall, (c * wide) / 2, d * tall], long = Math.hypot(x1 - x0, y1 - y0), foot = b === 0 && d === 0, many = foot ? 3 : Math.max(2, Math.round(long / 0.34));
    return Array.from({ length: many }, (_, k): P2 => { const t = (k + (k ? 0.5 * (roll() - 0.5) : 0)) / many, out = k && !foot ? 0.3 * (roll() - 0.55) * smooth(0, 0.8, long) : 0; return [x0 + (x1 - x0) * t + ((y1 - y0) / long) * out, y0 + (y1 - y0) * t - ((x1 - x0) / long) * out]; });
  });
}
/** Abstand zum Umriss, außen positiv */
export function outside(line: readonly P2[], x: number, y: number): number {
  let near = Infinity, inner = false;
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [ax, ay] = line[j]!, [bx, by] = line[i]!, [dx, dy] = [bx - ax, by - ay], t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    near = Math.min(near, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    if (ay > y !== by > y && x < ax + ((y - ay) / dy) * dx) inner = !inner;
  }
  return inner ? -near : near;
}
