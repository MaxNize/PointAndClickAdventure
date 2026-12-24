// Mauerwerk aus nur nach innen zeigenden Flächen, gebaut in XY mit Blick von +Z. Den Verband malt das Material `ziegel`,
// als Form kommt dazu, was Tiefe braucht: vorstehende, schiefe und fehlende Steine, jeder genau auf seinem Platz im Muster.
import { BufferAttribute, Path, Shape, ShapeGeometry, Vector2, type BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2 } from "../kit/solid.ts";

/** Verband des Materials (recipes.ts, `bricks`): Breite mal Höhe je Stein mit Fuge. */
export const BRICK = { w: 0.25, h: 0.083 } as const;
/** `hash` aus three/tsl, für dieselbe Reihenversetzung wie im Material. */
function hash(seed: number): number {
  const state = (Math.imul(seed, 747796405) + 2891336453) >>> 0, word = Math.imul(((state >>> ((state >>> 28) + 4)) ^ state) >>> 0, 277803737) >>> 0;
  return (((word >>> 22) ^ word) >>> 0) / 4294967296;
}
/** Linke Kante von Stein `col` in Reihe `row`. */
export const brickLeft = (row: number, col: number): number => (col - row * 0.5 - hash(row + 500) * 0.12) * BRICK.w;
/** Stein, der den Punkt x, y enthält. */
export function brickAt(x: number, y: number): [row: number, col: number] {
  const row = Math.floor(y / BRICK.h);
  return [row, Math.floor(x / BRICK.w + row * 0.5 + hash(row + 500) * 0.12)];
}

const wallUv = (g: BufferGeometry, at: (x: number, y: number) => V2 = (x, y) => [x, y]): BufferGeometry => {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) uv.set(at(p.getX(i), p.getY(i)), i * 2);
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  Object.assign(g.userData, { uv: "wall", painted: true });
  return g;
};
/** Alles auf einer Fuge: So wird aus `ziegel` Mörtel. */
export const asMortar = (g: BufferGeometry): BufferGeometry => wallUv(g, (x) => [x, 0.0008]);

/** Wandfläche mit Löchern, alle 35 cm geteilt, damit Verdeckung und Tönung nicht über Meter laufen. */
export function sheet(kit: Kit, outline: V2[], holes: V2[][], step = 0.35): BufferGeometry {
  const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
  shape.holes.push(...holes.map((h) => new Path(h.map(([x, y]) => new Vector2(x, y)))));
  const flat = new ShapeGeometry(shape), g = kit.refine(finish({ points: [...flat.attributes.position.array], index: [...flat.index!.array] }), step);
  return wallUv(g);
}

/** Ein Stein ohne Rückseite: Kopf, vier Fasen, vier Seiten, 18 Dreiecke. Ecken unterschiedlich bestoßen. */
export function brick(kit: Kit, row: number, col: number, random: () => number, { proud, from = 0, to = 1, rough = 1 }: { proud: number; from?: number; to?: number; rough?: number }): BufferGeometry {
  const left = brickLeft(row, col), x0 = left + 0.0065 + (BRICK.w - 0.013) * from, x1 = left + 0.0065 + (BRICK.w - 0.013) * to, y0 = row * BRICK.h + 0.0065, y1 = y0 + BRICK.h - 0.013;
  const corner: V2[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], lean = [(random() - 0.5) * 0.007, (random() - 0.5) * 0.004], points: number[] = [];
  const cut = corner.map(() => (0.005 + (random() < 0.3 ? random() * 0.016 : random() * 0.004)) * rough), middle: V2 = [(x0 + x1) / 2, (y0 + y1) / 2];
  const depth = ([x, y]: V2) => proud + lean[0] * Math.sign(x - middle[0]) + lean[1] * Math.sign(y - middle[1]);
  corner.forEach(([x, y], i) => points.push(x + Math.sign(middle[0] - x) * cut[i] * 1.3, y + Math.sign(middle[1] - y) * cut[i], depth(corner[i])));
  corner.forEach(([x, y], i) => points.push(x, y, depth(corner[i]) - cut[i] * 0.8));
  corner.forEach(([x, y]) => points.push(x, y, -0.05));
  const index = [0, 1, 2, 0, 2, 3];
  for (const ring of [0, 4]) for (let i = 0; i < 4; i++) { const a = ring + i, b = ring + ((i + 1) % 4); index.push(b, a, a + 4, b, a + 4, b + 4); }
  const g = wallUv(finish({ points, index }, { crease: 20 }), (x, y) => [left + BRICK.w * (0.09 + (0.82 * (x - left)) / BRICK.w), (row + 0.22 + 0.56 * ((y - y0) / (y1 - y0))) * BRICK.h]);
  return kit.paint(g, { wear: 0.15, where: (_, n) => (Math.max(...n.map(Math.abs)) < 0.95 ? 1 : 0) });
}

