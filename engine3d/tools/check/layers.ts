// Dreiecke nach Höhe sortiert, und wo eine waagerechte Linie sie trifft. Für Stoffprüfungen: Von der Körpermitte nach außen.
import type { Vector3 } from "three";

/** Höhe eines Streifens in Metern. Das Ergebnis hängt nicht davon ab, nur die Zeit: Je flacher, desto weniger Dreiecke je Strahl. */
const BIN = 0.005;
/** Je Höhenstreifen die Dreiecke, neun Zahlen je Dreieck */
export type Layers = ReadonlyMap<number, number[]>;

export function layersOf(parts: readonly { faces: readonly number[]; at: Float64Array }[]): Layers {
  const bins = new Map<number, number[]>();
  for (const { faces, at } of parts) for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i] * 3, faces[i + 1] * 3, faces[i + 2] * 3], low = Math.floor(Math.min(at[a + 1], at[b + 1], at[c + 1]) / BIN), high = Math.floor(Math.max(at[a + 1], at[b + 1], at[c + 1]) / BIN);
    for (let k = low; k <= high; k++) { const list = bins.get(k) ?? bins.set(k, []).get(k)!; list.push(at[a], at[a + 1], at[a + 2], at[b], at[b + 1], at[b + 2], at[c], at[c + 1], at[c + 2]); }
  }
  return bins;
}

/** Anteile von `ray`, bei denen es Dreiecke trifft. `ray` ist waagerecht. */
function* hits(layers: Layers, from: Vector3, ray: Vector3): Generator<number> {
  const list = layers.get(Math.floor(from.y / BIN));
  if (!list) return;
  const { x: ox, y: oy, z: oz } = from, { x: rx, z: rz } = ray;
  for (let i = 0; i < list.length; i += 9) {
    const ax = list[i], ay = list[i + 1], az = list[i + 2], ux = list[i + 3] - ax, uy = list[i + 4] - ay, uz = list[i + 5] - az, vx = list[i + 6] - ax, vy = list[i + 7] - ay, vz = list[i + 8] - az;
    // Möller-Trumbore mit ray.y = 0
    const hx = -rz * vy, hy = rz * vx - rx * vz, hz = rx * vy, d = ux * hx + uy * hy + uz * hz;
    if (Math.abs(d) < 1e-12) continue;
    const sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * hx + sy * hy + sz * hz) / d;
    if (u < 0 || u > 1) continue;
    const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (rx * qx + rz * qz) / d;
    if (v < 0 || u + v > 1) continue;
    const t = (vx * qx + vy * qy + vz * qz) / d;
    if (t > 0) yield t;
  }
}

/** Erste Schicht von innen, ohne Treffer unendlich */
export function firstHit(layers: Layers, from: Vector3, ray: Vector3): number { let t = Infinity; for (const h of hits(layers, from, ray)) t = Math.min(t, h); return t; }
/** Äußerste Schicht, ohne Treffer null */
export function lastHit(layers: Layers, from: Vector3, ray: Vector3): number { let t = 0; for (const h of hits(layers, from, ray)) t = Math.max(t, h); return t; }
