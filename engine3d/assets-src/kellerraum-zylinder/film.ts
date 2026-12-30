// Belag auf dem Glas: Schleier unten, Wischer und einzelne Flecken. Jeder Fleck ist ein eigenes feines Netz knapp hinter der Wand, nur so weit,
// wie er reicht. So bleibt das Glas selbst grob.
import type { BufferGeometry } from "three";
import { noise, paint } from "../kit/paint.ts";
import { finish } from "../kit/solid.ts";

/** Radius des Glases außen, Unter- und Oberkante */
export const R = 0.345, LOW = 0.17, HIGH = 1.88;
const CELL = 0.0064;
/** Oval: Mitte, halbe Maße, Drehung in Grad */
type Oval = readonly [u: number, v: number, a: number, b: number, turn: number];
export type Blot = { /** Winkel um das Glas, 0 zeigt zum Raum */ at: number; y: number; turn: number; flip?: boolean; /** So weit zieht er nach unten */ drag?: number; ovals?: readonly Oval[]; strong?: number };

const SET: readonly Oval[] = [
  [-0.016, -0.052, 0.022, 0.036, 8], [0.022, -0.054, 0.018, 0.034, -10], [0, -0.012, 0.039, 0.013, 4],
  ...([[-0.033, 0.066, 0.008, 9], [-0.0105, 0.078, 0.0084, 2], [0.013, 0.073, 0.0081, -4], [0.0355, 0.052, 0.007, -11]] as const).flatMap(([u, v, a, turn]): Oval[] => [[u * 1.1, v + 0.012, a, 0.0145, turn], [u * 1.03, v * 0.66 + 0.006, a * 0.84, 0.0185, turn], [u * 0.96, v * 0.3 + 0.006, a * 0.88, 0.0165, turn]]),
  [-0.071, 0.004, 0.0098, 0.018, 42], [-0.054, -0.02, 0.0098, 0.019, 42],
];
const near = ([u, v, a, b, turn]: Oval, x: number, y: number): number => {
  const t = (turn * Math.PI) / 180, p = (x - u) * Math.cos(t) - (y - v) * Math.sin(t), q = (x - u) * Math.sin(t) + (y - v) * Math.cos(t);
  return 1 - Math.hypot(p / a, q / b);
};
/** Dichte des Flecks an einer Stelle: am Rand am stärksten, in der Mitte dünner */
function dense({ ovals = SET, drag = 0, turn }: Blot, x: number, y: number): number {
  let best = 0;
  for (const oval of ovals) {
    const inside = near(oval, x, y);
    if (inside > 0) best = Math.max(best, Math.min(1, inside * 5) * (0.72 + 0.28 * (1 - inside)));
    // Wischer: derselbe Fleck, nach unten gezogen und dünner
    const down = drag > 0 ? Math.max(0, Math.min(drag, oval[1] - y)) : 0;
    if (down > 0) best = Math.max(best, Math.min(1, Math.max(0, near(oval, x + down * 0.12, y + down)) * 4) * 0.62 * (1 - down / drag));
  }
  return best * (0.62 + 0.6 * noise(x * 210 + turn, y * 210, turn, 4));
}
/** `deep`: zweite Lage, knapp hinter der ersten: Eine allein deckt höchstens ein Viertel */
export function blot(b: Blot, deep = 0): BufferGeometry {
  const points: number[] = [], index: number[] = [], r = R - 0.0075 - deep * 0.0012, turn = (b.turn * Math.PI) / 180, cos = Math.cos(turn), sin = Math.sin(turn), way = b.flip ? -1 : 1, mid = (b.at * Math.PI) / 180;
  const left = -0.092, low = -0.094 - (b.drag ?? 0), nu = Math.round(0.15 / CELL), nv = Math.round((0.106 - low) / CELL), seen = new Map<number, number>();
  const corner = (i: number, k: number): number => {
    const key = k * (nu + 1) + i, old = seen.get(key);
    if (old !== undefined) return old;
    const x = left + i * CELL, y = low + k * CELL, a = mid + (way * (x * cos - y * sin)) / r, id = points.length / 3;
    points.push(Math.sin(a) * r, b.y + x * sin + y * cos, Math.cos(a) * r);
    seen.set(key, id);
    return id;
  };
  for (let k = 0; k < nv; k++) for (let i = 0; i < nu; i++) {
    const x = left + i * CELL, y = low + k * CELL;
    if ([[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].every(([p, q]) => dense(b, x + p! * CELL, y + q! * CELL) <= 0.01)) continue;
    const [p, q, s, t] = [corner(i, k), corner(i + 1, k), corner(i + 1, k + 1), corner(i, k + 1)];
    index.push(...(b.flip ? [p, s, q, p, t, s] : [p, q, s, p, s, t]));
  }
  const g = finish({ points, index }, { crease: 80 });
  paint(g, { dirt: 0, tone: 0.2, wear: 0 });
  paint(g, { dirt: b.strong ?? 1, where: ([x, y, z]) => { const u = way * (Math.atan2(x, z) - mid) * r, v = y - b.y; return dense(b, u * cos + v * sin, v * cos - u * sin); } });
  g.userData.painted = true;
  return g;
}
