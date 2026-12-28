// Feine Äste: Sie gehen von den Rissen ab, werden dünner und kälter und enden als schwarzer Haarriss. Schmale Bänder dicht über dem Fels.
import type { Kit } from "../kit/types.ts";
import type { Spot } from "./cracks.ts";
import { bytes, type Slope, type Tint } from "./skin.ts";

type Node = { x: number; y: number; w: number };
type Put = (at: Slope, normal: Slope, color: readonly number[], /** Dreiecke, bezogen auf diese Ecke */ triangles?: readonly number[]) => void;
const HOT: Tint = [1, 0.3, 0.04], RED: Tint = [0.3, 0.03, 0.005], COLD: Tint = [0.004, 0.004, 0.006];
const heat = (t: number): Tint => { const [a, b, k] = t < 0.45 ? [HOT, RED, t / 0.45] : [RED, COLD, Math.min(1, (t - 0.45) / 0.25)]; return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as unknown as Tint; };
const FACE: Slope = [0, 0, 1];

export function veins(kit: Kit, lines: readonly (readonly Node[])[], near: (x: number, y: number) => Spot, height: (x: number, y: number) => number, put: Put): void {
  const roll = kit.rng("aeste");
  const strip = (path: readonly { x: number; y: number }[], wide: number, warm: number, shown: boolean) => path.forEach(({ x, y }, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l, t = i / (path.length - 1), half = (wide * (1 - t) ** 0.7 + 0.012) * (0.7 + 0.6 * roll());
    if (!shown) return;
    // Fünf Spuren: außen schwarzer Bruch, in der Mitte Glut
    [-1, -0.45, 0, 0.45, 1].forEach((k, lane) => {
      const px = x + nx * half * k, py = y + ny * half * k, inner = Math.abs(k) < 0.9, c = inner ? heat(1 - (1 - t) * warm + (k ? 0.12 : 0)) : COLD;
      put([px, py, height(px, py) + (inner ? 0.075 : 0.07)], FACE, bytes(c, inner ? 0.1 : 0.5), i && lane ? [0, -6, -1, 0, -5, -6] : undefined);
    });
  });
  /** Anfänge und Richtungen der gezeigten Äste. Zwei gleiche dicht nebeneinander sähen aus wie eine Gabel, der zweite fällt weg. */
  const begun: (readonly [number, number, number])[] = [];
  const alone = (x: number, y: number, end: { x: number; y: number }): boolean => { const lead = Math.atan2(end.y - y, end.x - x), twin = begun.some(([a, b, c]) => Math.hypot(a - x, b - y) < 1.3 && Math.cos(c - lead) > 0.75); if (!twin) begun.push([x, y, lead]); return !twin; };
  const grow = (x: number, y: number, way: number, long: number, wide: number, warm: number, depth: number): void => {
    const path = [{ x, y }], many = Math.max(4, Math.round(long / 0.28));
    let turn = way, bend = 0;
    for (let i = 0; i < many; i++) {
      // Knicke statt Bögen: Der Riss läuft ein Stück gerade und springt dann.
      if (roll() < 0.6) bend = (roll() - 0.5) * 1.25;
      turn = way + bend;
      const last = path[path.length - 1], step = 0.16 + 0.24 * roll(), next = { x: last.x + Math.cos(turn) * step, y: last.y + Math.sin(turn) * step };
      // Am nächsten Riss endet der Ast, sonst läge er als Steg über der Glut.
      if (near(next.x, next.y).n < 1.25 && i > 1) break;
      path.push(next);
      if (depth && i > 2 && roll() < 0.1) { const at = path[path.length - 1], left = 1 - i / many; grow(at.x, at.y, turn + (roll() < 0.5 ? -1 : 1) * (0.5 + 0.6 * roll()), long * left * 0.7, wide * left * 0.75, warm * left, depth - 1); }
    }
    if (path.length < 4) return;
    strip(path, wide, warm, alone(x, y, path[Math.min(5, path.length - 1)]));
  };
  for (const points of lines) {
    points.forEach((p, i) => {
      const q = points[i + 1];
      if (!q || p.y > 34 || roll() > 0.2) return;
      const side = roll() < 0.5 ? -1 : 1, way = Math.atan2(q.y - p.y, q.x - p.x) + side * (0.6 + 0.8 * roll()), from = p.w * 0.95, start = { x: p.x + Math.cos(way) * from, y: p.y + Math.sin(way) * from };
      if (near(start.x, start.y).n > 0.6) grow(start.x, start.y, way, 1.2 + 4 * roll() ** 2 + p.w, 0.035 + 0.06 * p.w + 0.03 * roll(), 0.55 + 0.45 * roll(), 2);
    });
    // Wo ein Riss ausläuft, geht er als Haarriss weiter.
    for (const [end, before] of [[points[points.length - 1], points[points.length - 3]], [points[0], points[2]]]) if (end.w < 0.12) grow(end.x, end.y, Math.atan2(end.y - before.y, end.x - before.x), 3 + 2 * roll(), 0.09, 1, 2);
  }
}
