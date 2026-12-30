// Fass und Eimer aus Dauben mit Eisenreifen, sparsam: ein umlaufendes Netz mit Rille zwischen je zwei Dauben. Ursprung unten in der Mitte.
import type { BufferGeometry } from "three";
import { finish, orient, type V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export type Tub = { /** Radius unten, in der Mitte, oben */ r: readonly [number, number, number]; h: number; staves: number; seed: string; /** Höhe der Reifen */ hoops: readonly number[]; /** Wie tief Deckel oder Boden unter dem Rand liegt */ inner: number; tone?: number };
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Radius in der Höhe `t` von 0 bis 1, glatt durch die drei Maße */
const radius = ([a, m, b]: Tub["r"], t: number) => a * (1 - t) * (1 - 2 * t) + 4 * m * t * (1 - t) + b * t * (2 * t - 1);
/** Seitlicher Versatz der drei Spalten einer Daube: Rille in der Fuge, die beiden anderen dicht daneben */
const SHIFT = [0, -0.72, 0.72] as const, WALL = 0.02;

/** Netz aus Mantel, Rand, Innenseite, Deckel und Boden. `tall` ist der Überstand jeder Daube am Rand. */
function shell({ r, h, staves, inner }: Tub, tall: readonly number[]): { points: number[]; index: number[] } {
  const columns = staves * 3;
  // Von außen unten über den Rand nach innen: [Höhe, Einzug, Rille]
  const rows: [number, number, number][] = [[0, 0, 1], [0.03, 0, 1], [h * 0.3, 0, 1], [h * 0.55, 0, 1], [h * 0.8, 0, 1], [h - 0.006, 0, 1], [h, 0.005, 0.6], [h, WALL, 0], [h - inner, WALL + 0.002, 0]], points: number[] = [], index: number[] = [];
  for (const [y, inset, groove] of rows) for (let c = 0; c < columns; c++) {
    const a = ((c + SHIFT[c % 3]!) / columns) * 2 * Math.PI, q = radius(r, y / h) - inset - (c % 3 === 0 ? 0.007 * groove : 0);
    points.push(Math.sin(a) * q, y + (y > h * 0.9 ? tall[Math.floor(c / 3)]! : 0), Math.cos(a) * q);
  }
  for (let k = 0; k < rows.length - 1; k++) for (let c = 0; c < columns; c++) { const d = (c + 1) % columns, a = k * columns; index.push(a + c, a + d, a + columns + d, a + c, a + columns + d, a + columns + c); }
  const last = (rows.length - 1) * columns, mid = points.length / 3;
  points.push(0, h - inner, 0, 0, 0, 0);
  for (let c = 0; c < columns; c++) { const d = (c + 1) % columns; index.push(last + c, last + d, mid, d, c, mid + 1); }
  return { points, index };
}

export function tub(kit: Kit, spec: Tub): { wood: BufferGeometry[]; iron: BufferGeometry[] } {
  const { r, h, staves, seed, hoops, inner, tone = -0.4 } = spec, roll = kit.rng(seed), tall = Array.from({ length: staves }, () => 0.012 * (roll() - 0.5)), shade = Array.from({ length: staves }, () => roll());
  const g = kit.uv(finish(orient(shell(spec, tall)), { crease: 28 }), "grain", { along: "y" }), turn = (x: number, z: number) => shade[Math.floor((((Math.atan2(x, z) / (2 * Math.PI)) * staves + staves + 1 / 3) % staves))]!;
  kit.paint(g, { tone, dirt: 0.3 });
  kit.paint(g, { tone: tone - 0.5, where: ([x, , z]) => turn(x, z) });
  kit.paint(g, { wear: 0.8, where: ([x, y, z]) => (y > h - 0.02 ? 0.4 + 0.5 * kit.noise(x * 14, y, z * 14) : 0) });
  kit.paint(g, { tone: -1, dirt: 0.9, where: ([x, y, z]) => (Math.hypot(x, z) < radius(r, y / h) - WALL * 0.8 && inner > 0.05 ? 0.8 : Math.max(0, 1 - y / 0.1) * 0.6) });
  const iron = hoops.map((y) => { const a = radius(r, (y - 0.018) / h) + 0.002, b = radius(r, (y + 0.018) / h) + 0.002, line: V2[] = [[a, y - 0.018], [a + 0.004, y - 0.017], [b + 0.004, y + 0.017], [b, y + 0.018]]; return own(kit.paint(kit.lathe(line, { segments: 26, bevel: 0 }), { dirt: 0.5, wear: 0.35 })); });
  return { wood: [own(g)], iron };
}
