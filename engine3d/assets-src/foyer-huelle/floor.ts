// Boden: Mosaik in Ringen um den Brunnen. Jedes Stück wird am Kreis der Wand und an der Treppe beschnitten.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { FOUNTAIN, MIDDLE, RADIUS, STAIR } from "./plan.ts";
import { range } from "./surface.ts";

type HalfPlane = (p: V2) => number;
/** Schneidet ein konvexes Vieleck an Halbebenen, positiv bleibt. */
const clip = (polygon: V2[], planes: HalfPlane[]): V2[] => planes.reduce<V2[]>((p, keep) => p.flatMap((a, i) => {
  const b = p[(i + 1) % p.length], [da, db] = [keep(a), keep(b)], cross = (): V2 => { const t = da / (da - db); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  return da >= 0 ? (db >= 0 ? [a] : [a, cross()]) : db >= 0 ? [cross()] : [];
}), polygon);

const WALL: HalfPlane[] = range(60).map((i) => { const a = (i * Math.PI) / 30; return ([x, z]) => RADIUS + 0.06 - (x - MIDDLE[0]) * Math.sin(a) + (z - MIDDLE[1]) * Math.cos(a); });
const left = MIDDLE[0] - STAIR.half, right = MIDDLE[0] + STAIR.half;
/** Halle bis zur ersten Stufe, dazu die Flächen links und rechts der Treppe. */
const REGIONS: HalfPlane[][] = [[([, z]) => STAIR.z - z], [([, z]) => z - STAIR.z, ([x]) => left - x], [([, z]) => z - STAIR.z, ([x]) => x - right]];

type Piece = { polygon: V2[]; uv: (p: V2) => V2; tone: number; y?: number };
const polar = (r: number, turn: number): V2 => [FOUNTAIN.x + r * Math.sin(turn * 2 * Math.PI), FOUNTAIN.z - r * Math.cos(turn * 2 * Math.PI)];

function lay(kit: Kit, pieces: Piece[]): BufferGeometry {
  return kit.merge(pieces.flatMap(({ polygon, uv, tone, y = 0 }) => REGIONS.flatMap((region) => {
    const p = clip(clip(polygon, region), WALL).filter(([x, z], i, all) => { const [u, w] = all[(i + 1) % all.length]; return Math.hypot(x - u, z - w) > 1e-4; });
    if (p.length < 3) return [];
    const area = p.reduce((s, [x, z], i) => { const [u, w] = p[(i + 1) % p.length]; return s + x * w - u * z; }, 0), ring = area < 0 ? p : [...p].reverse(), index = range(ring.length - 2).flatMap((i) => [0, i + 1, i + 2]);
    return [kit.paint(finish({ points: ring.flatMap(([x, z]): V3 => [x, y, z]), index, uv: index.flatMap((i) => [...uv(ring[i])]) }), { tone })];
  })));
}

const SEGMENTS = 72;
/** Ring aus Steinen: `count` rundum, `rows` nach außen, `size` = Kantenlänge im Material. */
function ring(from: number, to: number, tone: number, size: number, count: number, rows: number): Piece[] {
  return range(SEGMENTS).map((i) => {
    const a = i / SEGMENTS, b = (i + 1) / SEGMENTS, middle = (a + b) / 2;
    const uv = ([x, z]: V2): V2 => { let t = Math.atan2(x - FOUNTAIN.x, FOUNTAIN.z - z) / (2 * Math.PI); t += Math.round(middle - t); return [t * count * size, ((Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) - from) / (to - from)) * rows * size]; };
    return { polygon: [polar(from, a), polar(to, a), polar(to, b), polar(from, b)], uv, tone };
  });
}
const mosaic = (from: number, to: number, tone: number): Piece[] => { const tile = 0.036, rows = Math.max(1, Math.round((to - from) / tile)); return ring(from, to, tone, tile, Math.round((Math.PI * (from + to)) / tile), rows); };
const plain = ([x, z]: V2): V2 => [x, z];

/** Zacken im Kreis: `count` Dreiecke zwischen zwei Radien, Spitze außen, dazu die Zwickel dazwischen. */
function rays(from: number, to: number, count: number, tones: V2): Piece[] {
  return range(count).flatMap((i): Piece[] => {
    const a = i / count, m = (i + 0.5) / count, b = (i + 1) / count;
    return [{ polygon: [polar(from, a), polar(to, m), polar(from, b)], uv: plain, tone: tones[0] }, { polygon: [polar(from, b), polar(to, m), polar(to, b), polar(to, (i + 1.5) / count)], uv: plain, tone: tones[1] }];
  });
}
const lozenges = (r: number, half: number, count: number, tone: number): Piece[] => range(count).map((i) => { const c = (i + 0.5) / count, w = half / r / (2 * Math.PI); return { polygon: [polar(r - half, c), polar(r, c - w), polar(r + half, c), polar(r, c + w)], uv: plain, tone, y: 0.0016 }; });

export function buildFloor(kit: Kit) {
  const small = lay(kit, [
    ...mosaic(0.94, 1.14, -0.75), ...mosaic(1.14, 1.21, 0.75), ...rays(1.21, 1.92, 24, [0.42, -0.42]), ...mosaic(1.92, 2, 0.75), ...mosaic(2, 2.3, -0.72), ...lozenges(2.15, 0.1, 36, 0.62), ...mosaic(2.3, 2.37, 0.68),
    ...mosaic(3.83, 3.9, 0.68), ...mosaic(3.9, 4.22, -0.68), ...lozenges(4.06, 0.11, 60, 0.5), ...mosaic(4.22, 4.29, 0.62),
  ]);
  return {
    small, checker: lay(kit, ring(2.37, 3.83, 0.12, 0.4, 36, 3)),
    // Große Platten, jede ein wenig anders: das Mosaik des Materials, nur größer gelegt
    slabs: lay(kit, ring(4.29, 7.74, -0.24, 0.09, 54, 6)),
  };
}
