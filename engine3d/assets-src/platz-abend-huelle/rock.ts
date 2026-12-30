// Der gewachsene Fels: Er ist in Blöcke gesprungen, jeder liegt etwas anders und trägt dieselben Abschläge wie das Incendium. Zwischen den
// Blöcken klaffen Fugen, darüber weht Asche. Gerechnet wird in x und v = −z, dann zeigen die Flächen nach oben.
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import type { P2 } from "../platz-abend-stein/plan.ts";
import { spread } from "../platz-abend-stein/sheet.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";
import { Heap, type Skin } from "../platz-mulde/body.ts";
import { along, type Cells, cells, pieces } from "../platz-stein/facets.ts";
import { ashAt, base, calm, edgeAt, HOLLOW, raftAt, REACH, seen } from "./plan.ts";

const middle = (c: readonly P2[]): P2 => [c.reduce((s, p) => s + p[0], 0) / c.length, c.reduce((s, p) => s + p[1], 0) / c.length];
/** Zieht ein Vieleck um `by` Meter zur Mitte: So entsteht die Fuge. */
const shrunk = (c: readonly P2[], m: P2, by: number): P2[] => c.map(([x, v]) => { const l = Math.hypot(x - m[0], v - m[1]), k = Math.max(0.3, 1 - by / l); return [m[0] + (x - m[0]) * k, m[1] + (v - m[1]) * k]; });
type Block = { corners: P2[]; mid: P2; own: number; fine: boolean; top(x: number, v: number): number };

/** Alle Blöcke der Bank mit ihrer Oberseite */
export function blocks(kit: Kit): { all: Block[]; small: Cells } {
  const { noise } = kit, roll = kit.rng("fels"), box: Cells["box"] = [REACH.x[0], -REACH.z[1], REACH.x[1], 1];
  const big = cells(roll, box, 0.98, 0.55, 0.5, along(0.5, [1, 0.45], 0.45)), small = cells(roll, box, 0.31, 0.12, 0.02, along(0.16, [0.9, -0.5], 0.6));
  const outline: P2[] = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]];
  const all = pieces(outline, big).flatMap(({ corners, flake }): Block[] => {
    const mid = middle(corners), [x, z] = [mid[0], -mid[1]], wild = 1 - calm(x, z);
    if (z < edgeAt(noise, x) || raftAt(noise, x, z).much > 0.6) return [];
    const lift = (flake.own - 0.7) * (0.02 + 0.2 * wild), [tx, tv] = [flake.sx * (0.05 + 0.3 * wild), flake.sy * (0.05 + 0.26 * wild)];
    // Wo jemand geht, bleibt jeder Block unter den Sohlen.
    const free = (px: number, v: number) => lift + tx * (px - mid[0]) + tv * (v - mid[1]) + (1 + 1.6 * wild) * Math.min(0.012, small.at(px, v) + 0.006);
    return [{ corners, mid, own: flake.own, fine: seen(x, z), top: (px, v) => { const h = free(px, v), quiet = calm(px, -v); return base(noise, px, -v) + h + (Math.max(-0.035, h > 0.01 ? 0.022 - 0.012 * Math.exp((0.01 - h) / 0.05) : h) - h) * smooth(0, 0.6, quiet); } }];
  });
  return { all, small };
}

