// Stellschirm vor dem Wäscheschrank: drei Felder aus weiß gestrichenem Rohr, dazwischen gerafftes Leinen, auf Rollen. Dahinter liegt
// die dunkle Ecke. Ursprung: Mitte am Boden, die Felder laufen im Zickzack entlang X.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { enamel } from "../krankenfluegel-bett-1/bed.ts";
import { linen } from "../krankenfluegel-bett-1/bedding.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";

const HIGH = 1.74, LOW = 0.2;
/** Stützpunkte von oben gesehen: Dort stehen die Pfosten */
const POSTS: readonly V2[] = [[-0.5, 0.01], [-0.17, 0.09], [0.17, -0.03], [0.5, 0.07]];

/** Leinen zwischen oberer und unterer Stange: oben und unten dicht gerafft, dazwischen laufen die Falten weich aus */
function field(kit: Kit, [ax, az]: V2, [bx, bz]: V2, seed: number): BufferGeometry {
  const long = Math.hypot(bx - ax, bz - az), dir: V2 = [(bx - ax) / long, (bz - az) / long], out: V2 = [-dir[1], dir[0]], edge = 0.02, wide = long - edge * 2;
  const top = HIGH - 0.075, bottom = LOW + 0.045, g = cloth(54, 9, (u, v): V3 => {
    const w = v * 1.0, belly = Math.sin(Math.PI * w), s = edge + u * wide, wave = Math.sin(u * 44 + seed + 0.8 * Math.sin(w * 3 + u * 5)) * (0.0085 - 0.003 * belly) + Math.sin(u * 17 + seed * 2 + w) * 0.005 * belly;
    const y = top + (bottom - top) * w + (v < 0.01 || v > 0.99 ? 0.004 * Math.sin(u * 44 + seed) : 0);
    return [ax + dir[0] * s + out[0] * wave, y, az + dir[1] * s + out[1] * wave];
  }, 0.0025);
  kit.paint(linen(kit, g, 0.08), { tone: 0.1, dirt: 0.85, where: ([x, y, z]) => Math.max(0, (0.5 - y) / 0.3) * 0.5 + Math.max(0, kit.noise(x * 6, y * 2, z * 6 + seed) - 0.6) });
  g.userData.painted = true;
  return g;
}

export default defineAsset({
  id: "krankenfluegel-stellschirm",
  budget: { triangles: 13000, size: [1.06, 1.78, 0.2], tolerance: 0.12 },
  build(kit) {
    // Kurz gemessen: Sonst verdecken sich die Falten gegenseitig, und das Leinen sieht aus wie dunkles Holz
    kit.ambient({ distance: 0.06, growth: 0.03, wall: false, ground: true });
    const iron: BufferGeometry[] = [], sheets: BufferGeometry[] = [], rubber: BufferGeometry[] = [];
    for (const [x, z] of POSTS) {
      iron.push(kit.tube([[x, 0.05, z], [x, HIGH - 0.02, z]], 0.012, { radial: 10 }), kit.place(kit.lathe([[0, 0], [0.013, 0], [0.018, 0.014], [0.014, 0.03], [0, 0.036]], { segments: 10, bevel: 0 }), { at: [x, HIGH - 0.022, z] }));
      rubber.push(kit.place(kit.lathe([[0, -0.009], [0.024, -0.009], [0.026, 0], [0.024, 0.009], [0, 0.009]], { segments: 14, bevel: 0 }), { at: [x + 0.008, 0.026, z], rotate: [90, 25, 0] }));
    }
    for (let i = 0; i < 3; i++) {
      const a = POSTS[i]!, b = POSTS[i + 1]!, bar = (y: number, r: number) => iron.push(kit.tube([[a[0], y, a[1]], [b[0], y, b[1]]], r, { radial: 8 }));
      bar(HIGH - 0.075, 0.007); bar(LOW + 0.045, 0.007); bar(LOW - 0.03, 0.009);
      // Oben ein flacher Bogen wie am Bettgestell
      iron.push(kit.tube(Array.from({ length: 9 }, (_, k): V3 => { const t = k / 8; return [a[0] + (b[0] - a[0]) * t, HIGH - 0.045 + 0.04 * Math.sin(Math.PI * t), a[1] + (b[1] - a[1]) * t]; }), 0.009, { radial: 8 }));
      sheets.push(field(kit, a, b, i * 2.3 + 1));
    }
    return kit.group(...laid(kit, { stein: [...iron.map((g, i) => enamel(kit, g, i)), ...sheets], gummi: rubber }));
  },
});
