// Wachen im Mantel mit Helm und Lanze, dazu die Feuerschalen aus Eisen. Von weitem zählt nur ihr Umriss.
import type { BufferGeometry } from "three";
import { defineAsset, type V2, type V3 } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { GATEKEEPER, HEARTHS, POSTS } from "../platz-huelle/plan.ts";

const CLOAK: V2[] = [[0, 0.02], [0.4, 0], [0.37, 0.4], [0.31, 0.95], [0.29, 1.25], [0.27, 1.4], [0.13, 1.52], [0.075, 1.56], [0, 1.57]];
const HELMET: V2[] = [[0, 1.52], [0.1, 1.53], [0.125, 1.62], [0.128, 1.7], [0.165, 1.715], [0.135, 1.735], [0.12, 1.8], [0.075, 1.88], [0.018, 1.92], [0.012, 2], [0, 2.01]];
/** Mantel in Falten, vorn offen gefasst: Unten schwingt er weit aus, an den Schultern liegt er an. */
function guard(kit: Kit, [x, y, z]: V3, turn: number): { cloth: BufferGeometry; iron: BufferGeometry[] } {
  const cloth = kit.deform(kit.lathe(CLOAK, { segments: 44, bevel: 0 }), (p) => {
    const a = Math.atan2(p.z, p.x), fall = Math.max(0, 1 - p.y / 1.35), k = 1 + 0.1 * fall * Math.sin(a * 9 + 1.7 * Math.sin(a * 2)) + 0.03 * Math.sin(a * 17);
    p.x *= k * 1.08; p.z *= k * 0.78;
  });
  const lance = kit.place(kit.merge(kit.tube([[0, 0, 0], [0, 2.62, 0]], 0.016, { radial: 8 }), kit.lathe([[0, 2.58], [0.024, 2.6], [0.045, 2.68], [0.022, 2.86], [0, 3]], { segments: 6, bevel: 0 })), { at: [x + turn * 0.47, y, z + 0.12], rotate: [0, 0, 0] });
  return { cloth: kit.place(cloth, { at: [x, y, z] }), iron: [kit.place(kit.lathe(HELMET, { segments: 24, bevel: 0 }), { at: [x, y, z] }), lance] };
}
const bowl = (kit: Kit, at: V3): BufferGeometry => kit.place(kit.lathe([[0, 0], [0.34, 0], [0.34, 0.05], [0.12, 0.16], [0.07, 0.3], [0.07, 0.7], [0.14, 0.8], [0.4, 0.95], [0.5, 1.1], [0.47, 1.11], [0.36, 0.99], [0, 0.94]], { segments: 28, bevel: 0.004, bevelSegments: 1 }), { at });

export default defineAsset({
  id: "platz-wachen",
  budget: { triangles: 45000, size: [28, 12.8, 31.5], tolerance: 6 },
  build(kit) {
    kit.ambient(false);
    const posts = POSTS.map(({ fire, guard: g }) => ({ ...guard(kit, g, g[0] < fire[0] ? -1 : 1), bowl: bowl(kit, fire) })), near = posts.filter((_, i) => i % 2 === 0), far = posts.filter((_, i) => i % 2), gate = guard(kit, GATEKEEPER, 1);
    return kit.group(
      kit.mesh(kit.merge(...near.map((g) => g.cloth), gate.cloth), "stoff"), kit.mesh(kit.merge(...near.flatMap((g) => [...g.iron, g.bowl]), ...gate.iron, ...HEARTHS.map((at) => bowl(kit, at))), "gusseisen"),
      // Die zwei auf der Mauerkrone sieht man nur als Umriss vor dem Himmel.
      kit.mesh(kit.paintColor(kit.merge(...far.flatMap((g) => [g.cloth, ...g.iron, g.bowl])), "#0c0e16"), "bild", { castShadow: false }),
    );
  },
});