const cell = (row: number, col: number): V2[] => { const x = brickLeft(row, col) + 0.004, y = row * BRICK.h + 0.004, w = BRICK.w - 0.008, h = BRICK.h - 0.008; return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; };

/** Ausgebrochener Rand: Kantenmitten springen ein, bleiben aber im Stein. */
const ragged = (o: V2[], random: () => number): V2[] => o.flatMap((p, i): V2[] => { const q = o[(i + 1) % 4], t = 0.3 + random() * 0.4, k = random() * 0.016 / Math.hypot(q[0] - p[0], q[1] - p[1]); return [p, [p[0] + (q[0] - p[0]) * t - (q[1] - p[1]) * k, p[1] + (q[1] - p[1]) * t + (q[0] - p[0]) * k]]; });

export type Mason = { size: V2; seed: string; /** Hier bleibt die Wand glatt. */ calm: (x: number, y: number) => boolean; /** Fehlende Steine an diesen Stellen, mit Rest darin (0 = leer bis 1 = fast ganz). */ missing: [x: number, y: number, rest: number][]; /** Wo die Steine unruhig sitzen: Ort und Radius. */ restless: [x: number, y: number, r: number][] };
/** Löcher für `sheet` und alle Steine, die aus der Fläche treten oder in ihr fehlen. */
export function masonry(kit: Kit, { size: [width, height], seed, calm, missing, restless }: Mason): { holes: V2[][]; bricks: BufferGeometry[]; pockets: BufferGeometry[] } {
  const random = kit.rng(`mauer-${seed}`), gone = new Map(missing.map(([x, y, rest]) => { const at = brickAt(x, y); return [at.join(), { at, rest }] as const; }));
  const holes: V2[][] = [], bricks: BufferGeometry[] = [], pockets: BufferGeometry[] = [];
  for (const { at: [row, col], rest } of gone.values()) {
    const o = ragged(cell(row, col), random), deep = -0.05;
    holes.push([...o].reverse());
    const points = [...o.flatMap(([x, y]) => [x, y, 0]), ...o.flatMap(([x, y]) => [x, y, deep])], k = o.length, index: number[] = [];
    for (let i = 1; i < k - 1; i++) index.push(k, k + i, k + i + 1);
    for (let i = 0; i < k; i++) { const n = (i + 1) % k; index.push(i, n, n + k, i, n + k, i + k); }
    pockets.push(kit.paint(asMortar(finish({ points, index }, { crease: 20 })), { dirt: 0.35, tone: 0.1 }));
    if (rest > 0) { const right = random() < 0.5; bricks.push(kit.paint(brick(kit, row, col, random, { proud: -0.014 - random() * 0.016, from: right ? 1 - rest : 0, to: right ? 1 : rest, rough: 1.8 }), { tone: 0.12 })); }
  }
  for (let row = 3; row < Math.floor(height / BRICK.h) - 3; row++) for (let col = Math.ceil(row / 2); brickLeft(row, col) < width; col++) {
    const x = brickLeft(row, col) + BRICK.w / 2, y = (row + 0.5) * BRICK.h, near = Math.max(0, ...restless.map(([rx, ry, r]) => 1 - Math.hypot(x - rx, y - ry) / r)), chance = 0.01 + 0.5 * near ** 1.5, dice = random(), size = random();
    if (dice > chance || x < 0.22 || x > width - 0.22 || gone.has(`${row},${col}`) || calm(x, y)) continue;
    bricks.push(kit.paint(brick(kit, row, col, random, { proud: 0.002 + 0.009 * size ** 2 }), { tone: -0.12 + (random() - 0.5) * 0.2 }));
  }
  return { holes, bricks, pockets };
}
