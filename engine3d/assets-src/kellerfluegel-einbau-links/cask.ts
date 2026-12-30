// Fass aus Dauben mit Eisenreifen und Böden aus Brettern, stehend: Mitte der Standfläche im Ursprung. Ohne Inhalt, für den Kellerflügel.
import type { BufferGeometry } from "three";
import { finish, orient, type V2 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { edged, type Random, shard } from "./timber.ts";

export type Cask = { /** Halbmesser am Bauch */ r: number; h: number; seed: string; tone?: number; staves?: number };
const RAD = Math.PI / 180, ROWS = [0, 0.03, 0.2, 0.4, 0.6, 0.8, 0.97, 1] as const, WALL = 0.02;
/** Am Rand 84 % vom Bauch */
const swell = ({ r, h }: Cask, y: number): number => r * (1 - 0.16 * (2 * (y / h) - 1) ** 2);

/** Eine Daube: außen rund über drei Punkte, die Fugen gebrochen */
function stave(kit: Kit, c: Cask, i: number, count: number, random: Random): BufferGeometry {
  const step = 360 / count, a = i * step, half = step / 2 - 0.25, top = c.h - random() * 0.008, out = (random() - 0.5) * 0.003, section: V2[] = [[-1, 0.005], [-0.86, 0], [0, 0], [0.86, 0], [1, 0.005], [1, WALL], [-1, WALL]], n = section.length, points: number[] = [], index: number[] = [];
  for (const t of ROWS) for (const [u, d] of section) { const y = t * top, q = swell(c, y) + out - d, w = (a + u * half) * RAD; points.push(Math.sin(w) * q, y, Math.cos(w) * q); }
  for (let k = 0; k < ROWS.length - 1; k++) for (let j = 0; j < n; j++) { const p = k * n + j, q = k * n + ((j + 1) % n); index.push(p, q, q + n, p, q + n, p + n); }
  const last = (ROWS.length - 1) * n;
  for (let j = 1; j < n - 1; j++) index.push(0, j + 1, j, last, last + j, last + j + 1);
  const g = kit.uv(finish(orient({ points, index }), { crease: 40 }), "grain", { along: "y", offset: [random() * 7, random() * 5] });
  kit.paint(g, { tone: (c.tone ?? 0) + (random() - 0.5) * 0.35, wear: 0.05 });
  kit.paint(g, { tone: -0.8, dirt: 0.6, where: ([x, y, z]) => Math.max(0, 1 - y / 0.16) * (0.5 + kit.noise(x * 9, 0, z * 9)) });
  // Kopfkante abgestoßen und nass
  kit.paint(g, { wear: 1, where: ([x, y, z]) => (y > c.h - 0.03 ? 0.4 + 0.6 * kit.noise(x * 14, y, z * 14) : 0) });
  g.userData.painted = true;
  return g;
}
/** Boden aus fünf Brettern, `y` ist seine Oberseite. Nach unten schaut niemand. */
function lid(kit: Kit, c: Cask, y: number, random: Random): BufferGeometry[] {
  const r = swell(c, y) - WALL - 0.002, count = 5, wide = (2 * r) / count;
  return Array.from({ length: count }, (_, i) => {
    const x0 = -r + i * wide + 0.002, x1 = x0 + wide - 0.004, on = (x: number) => Math.sqrt(Math.max(0, r * r - x * x)), xs = Array.from({ length: 6 }, (_, k) => x0 + ((x1 - x0) * k) / 5);
    const outline = [...xs.map((x): V2 => [x, -on(x)]), ...[...xs].reverse().map((x): V2 => [x, on(x)])], sheet = kit.uv(kit.extrude(outline, { depth: 0.018, bevel: 0.003, segments: 1, rim: 0 }), "grain", { along: "y", offset: [random() * 5, random() * 5] });
    return kit.place(edged(kit, sheet, (c.tone ?? 0) - 0.05 + (random() - 0.5) * 0.3, 0.7), { at: [0, y - 0.018, 0], rotate: [-90, 0, 0] });
  });
}
/** Reif als Band mit einem Falz, folgt dem Bauch */
function hoop(kit: Kit, c: Cask, y: number, high: number): BufferGeometry {
  const near = swell(c, y - high / 2) + 0.0015, far = swell(c, y + high / 2) + 0.0015, t = 0.004;
  const g = kit.lathe([[near - 0.004, y - high / 2], [near + t, y - high / 2], [far + t, y + high / 2], [far - 0.004, y + high / 2]], { segments: 48, bevel: 0.0012, bevelSegments: 1 });
  kit.paint(g, { tone: -0.2, wear: 0.5 });
  kit.paint(g, { tone: -0.7, dirt: 0.5, where: ([x, , z]) => kit.noise(x * 9, y * 7, z * 9) * 1.6 - 0.7 });
  g.userData.painted = true;
  return g;
}
export function cask(kit: Kit, c: Cask): Goods {
  const random = kit.rng(c.seed), count = c.staves ?? 18, { h } = c, high = h * 0.05;
  const rivets = [0.07, 0.3, 0.7, 0.93].map((t, i) => { const a = 25 + i * 9, q = swell(c, h * t) + 0.007; return kit.place(kit.rivets([[0, 0, 0]], { radius: 0.007, segments: 8 }), { at: [Math.sin(a * RAD) * q, h * t, Math.cos(a * RAD) * q], rotate: [0, a, 0] }); });
  return {
    "holz-dunkel": [...Array.from({ length: count }, (_, i) => stave(kit, c, i, count, random)), ...lid(kit, c, h - 0.028, random)],
    "eisen-matt": [...[0.07, 0.3, 0.7, 0.93].map((t) => hoop(kit, c, h * t, high)), ...rivets],
  };
}
/** Putz und Ziegel auf einem Haufen: `at` Mitte, `r` Halbmesser in x und z, `high` Höhe in der Mitte */
export function rubble(kit: Kit, seed: string, { at: [cx, cz], r: [rx, rz], high, count }: { at: V2; r: V2; high: number; count: number }): Goods {
  const random = kit.rng(seed), lime: BufferGeometry[] = [], bricks: BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const a = i * 137.5 * RAD, t = Math.sqrt((i + 0.5) / count), y = high * (1 - t) ** 0.8, spot = { at: [cx + Math.cos(a) * rx * t, y + 0.02, cz + Math.sin(a) * rz * t] as const, rotate: [(random() - 0.5) * 70, random() * 360, (random() - 0.5) * 70] as const };
    const put = (g: BufferGeometry) => { const from = kit.place(g, { at: [...spot.at], rotate: [...spot.rotate] }); from.userData = { ...g.userData }; return from; };
    if (i % 4 === 1) bricks.push(put(edged(kit, kit.bevelBox(0.12 + random() * 0.12, 0.066, 0.115, { bevel: 0.006, segments: 1, rim: 0 }), -0.5 + random() * 0.4)));
    else lime.push(put(edged(kit, shard(kit, 0.05 + random() * 0.09 * (1.3 - t), 0.016 + random() * 0.03, random), 0.2 + random() * 0.6, 0.6)));
  }
  return { putz: lime, ziegel: bricks };
}
