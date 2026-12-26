// Das Warme hinter Guttas Tür. Offen sieht man nur eine helle Tiefe und die Kante eines Regals, kein Zimmer. Geschlossen bleibt der
// Spalt unter dem Blatt, und darin stehen zwei Schuhe. Alle gemalten Farben des Lichts stehen in `WARM`, die Lampen in `lights.json`.
import type { BufferGeometry } from "three";
import { own } from "../kit/doorway.ts";
import { finish, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { GUTTA } from "../lehrgang-huelle/measures.ts";
import { LEAF } from "./leaf.ts";

export const WARM = { core: "#ffd9a0", glow: "#f0a058", dusk: "#7a3a2c", shelf: "#2c1620", rim: "#c87840" } as const;
/** Die Lampe `guttaschein` steht bei z −0,31, alles Gemalte liegt dahinter */
export const DEPTH = -0.362;

const rectangle = (x0: number, x1: number, y0: number, y1: number, z: number): BufferGeometry => finish({ points: [x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z], index: [0, 1, 2, 0, 2, 3] }, { crease: 20 });
const painted = (kit: Kit, g: BufferGeometry, hex: string) => own(kit.paintColor(g, hex, { occlusion: 0 }));

/** Die helle Tiefe: am hellsten links in Augenhöhe, wo die Lampe stünde. Rechts angeschnitten das Regal mit Büchern und Gläsern. */
export function room(kit: Kit): BufferGeometry {
  const { half, height } = GUTTA, back = kit.refine(rectangle(-half, half, -0.01, height, DEPTH), 0.09), lamp = ([x, y]: V3) => Math.max(0, 1 - Math.hypot((x + 0.1) / 0.62, (y - 1.38) / 1.15));
  painted(kit, back, WARM.dusk);
  kit.paintColor(back, WARM.glow, { occlusion: 0, where: (p) => Math.min(1, lamp(p) * 1.45) });
  kit.paintColor(back, WARM.core, { occlusion: 0, where: (p) => Math.max(0, lamp(p) - 0.5) * 1.5 });
  const random = kit.rng("guttas-regal"), dark: BufferGeometry[] = [], z = DEPTH + 0.008, solid = (x0: number, x1: number, y0: number, y1: number, d = 0.012) => { const g = painted(kit, kit.place(kit.bevelBox(x1 - x0, y1 - y0, d, { bevel: 0 }), { at: [(x0 + x1) / 2, (y0 + y1) / 2, z] }), WARM.shelf); dark.push(kit.paintColor(g, WARM.rim, { occlusion: 0, where: (_, n) => (n[0] < -0.5 ? 1 : n[1] > 0.5 ? 0.45 : 0) })); };
  const edge = 0.17;
  solid(edge, edge + 0.035, 0, height, 0.02);
  for (const y of [0.32, 0.72, 1.1, 1.46, 1.8]) {
    solid(edge, half, y, y + 0.026, 0.016);
    for (let x = edge + 0.045; x < half - 0.02;) {
      const w = 0.02 + random() * 0.026, h = 0.14 + random() * 0.12;
      if (random() < 0.2) { dark.push(painted(kit, kit.place(kit.lathe([[0, 0], [0.026, 0], [0.028, 0.05], [0.012, 0.075], [0.011, 0.11], [0, 0.11]], { segments: 10, bevel: 0 }), { at: [x + 0.028, y + 0.026, z], scale: [1, 1, 0.2] }), WARM.rim)); x += 0.064; } else { solid(x, x + w, y + 0.026, y + 0.026 + h, 0.01); x += w + 0.002; }
    }
  }
  return kit.merge([back, ...dark]);
}
/** Die Leibung im Schein der Lampe: nach vorn wird sie dunkler. Von der Seite sieht man nur sie. */
export function cheeks(kit: Kit): BufferGeometry {
  const { half, height } = GUTTA, cheek = (s: number): BufferGeometry => {
    const long = LEAF.back - 0.07 - DEPTH, g = kit.place(kit.refine(rectangle(-long / 2, long / 2, 0, height, 0), 0.09), { at: [s * (half - 0.018), 0, DEPTH + long / 2], rotate: [0, -90 * s, 0] });
    return kit.paintColor(painted(kit, g, WARM.dusk), WARM.glow, { occlusion: 0, where: ([, y, z]) => Math.max(0, 1 - Math.abs(y - 1.35) / 1.3) * Math.max(0, 1 - (z - DEPTH) / (long * 1.5)) * 0.85 });
  };
  return kit.merge([cheek(1), cheek(-1)]);
}

/** Der helle Spalt unter dem Blatt, zur Mitte heller */
export function gap(kit: Kit): BufferGeometry {
  const w = LEAF.x + 0.01, g = painted(kit, kit.refine(rectangle(-w, w, 0.001, LEAF.low + 0.012, LEAF.back - 0.004), 0.08), WARM.glow);
  return own(kit.paintColor(g, WARM.core, { occlusion: 0, where: ([x]) => 0.6 * (1 - (Math.abs(x) / w) ** 2) }));
}
/** Ein Schuh, die Spitze zur Tür. Er steht zwischen Lampe und Spalt und wirft seinen Schatten wirklich. Davor sein Umriss im Spalt. */
export function shoe(kit: Kit): { body: BufferGeometry; outline: BufferGeometry } {
  const sole = kit.rect(0.07, 0.11, 0.03, 4), body = kit.place(kit.extrude(sole, { depth: 0.085, bevel: 0.006, segments: 1, rim: 0 }), { at: [0, 0.002, -0.105], rotate: [-90, 0, 0] });
  return { body, outline: painted(kit, rectangle(-0.041, 0.041, 0, LEAF.low + 0.014, LEAF.back - 0.002), "#1c0d10") };
}
