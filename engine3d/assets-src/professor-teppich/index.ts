// Teppich des Professors: abgetreten, einmal quer durchgerissen und mit groben Stichen genäht. An beiden Enden ist er schlicht, dort liegen
// die Falten der Fundorte (`fundort-teppich-*`). Ursprung: Mitte der Unterseite, lang in X.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const LONG = 2.1, WIDE = 0.9, HIGH = 0.009;
const clamp = (t: number) => Math.min(1, Math.max(0, t)), wave = (t: number) => Math.abs((((t % 1) + 1) % 1) - 0.5) * 2;
/** Naht, nicht in der Mitte */
const seam = (z: number) => 0.31 + 0.035 * Math.sin(z * 5 + 1);
const rise = (kit: Kit, x: number, z: number) => HIGH * clamp(Math.min(LONG / 2 - Math.abs(x), WIDE / 2 - Math.abs(z)) / 0.012) + 0.003 * kit.noise(x * 4, z * 4, 2) + 0.007 * clamp(1 - Math.abs(x - seam(z)) / 0.03);
/** Webmuster: breite Bänder mit Zickzack, zu den Enden hin schlicht */
function light(x: number, z: number): number {
  const a = Math.abs(x), edge = WIDE / 2 - Math.abs(z), zig = wave(z / 0.18) * 0.07;
  const hem = edge > 0.045 && edge < 0.08 && a < 0.97 ? 1 : 0;
  if (a > 0.6 || edge < 0.12) return hem;
  return Math.max(hem, [0.09, 0.27, 0.45].some((at) => Math.abs(a + zig - 0.035 - at) < 0.024) ? 0.9 : 0);
}
function pile(kit: Kit): BufferGeometry {
  const g = cloth(44, 118, (v, u): V3 => { const x = (u - 0.5) * LONG, z = (v - 0.5) * WIDE; return [x + 0.006 * Math.sin(z * 9), rise(kit, x, z), z + 0.008 * Math.sin(x * 4)]; }, 0);
  kit.paint(g, { tone: -0.25, wear: 0.1 });
  kit.paint(g, { tone: 0.5, wear: 0.15, where: ([x, , z]) => light(x, z) });
  kit.paint(g, { wear: 0.3, tone: 0.1, where: ([x, , z]) => clamp(1.2 - Math.hypot(x / 0.55, z / 0.4)) * (0.2 + kit.noise(x * 7, z * 9, 4)) });
  g.userData.painted = true;
  return kit.paint(g, { dirt: 0.4, where: ([x, , z]) => clamp(kit.noise(x * 3.4, z * 4, 8) * 2.2 - 1.2) * clamp((0.7 - Math.abs(x)) * 8) });
}
function thread(kit: Kit): BufferGeometry[] {
  const random = kit.rng("stiche"), out: BufferGeometry[] = [];
  for (let i = 0; i < 17; i++) {
    const z = (i / 16 - 0.5) * (WIDE - 0.07), x = seam(z), w = 0.026 + random() * 0.012, skew = 0.012 + random() * 0.01, y = rise(kit, x, z) + 0.004;
    out.push(kit.tube([[x - w, y - 0.007, z - skew], [x - w * 0.6, y, z - skew * 0.6], [x + w * 0.6, y, z + skew * 0.6], [x + w, y - 0.007, z + skew]], 0.0036, { radial: 5 }));
  }
  return [...out, ...[-1, 1].flatMap((s) => Array.from({ length: 48 }, (_, i) => {
    const z = (i / 47 - 0.5) * (WIDE - 0.02), long = 0.03 + random() * 0.018, side = (random() - 0.5) * 0.02;
    return kit.tube([[s * (LONG / 2 - 0.008), 0.006, z], [s * (LONG / 2 + long), 0.0035, z + side]], 0.0035, { radial: 4 });
  }))];
}
export default defineAsset({
  id: "professor-teppich",
  budget: { triangles: 15000, size: [2.18, 0.022, 0.92], tolerance: 0.04 },
  build(kit) {
    kit.ambient(false);
    return kit.group(kit.mesh(pile(kit), "samt", { castShadow: false }), kit.mesh(Object.assign(kit.paint(kit.merge(thread(kit)), { tone: 0.3 }), { userData: { painted: true } }), "papier", { castShadow: false }));
  },
});
