// Boden: Schachbrett aus einzelnen Platten, Randfries, und in der Mitte die eingelegte Fluchtlinienbahn aus Messing.
// Ihre Linien laufen schneller zusammen, als es die Perspektive täte. So wirkt der Saal tiefer, und alles zeigt auf das Gemälde.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish } from "../kit/solid.ts";
import { clamp, own, polished } from "./bau.ts";
import { D, DOOR, MIDDLE, SUNK, X0, X1 } from "./masse.ts";
import { sheet } from "./relief.ts";

/** Kantenlänge des Schachbretts, zugleich Vorgabe von `fliese`. */
const TILE = 0.4, EDGE = 0.3;
/** Bahn: halbe Breite vorn und hinten, vier Felder quer. Hinten endet sie an der Stufe des Gemäldes. */
export const LANE = { from: 0.31, to: 14.1, back: 0.7, front: 1.7, across: 4 } as const;
export const laneHalf = (z: number) => LANE.back + ((LANE.front - LANE.back) * (z - LANE.from)) / (LANE.to - LANE.from);
/** Querlinien: Jedes Feld ist so tief wie breit, nach hinten wird es also kleiner. */
export const laneRows = (): number[] => { const n = 26, slope = (LANE.front - LANE.back) / (LANE.to - LANE.from), total = Math.log(LANE.front / LANE.back); return Array.from({ length: n + 1 }, (_, i) => LANE.from + (LANE.back * (Math.exp((total * i) / n) - 1)) / slope); };

export type Floor = { tiles: BufferGeometry[]; border: BufferGeometry[]; brass: BufferGeometry[] };

export function floor(kit: Kit): Floor {
  const random = kit.rng("boden"), nx = Math.round((X1 - X0 - 2 * EDGE) / 0.6), nz = 24, w = (X1 - X0 - 2 * EDGE) / nx, d = (D - 2 * EDGE) / nz, tiles: BufferGeometry[] = [];
  const worn = (x: number, z: number) => clamp(1.25 - Math.abs(x - MIDDLE) / (laneHalf(z) * 1.05)) * (0.45 + 0.55 * kit.noise(x * 1.7, 0, z * 1.1));
  const dress = (g: BufferGeometry) => {
    kit.paint(g, { wear: 0.6, where: ([x, , z]) => worn(x, z) });
    kit.paint(g, { dirt: 0.5, where: ([x, , z]) => clamp(1 - Math.min(x - X0, X1 - x, z) / 0.9) * 0.8 });
    return own(g);
  };
  // Platten, jede kaum merklich gekippt, nur nach unten: Darüber liegt die Bahn
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = w / 2, b = d / 2, h = [0, 1, 2, 3].map(() => -random() * 0.0011), g = finish({ points: [-a, h[0], -b, a, h[1], -b, a, h[2], b, -a, h[3], b, 0, (h[0] + h[1] + h[2] + h[3]) / 4, 0], index: [0, 4, 1, 1, 4, 2, 2, 4, 3, 3, 4, 0] });
    kit.paint(g, { tone: -0.3 + (random() - 0.5) * 0.24 });
    tiles.push(kit.uv(dress(kit.place(g, { at: [X0 + EDGE + (i + 0.5) * w, 0, EDGE + (j + 0.5) * d] })), "wall", { offset: [-(X0 + EDGE), -EDGE] }));
  }
  // Bahn: Jedes Feld ist eine Fliese, egal wie groß. Die UV zählt Felder, nicht Meter, daraus wird das verzerrte Schachbrett.
  const rows = laneRows(), at = (i: number, z: number) => MIDDLE - laneHalf(z) + (2 * laneHalf(z) * i) / LANE.across, y = 0.0012;
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < LANE.across; i++) {
    const [z0, z1] = [rows[j], rows[j + 1]], u = [i, i + 1].map((k) => k * TILE), v = [j, j + 1].map((k) => k * TILE);
    const g = finish({ points: [at(i, z0), y, z0, at(i, z1), y, z1, at(i + 1, z1), y, z1, at(i + 1, z0), y, z0], index: [0, 1, 2, 0, 2, 3], uv: [u[0], v[0], u[0], v[1], u[1], v[1], u[0], v[0], u[1], v[1], u[1], v[0]] });
    tiles.push(dress(kit.paint(g, { tone: -0.04 + (random() - 0.5) * 0.16 })));
  }
  // Messing, bündig eingelegt: fünf Fluchtlinien, dazu Querlinien, wo sie breiter als ein Bildpunkt bleiben
  const brass: BufferGeometry[] = [], flat = (points: number[]) => finish({ points, index: [0, 1, 2, 0, 2, 3] }), top = 0.0022, thick = (z: number) => 0.012 + 0.02 * laneHalf(z) / LANE.front;
  const polish = (g: BufferGeometry) => own(kit.paint(kit.paint(g, { dirt: 0.3 }), { dirt: 0, where: ([x, , z]) => worn(x, z) }));
  // Auf der mittleren Linie geht jeder. Matt wie sie ist, brennt sie nicht weiß aus, wenn die Abendsonne genau hinter ihr steht.
  const trodden = (g: BufferGeometry) => own(kit.paint(g, { dirt: 0.55 }));
  for (let i = 0; i <= LANE.across; i++) for (let j = 0; j < rows.length - 1; j += 2) {
    const [z0, z1] = [rows[j], rows[Math.min(j + 2, rows.length - 1)]], half = (z: number) => thick(z) * (i % LANE.across ? 0.6 : 1), [p, q] = [at(i, z0), at(i, z1)];
    brass.push((i * 2 === LANE.across ? trodden : polish)(flat([p - half(z0), top, z0, q - half(z1), top, z1, q + half(z1), top, z1, p + half(z0), top, z0])));
  }
  rows.forEach((z, j) => { if (j && j < 9 && j % 2) return; const t = thick(z) * 0.6, h = laneHalf(z); brass.push(polish(flat([MIDDLE - h, top, z - t, MIDDLE - h, top, z + t, MIDDLE + h, top, z + t, MIDDLE + h, top, z - t]))); });
  // Randfries aus dunklem Stein, an der Kante zum Schachbrett ein Messingfaden
  const slab = (x: number, z: number, sx: number, sz: number, lift = 0) => kit.place(kit.refine(sheet([-sx / 2, sx / 2], [-sz / 2, sz / 2]), 1.5), { at: [x, lift, z], rotate: [-90, 0, 0] });
  const border = [slab(X0 + (EDGE - SUNK) / 2, D / 2, EDGE + SUNK, D + SUNK), slab(X1 - (EDGE - SUNK) / 2, D / 2, EDGE + SUNK, D + SUNK), slab(MIDDLE, EDGE / 2, X1 - X0 - 2 * EDGE, EDGE), slab(MIDDLE, D - EDGE / 2, X1 - X0 - 2 * EDGE, EDGE), slab(X0 - SUNK - 0.06, (DOOR.from + DOOR.to) / 2, 0.12, DOOR.to - DOOR.from)].map((g) => polished(kit, g, -0.8));
  brass.push(...[X0 + EDGE, X1 - EDGE].map((x) => own(kit.paint(slab(x, D / 2, 0.016, D - 2 * EDGE, top), { dirt: 0.6 }))));
  return { tiles, border, brass };
}
