// Bretter für Boden und Decke. Jedes Brett ist einzeln, leicht verschieden hoch und geneigt: Erst das bricht das
// Streiflicht, ein gemaltes Fugenmuster bleibt flach. Unten offen.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V3 } from "../kit/solid.ts";

/** Brett mit gebrochenen Längskanten, Oberseite bei y = 0, Länge entlang Z. `cuts`: Querschnitte, dort lässt sich malen. */
function plank(kit: Kit, w: number, length: number, cuts: number[], offset: [number, number]): BufferGeometry {
  const a = w / 2, side: [number, number][] = [[-a, -0.022], [-a, -0.0045], [-a + 0.0035, 0], [0, 0], [a - 0.0035, 0], [a, -0.0045], [a, -0.022]], b = length / 2;
  const rows: [z: number, drop: number][] = [[-b, -0.02], [-b, -0.004], [-b + 0.0035, 0], ...cuts.filter((z) => Math.abs(z) < b - 0.02).map((z): [number, number] => [z, 0]), [b - 0.0035, 0], [b, -0.004], [b, -0.02]];
  const points = rows.flatMap(([z, drop]) => side.flatMap(([x, y]): V3 => [x, Math.min(y, drop), z])), index: number[] = [], n = side.length;
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n - 1; i++) { const k = r * n + i; index.push(k, k + n, k + n + 1, k, k + n + 1, k + 1); }
  return kit.uv(finish({ points, index }, { along: "z" }), "grain", { along: "z", offset });
}

export type PlankField = { width: number; length: number; board: number; seed: string; /** Kürzestes und längstes Brett. */ pieces: [number, number]; tone: number; rough: number; /** Abstand der Querschnitte an dieser Stelle. */ step?: (x: number, z: number) => number };
export type Laid = { geometry: BufferGeometry; x: number; from: number; to: number };

/** Verlegt Bretter entlang Z auf der Fläche x 0…`width`, z 0…`length`. */
export function layPlanks(kit: Kit, f: PlankField, dress: (g: BufferGeometry) => BufferGeometry = (g) => g): Laid[] {
  const random = kit.rng(f.seed), out: Laid[] = [];
  for (let x = 0; x < f.width - 0.02;) {
    const w = Math.min(f.board * (0.86 + random() * 0.28), f.width - x);
    let z = -random() * f.pieces[1] * 0.8;
    while (z < f.length) {
      const next = z + f.pieces[0] + random() * (f.pieces[1] - f.pieces[0]), from = Math.max(0, z), to = Math.min(f.length, next);
      z = next;
      if (to - from < 0.08) continue;
      const cuts: number[] = [], middle = (from + to) / 2;
      for (let at = from; at < to; at += f.step?.(x + w / 2, at) ?? 0.9) cuts.push(at - middle);
      const g = plank(kit, w - 0.0035, to - from - 0.0035, cuts, [random() * 9, random() * 9]), tilt = (random() - 0.5) * f.rough * 60;
      kit.paint(g, { tone: (random() * 2 - 1) * f.tone });
      const placed = kit.place(g, { at: [x + w / 2, (random() - 0.6) * f.rough, (from + to) / 2], rotate: [0, 0, tilt] });
      out.push({ geometry: dress(placed), x: x + w / 2, from, to });
    }
    x += w;
  }
  return out;
}
