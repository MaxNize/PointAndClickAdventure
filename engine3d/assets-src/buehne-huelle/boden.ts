// Dielen für Saal und Podest: jedes Brett einzeln, mit Fuge und eigenem Höhenversatz, an der Schrägwand gekürzt. Unten offen.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import { finish, type V2 } from "../kit/solid.ts";

export type Field = {
  x: readonly [number, number]; board: number; seed: string; /** Kürzestes und längstes Brett. */ pieces: V2;
  /** Anfang und Ende der Bahn bei x. */ run: (x: number) => V2;
  /** Abstand der Querschnitte an dieser Stelle, nur dort lässt sich malen. */ step: (x: number, z: number) => number;
};

/** Kanten flach gebrochen (25°): So bleibt ein Brett in der Lichtkarte eine einzige Insel. Steiler wären es fünf, und der Boden passte nicht hinein. */
function plank(kit: Kit, w: number, length: number, cuts: readonly number[], offset: V2): BufferGeometry {
  const a = w / 2, b = length / 2, side: V2[] = [[-a, -0.003], [-a + 0.0065, 0], [0, 0], [a - 0.0065, 0], [a, -0.003]];
  const rows: V2[] = [[-b, -0.003], [-b + 0.0065, 0], ...cuts.map((z): V2 => [z, 0]), [b - 0.0065, 0], [b, -0.003]], points: number[] = [], index: number[] = [], n = side.length;
  for (const [z, drop] of rows) for (const [x, y] of side) points.push(x, Math.min(y, drop), z);
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n - 1; i++) { const k = r * n + i; index.push(k, k + n, k + n + 1, k, k + n + 1, k + 1); }
  return kit.uv(finish({ points, index }, { along: "z" }), "grain", { along: "z", offset });
}

export function layBoards(kit: Kit, f: Field): BufferGeometry[] {
  const random = kit.rng(f.seed), out: BufferGeometry[] = [];
  for (let x = f.x[0]; x < f.x[1] - 0.03;) {
    let w = f.board * (0.86 + random() * 0.28);
    if (f.x[1] - x - w < 0.07) w = f.x[1] - x;
    const [start, end] = f.run(x + w / 2);
    let z = start - random() * f.pieces[1] * 0.7;
    while (z < end) {
      const next = z + f.pieces[0] + random() * (f.pieces[1] - f.pieces[0]), from = Math.max(start, z), to = end - next < 0.25 ? end : Math.min(end, next);
      z = to === end ? end : next;
      if (to - from < 0.1) continue;
      const cuts: number[] = [], middle = (from + to) / 2;
      for (let at = from + f.step(x + w / 2, from); at < to - 0.05; at += f.step(x + w / 2, at)) cuts.push(at - middle);
      const g = plank(kit, w - 0.0035, to - from - 0.003, cuts, [random() * 9, random() * 9]);
      kit.paint(g, { tone: (random() * 2 - 1) * 0.35 });
      out.push(kit.place(g, { at: [x + w / 2, (random() - 0.65) * 0.0022, middle], rotate: [0, 0, (random() - 0.5) * 0.13] }));
    }
    x += w;
  }
  return out;
}
