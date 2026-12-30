// Fußspuren in der Halle (Kapitel 3): sechs Tritte aus getrocknetem Schmutz, mit jedem Schritt bleibt weniger liegen.
// Ursprung: Mitte der Spur auf dem Boden, sie läuft nach +X.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const STEPS = 6, STRIDE = 0.3;
/** Umriss aus Mittellinie und halber Breite, Ferse links. `s` ist 1 für den linken Fuß */
const outline = (kit: Kit, from: number, to: number, half: (t: number) => number, s: number, seed: number, frayed: number): V2[] => {
  const n = 16, side = (k: number, i: number): V2 => { const t = i / n, x = from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * t)), wide = half(t) * Math.sqrt(Math.max(0.02, Math.sin(Math.PI * t))), fray = 1 - frayed * kit.noise(x * 60, k * 9, seed); return [x, s * 0.014 * Math.sin((x + 0.14) * 9) + k * wide * fray]; };
  return [...Array.from({ length: n + 1 }, (_, i) => side(-1, i)), ...Array.from({ length: n - 1 }, (_, i) => side(1, n - 1 - i))];
};

function print(kit: Kit, i: number): BufferGeometry[] {
  const s = i % 2 ? 1 : -1, random = kit.rng(`tritt-${i}`), frayed = 0.15 + i * 0.1, at = { at: [(i - (STEPS - 1) / 2) * STRIDE, 0, s * -0.095 + 0.012 * Math.sin(i * 2)] as const, rotate: [0, s * -5, 0] as const };
  const lay = (shape: V2[]) => kit.place(kit.place(kit.refine(kit.extrude(shape, { depth: 0.0034, bevel: 0.0012, segments: 1, rim: 0 }), 0.03), { rotate: [-90, 0, 0] }), at);
  const sole = i < STEPS - 1 ? [lay(outline(kit, -0.028, 0.135, (t) => 0.04 + 0.014 * t, s, i, frayed))] : [], crumbs = Array.from({ length: 12 - i }, () => {
    const r = 0.003 + random() * 0.006;
    return kit.place(kit.lathe([[r, 0], [r * 0.75, r * 0.55], [0, r * 0.7]], { segments: 6, bevel: 0 }), { at: [at.at[0] - 0.15 + random() * 0.32, 0, at.at[2] + (random() - 0.5) * 0.17], scale: [1 + random() * 0.8, 1, 1] });
  });
  return [...sole, lay(outline(kit, -0.135, -0.052, () => 0.037, s, i + 7, frayed)), ...crumbs].map((g) => kit.paint(g, { tone: 0.35 + i * 0.1, dirt: 0.8 }));
}

export default defineAsset({
  id: "halle-spuren",
  budget: { triangles: 6000, size: [1.72, 0.007, 0.37], tolerance: 0.05 },
  build(kit) {
    kit.ambient(false);
    const dirt = kit.merge(...Array.from({ length: STEPS }, (_, i) => print(kit, i)).flat());
    dirt.userData.painted = true;
    return kit.group(kit.part("halle-spuren", kit.mesh(dirt, "leder", { castShadow: false })), kit.hotspot("hotspot-boden", kit.place(kit.bevelBox(1.84, 0.07, 0.46, { bevel: 0 }), { at: [0, 0.03, 0] })));
  },
});
