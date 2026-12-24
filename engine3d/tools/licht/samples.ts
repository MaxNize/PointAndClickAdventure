// Verteilt Proben auf die Flächen: auf große Dreiecke nach Fläche, auf kleine nur so viele, dass jede Stützstelle welche hat.
import { noise } from "./gather.ts";
import type { BakeRoom } from "./scene.ts";

/** Kantenlänge der Fläche, für die eine Probe steht (m) */
const SPACING = 0.11;
/** So viele Proben braucht eine Stützstelle mindestens. */
const ENOUGH = 2;

export type Samples = { /** Ort und Richtung, je 3 Zahlen */ point: Float32Array; normal: Float32Array; knots: Int32Array; share: Float32Array; area: Float32Array; /** Dreieck der Probe */ tri: Int32Array };

export function placeSamples({ tri, normal, knots, lit, knotCount }: Pick<BakeRoom, "tri" | "normal" | "knots" | "lit" | "knotCount">): { samples: Samples; area: Float32Array; edge: Float32Array } {
  const area = new Float32Array(lit), edge = new Float32Array(lit), has = new Uint16Array(knotCount), point: number[] = [], direction: number[] = [], at: number[] = [], share: number[] = [], stands: number[] = [], from: number[] = [];
  for (let t = 0; t < lit; t++) {
    const o = t * 9, side = (i: number, j: number) => Math.hypot(tri[o + i * 3]! - tri[o + j * 3]!, tri[o + i * 3 + 1]! - tri[o + j * 3 + 1]!, tri[o + i * 3 + 2]! - tri[o + j * 3 + 2]!);
    const a = side(0, 1), b = side(1, 2), c = side(2, 0), s = (a + b + c) / 2;
    area[t] = Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c))); edge[t] = Math.max(a, b, c);
    if (area[t]! < 1e-10) continue;
    const k = [knots[t * 3]!, knots[t * 3 + 1]!, knots[t * 3 + 2]!], single = k[0] === k[1] && k[1] === k[2];
    let count = Math.floor(area[t]! / SPACING ** 2);
    if (!count && k.some((i) => has[i]! < (single ? 12 : ENOUGH))) count = 1;
    if (!count) continue;
    const poor = k.reduce((best, _, j) => (has[k[j]!]! < has[k[best]!]! ? j : best), 0), ux = tri[o + 3]! - tri[o]!, uy = tri[o + 4]! - tri[o + 1]!, uz = tri[o + 5]! - tri[o + 2]!, vx = tri[o + 6]! - tri[o]!, vy = tri[o + 7]! - tri[o + 1]!, vz = tri[o + 8]! - tri[o + 2]!;
    let gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    const g = Math.hypot(gx, gy, gz);
    gx /= g; gy /= g; gz /= g;
    for (let i = 0; i < count; i++) {
      let w: number[];
      if (count === 1) w = [0, 1, 2].map((j) => (j === poor ? 0.6 : 0.2));
      else { const r = Math.sqrt((i + 0.5) / count), v = (i * 0.618034 + noise(t, 3)) % 1; w = [1 - r, r * (1 - v), r * v]; }
      const mix = (from: Float32Array, c2: number) => w.reduce((sum, x, j) => sum + x * from[o + j * 3 + c2]!, 0);
      let nx = mix(normal, 0), ny = mix(normal, 1), nz = mix(normal, 2);
      const n = Math.hypot(nx, ny, nz) || 1;
      // Halb zur echten Fläche gedreht: An stark gerundeten Kanten zielten die Strahlen sonst in das Teil hinein.
      nx = nx / n + gx; ny = ny / n + gy; nz = nz / n + gz;
      const m = Math.hypot(nx, ny, nz);
      if (m < 0.2) { nx = gx; ny = gy; nz = gz; } else { nx /= m; ny /= m; nz /= m; }
      point.push(mix(tri, 0), mix(tri, 1), mix(tri, 2)); direction.push(nx, ny, nz); at.push(...k); share.push(...w); stands.push(area[t]! / count); from.push(t);
    }
    for (const i of k) has[i]! += count;
  }
  return { samples: { point: Float32Array.from(point), normal: Float32Array.from(direction), knots: Int32Array.from(at), share: Float32Array.from(share), area: Float32Array.from(stands), tri: Int32Array.from(from) }, area, edge };
}
