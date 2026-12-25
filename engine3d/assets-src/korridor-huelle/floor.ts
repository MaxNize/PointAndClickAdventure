// Der polierte Boden: Fliesen übereck im Gang, eine dunkle Schwelle zwischen den Säulen, davor größere Fliesen. Er bleibt
// ganz eben, denn das Spiegelbild rechnet mit einer Ebene. Die ausgetretene Mitte ist nur gemalt: blanker und heller.
import type { BufferGeometry, Mesh } from "three";
import { SIGNS } from "../fenster-rund/signs.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { BAND, COLUMN, DOOR, FRONT, type Metal, METALS, PILLAR, ROOM } from "./measures.ts";

type Area = readonly [x0: number, x1: number, z0: number, z1: number];
const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);
const turned = ([x, z]: V2): V2 => [(x + z) * Math.SQRT1_2, (z - x) * Math.SQRT1_2];
const straight = (p: V2): V2 => p;

/** Ebenes Feld im Raster, damit gemalte Spuren weich auslaufen */
function field([x0, x1, z0, z1]: Area, step: number, uv: (p: V2) => V2): BufferGeometry {
  const nx = Math.max(1, Math.ceil((x1 - x0) / step)), nz = Math.max(1, Math.ceil((z1 - z0) / step)), points: number[] = [], index: number[] = [], spot: V2[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const p: V2 = [x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz]; spot.push(p); points.push(p[0], 0, p[1]); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; index.push(a, b, b + 1, a, b + 1, a + 1); }
  return finish({ points, index, uv: index.flatMap((i) => uv(spot[i])) });
}

/** Weg von Tür zu Tür, in der Mitte weiter von der Wand. Dazu die Stellen, an denen man zum Fenster tritt. */
const pathAt = (x: number) => DOOR.z + 0.62 * Math.sin((Math.PI * (x - ROOM.left)) / (ROOM.right - ROOM.left)) ** 0.6;
const trodden = ([x, z]: V2) => Math.max(near(z - pathAt(x), 0.95), ...[4.05, 6.02, 7.98, 9.95].map((w) => near(Math.hypot(x - w, (z - 0.75) * 0.8), 0.55) * 0.7));

function weather(kit: Kit, g: BufferGeometry, tone: number): BufferGeometry {
  const { noise } = kit;
  kit.paint(g, { tone });
  kit.paint(g, { tone: tone + 0.34, wear: 0.55, where: ([x, , z]) => trodden([x, z]) ** 0.7 * (0.45 + 0.75 * noise(x * 2.1, 3, z * 2.6)) });
  kit.paint(g, { tone: tone - 0.35, where: ([x, , z]) => Math.max(0, noise(x * 0.7, 7, z * 0.9) - 0.52) * 2.4 });
  kit.paint(g, { dirt: 0.55, tone: tone - 0.4, where: ([x, , z]) => Math.max(near(z, 0.42), near(x - ROOM.left, 0.4), near(ROOM.right - x, 0.4)) * (near(z - DOOR.z, 0.8) > 0.2 ? 0.25 : 1) });
  g.userData.painted = true;
  return g;
}

export function floor(kit: Kit): Mesh[] {
  const { left: a, right: b } = ROOM, L = a - 0.05, W = b + 0.05;
  const lay = (areas: readonly Area[], tile: number, tone: number, step: number, uv = straight): Mesh => {
    const mesh = kit.mesh(weather(kit, kit.merge(areas.map((area) => field(area, step, uv))), tone), "fliese", { castShadow: false });
    mesh.userData.tile = tile;
    return mesh;
  };
  const sill: Area[] = [[a - 0.4, L, DOOR.z - DOOR.half, DOOR.z + DOOR.half], [W, b + 0.4, DOOR.z - DOOR.half, DOOR.z + DOOR.half]];
  return [
    lay([[L, W, 0.5, BAND.from - 0.108]], 0.42, 0.55, 0.13, turned),
    lay([[L, W, BAND.to + 0.108, FRONT + 0.2]], 0.63, 0.35, 0.3, turned),
    lay([[L, W, -0.12, 0.392], [L, W, BAND.from, BAND.to], ...sill], 0.32, -0.72, 0.2),
    lay([[L, W, 0.392, 0.5], [L, W, BAND.from - 0.108, BAND.from], [L, W, BAND.to, BAND.to + 0.108]], 0.036, 0.2, 0.3),
  ];
}

/** Messing im dunklen Band: zwei Linien von Säule zu Säule, vor jedem Pfeiler das Zeichen seines Metalls, dazwischen Jahresstriche */
export function inlays(kit: Kit): BufferGeometry {
  const y = 0.0016, flat = (points: V3[], w: number) => kit.tube(points, 0.004, { profile: [[-w, -0.002], [w, -0.002], [w, 0.002], [-w, 0.002]], normal: [0, 1, 0] });
  const line = (z: number) => flat([[COLUMN.x[0] + 0.25, y, z], [COLUMN.x[1] - 0.25, y, z]], 0.007), middle = (BAND.from + BAND.to) / 2;
  const glyph = (metal: Metal, x: number) => SIGNS[metal].map((path) => flat(path.map(([u, v]): V3 => [x + u * 0.36, y, middle - v * 0.44]), 0.013));
  const years = PILLAR.x.slice(1).flatMap((x) => Array.from({ length: 24 }, (_, i) => { const at = x - 1.97 + 0.42 + i * 0.049, long = i % 4 ? 0.035 : 0.07; return flat([[at, y, middle - long], [at, y, middle + long]], 0.004); }));
  return kit.paint(kit.merge(line(BAND.from + 0.05), line(BAND.to - 0.05), ...METALS.wall.flatMap((m, i) => glyph(m, PILLAR.x[i])), ...years), { wear: 0.5, dirt: 0.12 });
}
