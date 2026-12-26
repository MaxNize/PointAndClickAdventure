// Boden des Lehrgangs: große Steinplatten, in der Mitte und vor jeder Schwelle ausgetreten, darin die Mittagslinie aus Messing mit
// drei Jahreszeichen (Blatt, Kristall, Blüte). Auf ihnen kreuzt der Schatten des Fensterkreuzes die Linie.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { slab } from "../lehrsaal-huelle/slab.ts";
import { APRON, DOORS, GUTTA, LINE, markOf, NOON, ROOM, type Season } from "./measures.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);
const SILLS = [...DOORS.back, GUTTA.x];
/** Wo seit Jahrhunderten gegangen wird: längs durch die Mitte und vor den Schwellen */
const trodden = (x: number, z: number): number => Math.max(near(z - 1.55 - 0.18 * Math.sin(x * 0.9), 0.95) ** 0.7, ...SILLS.map((s) => near(Math.hypot((x - s) * 0.9, (z - 0.25) * 0.8), 0.75)), near(Math.hypot(x - 0.2, z - DOORS.left), 0.8));

const ROWS = [-0.12, 0.42, 1.04, 1.6, 2.02, 2.58, 3.14, 3.74, 4.4, 5.05, APRON];
export function flags(kit: Kit): BufferGeometry[] {
  const random = kit.rng("platten-lehrgang"), out: BufferGeometry[] = [], { noise } = kit;
  for (const [row, z0] of ROWS.slice(0, -1).entries()) {
    const deep = ROWS[row + 1] - z0;
    for (let x = -0.45 - random() * 0.5; x < ROOM.w + 0.1;) {
      const w = Math.min(0.62 + random() * 0.62, ROOM.w + 0.6 - x), tone = -0.42 + random() * 0.5, tilt = () => (random() - 0.5) * 0.22;
      const flat = kit.place(slab(kit, w - 0.009, deep - 0.009, 0.05, { bevel: 0.007, rows: 2 }), { rotate: [-90, 0, 0] });
      const g = kit.place(kit.refine(flat, z0 < 3.2 ? 0.2 : 0.45), { at: [x + w / 2, -0.026 - random() * 0.003, z0 + deep / 2], rotate: [tilt(), 0, tilt()] });
      kit.paint(g, { tone, wear: 0.1 });
      kit.paint(g, { tone: tone * 0.4 + 0.42, wear: 0.4, where: ([u, , v]) => trodden(u, v) * (0.4 + 0.75 * noise(u * 2.3, 2, v * 2.9)) });
      kit.paint(g, { tone: -0.9, dirt: 0.35, where: ([u, , v]) => Math.max(0, noise(u * 0.9, 6, v * 1.3) - 0.56) * 2.6 });
      kit.paint(g, { dirt: 0.6, tone: -0.8, where: ([u, , v]) => Math.max(near(v, 0.32), near(v - ROOM.d, 0.3), near(u, 0.25), near(ROOM.w - u, 0.25)) * (1 - trodden(u, v)) });
      out.push(own(kit.deform(g, (p) => { if (p.y > -0.02) p.y -= 0.011 * trodden(p.x, p.z); })));
      x += w;
    }
  }
  return out;
}

