// Lachen auf dem Boden: Wasser, Tinte. Eine flache Haut mit rundem Rand aus Oberflächenspannung, der Umriss als Halbmesser je Winkel, dazu einzelne
// Tropfen daneben. Wird direkt importiert, kein Teil von `kit`.
import type { BufferGeometry } from "three";
import type { V2 } from "./solid.ts";
import type { Kit } from "./types.ts";

/** Halbmesser in Metern je Winkel, 0 = +X, im Uhrzeigersinn von oben (nach +Z) */
export type Rim = (angle: number) => number;
export type Splash = readonly [x: number, z: number, r: number];

/** Zunge: So weit läuft die Lache in eine Richtung aus. `wide` ist ihre halbe Breite im Bogenmaß. */
export const tongue = (angle: number, to: number, wide: number): number => { const d = Math.atan2(Math.sin(angle - to), Math.cos(angle - to)) / wide; return Math.exp(-d * d); };

/** Eine Lache um `at`, `high` Meter dick. Der Rand taucht 3 mm ein, damit auch auf unebenem Boden nichts schwebt. */
export function pool(kit: Kit, rim: Rim, [x, z]: V2 = [0, 0], { high = 0.004, segments = 96 }: { high?: number; segments?: number } = {}): BufferGeometry {
  const edge = Math.min(0.06, 0.4 * high / rim(0) + 0.02), skin = kit.lathe([[0, -0.003], [1, -0.003], [1 - edge * 0.2, high * 0.45], [1 - edge * 0.55, high * 0.85], [1 - edge, high], [0.5, high], [0, high]], { segments, bevel: 0, crease: 80 });
  return kit.place(kit.deform(skin, (p) => { const r = Math.hypot(p.x, p.z) * rim(Math.atan2(p.z, p.x)), a = Math.atan2(p.z, p.x); p.x = Math.cos(a) * r; p.z = Math.sin(a) * r; }, { crease: 80 }), { at: [x, 0, z] });
}

/** Tropfen neben der Lache, von oben rund */
export const splashes = (kit: Kit, list: readonly Splash[], high = 0.003): BufferGeometry[] =>
  list.map(([x, z, r]) => kit.place(kit.lathe([[0, -0.003], [r, -0.003], [r * 0.93, high * 0.5], [r * 0.7, high * 0.9], [0, high]], { segments: Math.round(9 + r * 500), bevel: 0, crease: 80 }), { at: [x, 0, z] }));
