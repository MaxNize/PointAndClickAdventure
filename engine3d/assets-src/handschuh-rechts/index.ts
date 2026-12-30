// Gegenstand „Rechter Handschuh“ (Kapitel 3): von Regina von Hand gestrickter Fäustling, schief zur Fingerspitze hin. Jede Masche ist ein V aus
// Wolle, das Bündchen gerippt, am Rand hängt der Faden. Handrücken nach +Z, Finger nach oben, also Daumen bei −X. Ursprung unten in der Mitte.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { finish, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

type Tube = { /** Mitte, halbe Breite und halbe Tiefe an der Stelle t von 0 bis 1 */ at: (t: number) => { mid: V3; a: number; b: number; up: V3 }; around: number; rows: number };
const smooth = (t: number) => t * t * (3 - 2 * t), round = (t: number, from: number) => (t < from ? 1 : Math.sqrt(Math.max(0.0001, 1 - ((t - from) / (1 - from)) ** 2)));
const LEAN = 0.016;
const HAND: Tube = { around: 30, rows: 25, at: (t) => ({ mid: [LEAN * smooth(t) - 0.004 * Math.sin(t * 5), 0.045 + 0.15 * t, 0.002 * Math.sin(t * 6)], a: (0.036 + 0.009 * Math.sin(Math.min(1, t * 1.7) * 1.57)) * round(t, 0.6), b: (0.0135 + 0.002 * Math.sin(t * 3)) * round(t, 0.66), up: [0, 1, 0] }) };
const THUMB: Tube = { around: 13, rows: 11, at: (t) => ({ mid: [-0.032 - 0.036 * t, 0.083 + 0.05 * t, 0.003], a: 0.0145 * round(t, 0.5), b: 0.0115 * round(t, 0.5), up: [-0.5, 0.86, 0] }) };

function point({ at }: Tube, u: number, t: number, out: number): V3 {
  const { mid, a, b, up } = at(Math.min(1, Math.max(0, t))), ang = u * Math.PI * 2, c = Math.cos(ang) * (a + out), s = Math.sin(ang) * (b + out);
  return [mid[0] + c * up[1], mid[1] - c * up[0], mid[2] + s];
}
/** Glatter Kern unter den Maschen, damit nichts durchscheint */
function core(tube: Tube, sink: number): BufferGeometry {
  const points: number[] = [], index: number[] = [], n = 26, m = 14;
  for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) points.push(...point(tube, i / n, j / m, sink));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n); index.push(a, a + n, b + n, a, b + n, b); }
  return finish({ points, index }, { crease: 80 });
}
/** Glatt rechts: Jede Masche greift in die darunter. `skew` lässt Reihen wandern, wie bei jemandem, der es zum zweiten Mal macht. */
function stitches(kit: Kit, tube: Tube, seed: string, thick: number): BufferGeometry[] {
  const random = kit.rng(seed), out: BufferGeometry[] = [];
  for (let j = 0; j < tube.rows; j++) for (let i = 0; i < tube.around; i++) {
    const w = 0.5 / tube.around, h = 1 / tube.rows, u = (i + (random() - 0.5) * 0.12) / tube.around, t = (j + (random() - 0.5) * 0.12) * h, loose = 0.0005 * random();
    out.push(kit.paint(kit.tube([point(tube, u - w, t + h * 1.2, -0.0006), point(tube, u, t, 0.0014 + loose), point(tube, u + w, t + h * 1.2, -0.0006)], thick, { radial: 4, bend: 0 }), { tone: 0.55 + 0.35 * random(), dirt: 0.05 }));
  }
  return out;
}
/** Bündchen: senkrechte Rippen, oben und unten umgelegt */
const cuff = (kit: Kit): BufferGeometry[] => Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), high = 0.05 + 0.0025 * Math.sin(i * 1.9); return kit.paint(kit.tube([[x * 0.031, 0.0035, z * 0.011], [x * 0.0355, 0.005, z * 0.0145], [x * 0.0345 - 0.001, 0.026, z * 0.0138], [x * 0.037, high - 0.003, z * 0.015], [x * 0.033, high, z * 0.012]] as V3[], 0.0044, { radial: 7, bend: 0.004, bendSegments: 2, taper: (t) => 1 + 0.05 * Math.sin(t * 60) }), { tone: 0.75 - 0.25 * (i % 2) }); });

export default defineAsset({
  id: "handschuh-rechts",
  budget: { triangles: 40000, size: [0.13, 0.2, 0.04], tolerance: 0.014 },
  build(kit) {
    kit.ambient({ distance: 0.012, dirt: 0, ground: false, wall: false, growth: 0 });
    const inner = kit.paint(kit.merge(core(HAND, -0.0012), core(THUMB, -0.0012)), { tone: 0.1 }), wool = kit.merge(inner, ...stitches(kit, HAND, "hand", 0.0021), ...stitches(kit, THUMB, "daumen", 0.002)), rib = kit.merge(...cuff(kit));
    const tail = kit.tube([[0.03, 0.006, 0.008], [0.041, 0.002, 0.012], [0.046, 0.012, 0.0135], [0.0405, 0.0195, 0.0135], [0.044, 0.03, 0.013]] as V3[], 0.0015, { radial: 7, bend: 0.006 });
    wool.userData.painted = rib.userData.painted = true;
    return kit.group(kit.mesh(wool, "samt"), kit.mesh(rib, "papier"), kit.mesh(tail, "samt"));
  },
});
