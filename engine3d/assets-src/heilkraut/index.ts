// Gegenstand „Heilkraut von zu Hause“ (K1-R07): ein Bund getrockneter Thymian, unten mit Küchengarn gebunden, die Enden schief
// abgeschnitten. Er steht auf den Stielen, die Schleife nach +Z. Ursprung: Mitte der Standfläche.
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { nothing, sprig, sprigMeshes } from "./sprig.ts";

const TIE = 0.066, WAIST = 0.0135;

/** Stiele laufen durch die Bindung und fächern darüber auf */
function bunch(kit: Kit) {
  const random = kit.rng("bund"), all = nothing(), many = 23;
  for (let i = 0; i < many; i++) {
    const a = i * 2.4, out = Math.sqrt((i + 0.4) / many), x = Math.cos(a) * out, z = Math.sin(a) * out * 0.72, high = 0.232 - 0.058 * out * out - random() * 0.022, droop = 0.012 * out * random();
    const foot: V3 = [-x * 0.021, 0.001 + random() * 0.012, -z * 0.021];
    sprig(kit, [foot, [x * 0.0105, TIE, z * 0.0105], [x * 0.036, TIE + (high - TIE) * 0.5, z * 0.036], [x * 0.074 + (random() - 0.5) * 0.012, high - droop, z * 0.074]], { seed: `zweig-${i}`, pairs: 11, leaf: 0.0135, stem: 0.00125, bare: 0.4, bloom: i % 3 ? 0 : 4 }, all);
  }
  return all;
}

/** Sieben Windungen, dazu eine Schleife mit zwei Schlaufen und losen Enden */
function twine(kit: Kit) {
  const winding = kit.tube(Array.from({ length: 170 }, (_, i): V3 => { const a = i * 0.26, r = WAIST + 0.0007 * Math.sin(i * 0.9); return [Math.cos(a) * r, TIE - 0.0085 + i * 0.0001 + 0.0006 * Math.sin(a * 0.5), Math.sin(a) * r * 0.86]; }), 0.00125, { radial: 6, bend: 0 });
  const z = WAIST * 0.86 + 0.0012, bow = (s: 1 | -1, wide: number, drop: number): V3[] => Array.from({ length: 17 }, (_, i) => { const t = (i / 16) * Math.PI, r = Math.sin(t); return [s * wide * r * (0.6 + 0.4 * r), TIE + 0.011 * Math.sin(2 * t) - drop * r * r, z + 0.006 * r]; });
  const tail = (s: 1 | -1, long: number): V3[] => Array.from({ length: 10 }, (_, i) => { const t = i / 9; return [s * (0.002 + 0.016 * t + 0.003 * Math.sin(t * 6)), TIE - long * t, z + 0.004 * Math.sin(t * 2.4)]; });
  const knot = kit.place(kit.lathe([[0, -0.0032], [0.0028, -0.002], [0.0034, 0], [0.0028, 0.002], [0, 0.0032]], { segments: 12, bevel: 0 }), { at: [0, TIE, z + 0.001], rotate: [0, 0, 70] });
  return kit.merge(winding, knot, ...[bow(1, 0.025, 0.007), bow(-1, 0.022, 0.011), tail(1, 0.034), tail(-1, 0.026)].map((p) => kit.tube(p, 0.0012, { radial: 6, bend: 0 })));
}

export default defineAsset({
  id: "heilkraut",
  budget: { triangles: 26000, size: [0.155, 0.235, 0.115], tolerance: 0.025 },
  build(kit) {
    kit.ambient({ distance: 0.03, growth: 0, dirt: 0, ground: false, wall: false });
    return kit.group(...sprigMeshes(kit, bunch(kit)), kit.mesh(kit.paint(twine(kit), { tone: 0.85, dirt: 0.05 }), "papier"));
  },
});
