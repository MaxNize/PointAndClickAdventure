// Schnee auf allem, was oben flach ist: Polster mit weicher Vorderkante, wie auf der Mauer vor den Toren (tore-schnee/caps.ts)
import type { BufferGeometry } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { smooth } from "../tore-schnee/drift.ts";
import type { V2 } from "../kit/solid.ts";
import { ease } from "./plan.ts";

/** Polster auf einem Streifen: x von bis, Unterkante y, z von bis, Dicke. `step`: Länge eines Abschnitts */
export function pillow(kit: Kit, [x0, x1]: V2, y: number, [z0, z1]: V2, thick: number, step = 0.12): BufferGeometry {
  const n = Math.max(6, Math.round((x1 - x0) / step)), m = 6, points: V3[] = [], index: number[] = [], long = x1 - x0;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x0 + long * t, end = Math.sqrt(ease(0, 0.1 / long + 0.02, t) * ease(1, 0.98 - 0.1 / long, t)), high = thick * end * (0.75 + 0.5 * kit.noise(x * 1.7, y * 3, 2, 4));
    for (let k = 0; k <= m; k++) {
      const a = Math.PI * (1 - k / m), lip = Math.cos(a) > 0 ? 0.92 + 0.2 * kit.noise(x * 4, y, 7, 5) : 1;
      points.push([x, y + high * Math.sin(a) ** 0.6 - 0.004, (z0 + z1) / 2 + ((z1 - z0) / 2) * Math.cos(a) * lip]);
    }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const p = i * (m + 1) + k; index.push(p, p + 1, p + m + 2, p, p + m + 2, p + m + 1); }
  return smooth(points, points.flatMap(() => [1, 0, 0.5, 0.5]), index);
}
/** Kappe auf einer Kugel oder einem Kegel: `r` Radius, `drop` wie weit sie über die Mitte hinunterreicht */
export function bonnet(kit: Kit, [x, y, z]: V3, r: number, high: number, drop: number): BufferGeometry {
  const n = 20, m = 6, points: V3[] = [], index: number[] = [];
  for (let k = 0; k <= m; k++) for (let i = 0; i < n; i++) {
    const a = -(i / n) * 2 * Math.PI, t = k / m, wide = r * Math.cos((t * Math.PI) / 2) ** 0.8, edge = k ? 0 : drop * (0.5 + kit.noise(Math.cos(a) * 1.5 + 3, Math.sin(a) * 1.5, 1, 6));
    points.push([x + Math.cos(a) * wide, y + high * Math.sin((t * Math.PI) / 2) - edge, z + Math.sin(a) * wide]);
  }
  for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = k * n; index.push(p + i, p + j, p + n + j, p + i, p + n + j, p + n + i); }
  return smooth(points, points.flatMap(() => [1, 0, 0.5, 0.5]), index);
}
