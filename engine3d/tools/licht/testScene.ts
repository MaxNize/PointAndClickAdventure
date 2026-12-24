// Nur für Tests: kleine Räume aus Dreiecken, ohne GLB.
import { BoxGeometry, IcosahedronGeometry, Matrix4, PlaneGeometry, type BufferGeometry } from "three";
import type { BakeRoom } from "./scene.ts";

export type Piece = { geometry: BufferGeometry; at?: [number, number, number]; /** Flächen nach innen */ inward?: boolean; albedo?: number };
export const box = (x: number, y: number, z: number, parts = 1) => new BoxGeometry(x, y, z, parts, parts, parts);
export const ball = (r: number) => new IcosahedronGeometry(r, 5);
export const floor = (size: number, parts: number) => new PlaneGeometry(size, size, parts, parts).applyMatrix4(new Matrix4().makeRotationX(-Math.PI / 2));

/** Ecken am selben Ort mit gleicher Richtung teilen sich eine Stützstelle, wie in scene.ts. */
export function testRoom(pieces: Piece[]): BakeRoom & { points: number[][] } {
  const tri: number[] = [], normal: number[] = [], albedo: number[] = [], knots: number[] = [], corners: number[] = [], known = new Map<string, number>(), points: number[][] = [];
  for (const { geometry, at = [0, 0, 0], inward = false, albedo: a = 0.5 } of pieces) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, P = g.getAttribute("position"), N = g.getAttribute("normal"), s = inward ? -1 : 1;
    for (let t = 0; t < P.count; t += 3) {
      albedo.push(a, a, a);
      for (const i of inward ? [t, t + 2, t + 1] : [t, t + 1, t + 2]) {
        const p = [P.getX(i) + at[0], P.getY(i) + at[1], P.getZ(i) + at[2]], n = [N.getX(i) * s, N.getY(i) * s, N.getZ(i) * s], key = [...p, ...n].map((v) => Math.round(v * 100)).join();
        tri.push(...p); normal.push(...n);
        if (!known.has(key)) { known.set(key, points.length); points.push([...p, ...n]); }
        knots.push(known.get(key)!); corners.push(known.get(key)!);
      }
    }
  }
  return {
    room: "test", receivers: [{ asset: "test", node: 0, prim: 0, offset: 0, vertices: points.length, instances: 1, single: false, first: 0, tris: tri.length / 9, flip: false, cut: false }], doors: [], lamps: {}, hashes: { test: "0" }, missing: [], tri: Float32Array.from(tri), normal: Float32Array.from(normal), lit: tri.length / 9,
    albedo: Float32Array.from(albedo), knots: Int32Array.from(knots), knotCount: points.length, corners: Int32Array.from(corners), slots: Int32Array.from(points, (_, i) => i), points,
  };
}
