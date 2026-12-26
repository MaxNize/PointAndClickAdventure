// Täler zwischen den Falten. Die Verdeckung der Figur (kit/import/occlusion.ts) rechnet mit Strahlen über eine Handbreit und sieht flache
// Falten kaum. Hier zählt die Fläche im Umkreis eines Fingers: Liegt sie ringsum höher als die Stelle selbst, ist dort ein Tal.
import type { SourcePart } from "../kit/import/read.ts";
import { smooth } from "../kit/figur/shape.ts";

/** Offenheit je Punkt, 1 auf Rücken und ruhiger Fläche, bis `1 - deep` im Tal */
export function hollows({ position, normal }: SourcePart, deep: number, reach = 0.013): Float32Array {
  const count = position.length / 3, cells = new Map<string, number[]>(), cell = (v: number) => Math.floor(v / reach), out = new Float32Array(count).fill(1);
  for (let i = 0; i < count; i++) { const key = `${cell(position[i * 3]!)}_${cell(position[i * 3 + 1]!)}_${cell(position[i * 3 + 2]!)}`, list = cells.get(key); if (list) list.push(i); else cells.set(key, [i]); }
  for (let i = 0; i < count; i++) {
    const [x, y, z] = position.subarray(i * 3, i * 3 + 3) as unknown as [number, number, number], [nx, ny, nz] = normal.subarray(i * 3, i * 3 + 3) as unknown as [number, number, number];
    let high = 0, all = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const k of cells.get(`${cell(x) + a}_${cell(y) + b}_${cell(z) + c}`) ?? []) {
      const dx = position[k * 3]! - x, dy = position[k * 3 + 1]! - y, dz = position[k * 3 + 2]! - z, far = Math.hypot(dx, dy, dz);
      // Nur dieselbe Seite des Stoffs zählt, nicht das Futter oder das andere Bein
      if (far > reach || normal[k * 3]! * nx + normal[k * 3 + 1]! * ny + normal[k * 3 + 2]! * nz < 0.2) continue;
      const share = 1 - far / reach; high += (dx * nx + dy * ny + dz * nz) * share; all += share;
    }
    out[i] = 1 - deep * smooth(0, 0.11, high / Math.max(1e-6, all) / reach);
  }
  return out;
}
