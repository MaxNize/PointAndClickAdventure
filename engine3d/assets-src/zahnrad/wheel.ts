// Ein Rad, zwei Zustände: Zahnrad und geöltes Zahnrad sind dieselbe Geometrie wie `lagerrad` in der Siegelpresse (`LOOSE`).
// Es steht auf einem Zahn, Achse Z, ein Zahn genau oben wie im Icon.
import type { BufferGeometry } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { LOOSE } from "../siegelpresse/layout.ts";

/** Außenradius und Höhe der Achse über der Standfläche. */
export const TIP = LOOSE.module * (LOOSE.teeth / 2 + LOOSE.height!);
export const FACE = LOOSE.width / 2, HUB = { radius: 0.052, face: (LOOSE.width + 0.008) / 2 } as const, WEB = { face: (LOOSE.width * 0.55) / 2, inner: 0.052, outer: 0.083 } as const;

/** Rad mit eingegossener Zähnezahl, dazu die feine gedrehte Linie auf der Nabe. */
export function wheel(kit: Kit): BufferGeometry {
  const g = kit.gear({ ...LOOSE, web: 0.55, hub: [HUB.radius, HUB.face * 2], rim: 0.75, bevel: 0.0022, flank: 2 });
  const mark = kit.place(kit.text7("Z 12", { height: 0.013, depth: 0.0022, weight: 0.17, bevel: 0 }), { at: [0, 0.0605, WEB.face - 0.0004] });
  return kit.place(kit.merge(g, mark), { at: [0, TIP, 0] });
}

/** Nase aus dickem Öl auf einer Fläche mit Blick nach +Z: schmal oben, unten der Tropfen. */
export function run(kit: Kit, points: readonly V3[], width: number): BufferGeometry {
  return kit.tube(points, 0, { profile: kit.circle(1, 6).map(([x, y]): V2 => [x * width * 0.5, y * width * 0.26]), normal: [0, 0, 1], bend: 0.006, bendSegments: 1, taper: (t) => (t < 0.55 ? 0.55 + 0.25 * Math.sin(t * 9) : t < 0.92 ? 0.6 + (t - 0.55) * 1.5 : 0.95) });
}