export function rock(kit: Kit, { all, small }: ReturnType<typeof blocks>): Heap {
  const heap = new Heap(), roll = kit.rng("fugen");
  for (const { corners, mid, own, fine, top } of all) {
    const gap = 0.007 + 0.016 * roll() ** 2, face = shrunk(corners, mid, gap + 0.014), foot = shrunk(corners, mid, gap), at = (x: number, v: number): V3 => [x, top(x, v), -v];
    const sink = smooth(1.15, 0.8, Math.hypot((mid[0] - HOLLOW.x) / HOLLOW.half[0], (-mid[1] - HOLLOW.z) / HOLLOW.half[1]));
    const skin = (tint: number) => (x: number, v: number): Skin => ({ tone: clamp(-0.95 + 0.5 * own + 0.4 * tint + 0.3 * (kit.noise(x * 1.7, v * 1.7, 61) - 0.5) - 0.3 * sink, -1, 1), dirt: 0.05 + 0.3 * sink + 0.25 * smooth(0.55, 0.8, kit.noise(x * 2.3, v * 2.3, 67)), wear: 0.12 * tint });
    const parts = fine ? pieces(face, small).map((p) => ({ corners: p.corners, tint: p.flake.own })) : [{ corners: face, tint: 0.4 }];
    for (const p of parts) spread(heap, p.corners, { at, size: () => (fine ? 0.6 : 1.2), over: () => -1, look: skin(p.tint) });
    // Kante: oben gebrochen, darunter senkrecht in die Fuge
    face.forEach((a, i) => {
      const j = (i + 1) % face.length, b = face[j]!, [c, d] = [foot[i]!, foot[j]!], many = fine && Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.5 ? 2 : 1, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, out: V3 = [(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l];
      const row = (p: P2, q: P2, down: number, n: V3, look: Skin) => Array.from({ length: many + 1 }, (_, k) => { const x = p[0] + ((q[0] - p[0]) * k) / many, v = p[1] + ((q[1] - p[1]) * k) / many; return heap.corner([x, top(x, v) - down, -v], n, look); });
      const slant: V3 = [out[0] * 0.75, 0.66, out[2] * 0.75], chip: Skin = { tone: -0.5 + 0.4 * own, dirt: 0.1, wear: 0.3 }, dark: Skin = { tone: -1, dirt: 0.6 };
      const bands = [[row(a, b, 0.001, slant, chip), row(c, d, 0.016, slant, chip)], [row(c, d, 0.016, out, dark), row(c, d, 0.15, out, dark)]] as const;
      for (const [up, low] of fine ? bands : bands.slice(1)) for (let k = 0; k < many; k++) { heap.triangle(low[k]!, low[k + 1]!, up[k + 1]!); heap.triangle(low[k]!, up[k + 1]!, up[k]!); }
    });
  }
  return heap;
}

/** Netz über die ganze Bank, `hidden` lässt Dreiecke weg, die niemand sieht */
function sheet(heap: Heap, [x0, x1, z0, z1]: readonly [number, number, number, number], step: number, height: (x: number, z: number) => number, look: (x: number, z: number, n: V3) => Skin, hidden: (at: readonly (readonly [number, number])[]) => boolean): void {
  const wide = Math.round((x1 - x0) / step), rows = Math.round((z1 - z0) / step), spot = (i: number, j: number) => [x0 + ((i + (j % 2 && i > 0 && i < wide ? 0.5 : 0)) * (x1 - x0)) / wide, z1 - (j * (z1 - z0)) / rows] as const, ids = new Map<number, number>(), e = 0.05;
  const corner = (i: number, j: number): number => {
    const key = j * (wide + 1) + i, old = ids.get(key);
    if (old !== undefined) return old;
    const [x, z] = spot(i, j), nx = (height(x - e, z) - height(x + e, z)) / (2 * e), nz = (height(x, z - e) - height(x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz), n: V3 = [nx / l, 1 / l, nz / l], id = heap.corner([x, height(x, z), z], n, look(x, z, n));
    ids.set(key, id);
    return id;
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < wide; i++) {
    const [a, b, c, d] = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]] as const;
    for (const t of j % 2 ? [[a, b, d], [a, d, c]] : [[a, b, c], [b, d, c]]) if (!hidden(t.map(([p, q]) => spot(p!, q!)))) heap.triangle(corner(...(t[0] as [number, number])), corner(...(t[1] as [number, number])), corner(...(t[2] as [number, number])));
  }
}
/** Asche, sichtbar nur, wo sie höher liegt als der Fels, und darunter der dunkle Grund der Fugen */
export function ash(kit: Kit, { all }: ReturnType<typeof blocks>): Heap {
  const { noise } = kit, heap = new Heap(), height = (x: number, z: number) => ashAt(noise, x, z), over = (x: number, z: number) => z < edgeAt(noise, x) - 0.05;
  const topAt = (x: number, z: number): number => { let near = Infinity, best: Block | undefined; for (const b of all) { const d = Math.hypot(b.mid[0] - x, b.mid[1] + z); if (d < near) { near = d; best = b; } } return best && near < 1.1 ? best.top(x, -z) : -1; };
  const look = (x: number, z: number, n: V3): Skin => { const f = noise(x * 1.1, z * 1.1, 71), sun = clamp(-n[2] * 4); return { tone: clamp(-0.62 + 0.5 * f + 0.35 * sun + 0.25 * (noise(x * 7, z * 7, 73) - 0.5), -1, 1), dirt: 0.1 + 0.25 * smooth(0.5, 0.75, noise(x * 3, z * 3, 79)) }; };
  const covered = (margin: number) => (at: readonly (readonly [number, number])[]) => at.some(([x, z]) => over(x, z)) || at.every(([x, z]) => height(x, z) < topAt(x, z) - margin);
  const [x0, x1] = REACH.x, front = 8.8, side = (z: number) => (z < 4 ? [-3, 15] : [-1.2, 13.2]) as [number, number];
  for (const [z0, z1] of [[REACH.z[0], 4], [4, front]] as const) {
    const [a, b] = side(z0);
    sheet(heap, [a, b, z0, z1], 0.145, height, look, covered(0.012));
    sheet(heap, [x0, a, z0, z1], 0.4, height, look, covered(0.05)); sheet(heap, [b, x1, z0, z1], 0.4, height, look, covered(0.05));
  }
  sheet(heap, [x0, x1, front, REACH.z[1]], 0.5, height, look, covered(0.05));
  sheet(heap, [x0, x1, REACH.z[0], REACH.z[1]], 0.6, (x, z) => base(noise, x, z) - 0.13, () => ({ tone: -1, dirt: 1 }), (at) => at.every(([x, z]) => over(x, z)));
  return heap;
}
/** Bruchwand unter der Kante. Von den Ansichten aus sieht man nur ihren oberen Rand. */
export function cliff(kit: Kit): Heap {
  const heap = new Heap(), { noise } = kit, many = 64, downs = [0.06, 0.7, 1.9, 3.6, 6.3], ids: number[][] = [];
  for (let i = 0; i <= many; i++) ids.push(downs.map((down, k) => { const x = REACH.x[0] + ((REACH.x[1] - REACH.x[0]) * i) / many, z = edgeAt(noise, x) + 0.12 - 0.12 * down + 0.5 * (noise(x * 0.9, down, 83) - 0.5) * Math.min(1, k); return heap.corner([x, k ? -down : base(noise, x, z) - down, z], [0, 0.12, -0.99], { tone: -0.8 + 0.5 * noise(x * 1.4, down * 2, 89), dirt: 0.3 }); }));
  for (let i = 0; i < many; i++) for (let k = 0; k < downs.length - 1; k++) { const [a, b, c, d] = [ids[i]![k]!, ids[i + 1]![k]!, ids[i]![k + 1]!, ids[i + 1]![k + 1]!]; heap.triangle(a, b, d); heap.triangle(a, d, c); }
  return heap;
}
