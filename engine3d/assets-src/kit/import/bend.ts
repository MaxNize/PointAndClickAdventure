// Punkte eines Teils in einer Haltung des Skeletts. Rechnet nur, kennt kein Bild.
import type { SourcePart } from "./read.ts";

/** Matrizen aller Gelenke hintereinander, 16 Werte je Gelenk */
export type Pose = Float64Array;
/** So viel von einem Teil, wie das Biegen braucht. */
export type Points = Pick<SourcePart, "position" | "normal" | "joint" | "weight">;

/** Punkte eines Teils in dieser Haltung. `normals`: Normalen mitdrehen statt Punkte bewegen. */
export function bend(part: Points, pose: Pose, normals = false): Float64Array {
  const from = normals ? part.normal : part.position, { joint, weight } = part, count = from.length / 3, out = new Float64Array(from.length), w1 = normals ? 0 : 1;
  for (let i = 0; i < count; i++) {
    const x = from[i * 3], y = from[i * 3 + 1], z = from[i * 3 + 2];
    let a = 0, b = 0, c = 0;
    for (let k = 0; k < 4; k++) {
      const w = weight[i * 4 + k];
      if (!w) continue;
      const m = joint[i * 4 + k] * 16;
      a += w * (pose[m] * x + pose[m + 4] * y + pose[m + 8] * z + pose[m + 12] * w1);
      b += w * (pose[m + 1] * x + pose[m + 5] * y + pose[m + 9] * z + pose[m + 13] * w1);
      c += w * (pose[m + 2] * x + pose[m + 6] * y + pose[m + 10] * z + pose[m + 14] * w1);
    }
    if (normals) { const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l; }
    out[i * 3] = a; out[i * 3 + 1] = b; out[i * 3 + 2] = c;
  }
  return out;
}