const flat = (kit: Kit, points: readonly V3[], w: number): BufferGeometry => kit.tube(points as V3[], 0.004, { profile: [[-w, -0.0035], [w, -0.0035], [w, 0.0025], [-w, 0.0025]], normal: [0, 1, 0] });
type Path = V2[];
const ring = (r: number, n: number, f: (i: number) => number = () => 1): Path => Array.from({ length: n + 1 }, (_, i): V2 => { const a = (2 * Math.PI * i) / n + Math.PI / 2; return [Math.cos(a) * r * f(i % n), Math.sin(a) * r * f(i % n)]; });
/** Zeichen im Einheitskreis, `v` zeigt zum Fenster */
const SIGN: Record<Season, Path[]> = {
  herbst: [[[0, -1], [0, 0.95]], [[0, 0.95], [0.42, 0.5], [0.5, 0], [0.3, -0.42], [0, -0.62], [-0.3, -0.42], [-0.5, 0], [-0.42, 0.5], [0, 0.95]], ...[-0.3, 0.05, 0.4].flatMap((y): Path[] => [[[0, y], [0.36, y + 0.24]], [[0, y], [-0.36, y + 0.24]]])],
  winter: [0, 60, 120, 180, 240, 300].flatMap((deg): Path[] => { const a = (deg * Math.PI) / 180, on = (r: number, t = 0): V2 => [Math.sin(a + t) * r * 0.8, Math.cos(a + t) * r]; return [[[0, 0], on(1)], [on(0.8, 0.28), on(0.56), on(0.8, -0.28)]]; }),
  fruehling: [...[0, 72, 144, 216, 288].map((deg): Path => { const a = (deg * Math.PI) / 180, on = (r: number, t: number): V2 => [Math.sin(a + t) * r * 0.85, Math.cos(a + t) * r]; return [on(0.24, 0), on(0.62, 0.36), on(0.95, 0.2), on(0.86, 0), on(0.95, -0.2), on(0.62, -0.36), on(0.24, 0)]; }), ring(0.2, 12)],
};
/** Dunkle Platte mit Messingrand, darin das Zeichen, darüber der Querstrich, den der Schatten des Querholzes trifft */
function mark(kit: Kit, season: Season): { brass: BufferGeometry[]; slate: BufferGeometry } {
  const x = markOf(season), [w, d] = LINE.plate, z = LINE.z, oval = (k: number): V3[] => ring(1, 40).map(([u, v]) => [x + (u * w * k) / 2, 0, z + (v * d * k) / 2]);
  const slate = kit.place(kit.extrude(ring(1, 40).slice(0, -1).map(([u, v]): V2 => [(u * w) / 2, (v * d) / 2]), { depth: 0.03, bevel: 0.002, segments: 1, rim: 0 }), { at: [x, -0.0285, z], rotate: [-90, 0, 0] });
  const glyph = SIGN[season].map((path) => flat(kit, path.map(([u, v]): V3 => [x + v * w * 0.33, 0.0008, z + u * d * 0.33]), 0.0075));
  const cross = [-1, 1].map((s) => flat(kit, [[x, 0, z + s * (d / 2 + 0.01)], [x, 0, z + s * 0.93]], 0.01));
  return { slate: own(kit.paint(slate, { tone: -1, dirt: 0.2 })), brass: [flat(kit, oval(1), 0.013), ...glyph, ...cross] };
}
export function noonLine(kit: Kit): { brass: BufferGeometry; slate: BufferGeometry[] } {
  const seasons = Object.keys(NOON) as Season[], marks = seasons.map((s) => mark(kit, s)), stops = seasons.map(markOf).sort((a, b) => a - b), half = LINE.plate[0] / 2;
  const runs = [LINE.from, ...stops.flatMap((x) => [x - half, x + half]), LINE.to], band: BufferGeometry[] = [];
  for (let i = 0; i < runs.length; i += 2) band.push(flat(kit, [[runs[i], 0, LINE.z], [runs[i + 1], 0, LINE.z]], LINE.w / 2));
  // Wochenstriche: enger zum Fenster hin, so wie der Schatten mit steigender Sonne langsamer wandert
  const weeks = Array.from({ length: 53 }, (_, i) => 12.4 - 38 / Math.max(3, i * 0.9 + 3)).filter((x) => x > LINE.from && x < LINE.to && stops.every((s) => Math.abs(s - x) > half + 0.05));
  const ticks = weeks.map((x, i) => { const l = i % 4 ? 0.05 : 0.1; return flat(kit, [[x, 0, LINE.z - l - 0.03], [x, 0, LINE.z + l + 0.03]], 0.005); });
  const brass = kit.paint(kit.merge(...band, ...ticks, ...marks.flatMap((m) => m.brass)), { wear: 0.55, dirt: 0.1 });
  return { brass: own(kit.paint(brass, { wear: 1, where: ([x, , z]) => trodden(x, z) * 0.8 })), slate: marks.map((m) => m.slate) };
}
