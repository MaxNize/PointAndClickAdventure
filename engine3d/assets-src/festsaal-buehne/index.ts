// Bühne im Festsaal: ein niedriges Podest aus alten Dielen, eine Trittstufe und zu beiden Seiten des Fensters ein geraffter Vorhang.
// Ursprung: Mitte des Podests auf dem Boden des Saals, 57,5 cm vor der Rückwand.
import type { BufferGeometry } from "three";
import type { DrapeSpec } from "../kit/drape.ts";
import { visible } from "../kit/hidden.ts";
import { defineAsset, type Kit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";

const HALF = 3.6, BACK = -0.52, FRONT = 0.6, TOP = 0.45, RAIL = 4.95, CLOTH = -0.29;
const own = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, painted: true } });
const seen = (g: BufferGeometry): BufferGeometry => Object.assign(visible(g, (_, n) => n[1] > -0.7 && n[2] > -0.7), { userData: { ...g.userData } });
const wood = (kit: Kit, [w, h, d]: V3, at: V3, tone: number, along: "x" | "y" | "z", fine = 0.4): BufferGeometry =>
  kit.place(kit.paintWear(kit.paint(seen(kit.refine(kit.uv(kit.bevelBox(w, h, d, { bevel: 0.008, segments: 1, rim: 0 }), "grain", { along, offset: [at[0] * 3.1, at[2] * 7 + at[1]] }), fine)), { tone }), { amount: 0.7, dirt: 0.4, radius: 0.012 }), { at });
const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);

function podium(kit: Kit): BufferGeometry[] {
  const random = kit.rng("buehne"), out: BufferGeometry[] = [], deep = FRONT - BACK, rows = 5, wide = deep / rows;
  // Dielen längs, vorn eine runde Kante. In der Mitte, wo geredet wird, sind sie blank.
  for (let i = 0; i < rows; i++) { const joint = -1.8 + random() * 3.6; for (const [a, b] of [[-HALF, joint], [joint, HALF]] as const) out.push(wood(kit, [b - a - 0.005, 0.035, wide - 0.005], [(a + b) / 2, TOP - 0.0175 - random() * 0.002, BACK + wide * (i + 0.5)], -0.35 + random() * 0.45, "x", 0.24)); }
  out.push(wood(kit, [HALF * 2 + 0.05, 0.05, 0.05], [0, TOP - 0.027, FRONT + 0.012], 0.05, "x", 0.3), wood(kit, [HALF * 2, 0.07, 0.035], [0, 0.035, FRONT - 0.03], -0.45, "x", 0.5));
  const bays = 9, step = (HALF * 2) / bays;
  for (let i = 0; i <= bays; i++) out.push(wood(kit, [0.075, TOP - 0.05, 0.05], [-HALF + 0.0375 + i * (step - 0.075 / bays), (TOP - 0.05) / 2, FRONT - 0.022], -0.2 + random() * 0.2, "y"));
  for (let i = 0; i < bays * 3; i++) out.push(wood(kit, [step / 3 - 0.004, TOP - 0.06, 0.016], [-HALF + (i + 0.5) * (step / 3), (TOP - 0.05) / 2, FRONT - 0.055 - random() * 0.006], -0.55 + random() * 0.4, "y", 0.25));
  for (const s of [-1, 1]) out.push(wood(kit, [0.03, TOP - 0.04, deep - 0.05], [s * (HALF - 0.015), (TOP - 0.04) / 2, (BACK + FRONT) / 2], -0.4, "z"));
  for (const [x, w] of [[-3, 0.95]] as const) out.push(wood(kit, [w, 0.04, 0.36], [x, 0.205, FRONT + 0.21], 0.05, "x", 0.12), wood(kit, [w - 0.08, 0.185, 0.025], [x, 0.0925, FRONT + 0.35], -0.3, "x"), ...[-1, 1].map((s) => wood(kit, [0.035, 0.185, 0.33], [x + s * (w / 2 - 0.05), 0.0925, FRONT + 0.2], -0.2, "z")));
  const walked = ([x, y, z]: V3) => (y > 0.18 ? Math.max(near(x, 1.5) * near(z - 0.15, 0.7), near(x + 3, 0.7)) : 0) * (0.4 + 0.8 * kit.noise(x * 3, 1, z * 5));
  return out.map((g) => own(kit.paint(kit.paint(g, { tone: 0.5, wear: 0.45, where: walked }), { tone: -0.5, dirt: 0.45, where: ([, y]) => near(y, 0.16) })));
}

const BASE = { top: RAIL, floor: TOP, z: CLOTH, folds: 8, depth: 0.15, puddle: 0.05, rows: 13, segments: 8, fringe: 0, tone: -0.95, materials: { cloth: "samt", trim: "messing", ring: "gusseisen" } } as const;
const CURTAINS: readonly DrapeSpec[] = [{ ...BASE, fixed: -3.4, lead: -2.02, tie: { y: 1.72, width: 0.46, below: 0.86 }, seed: "saal-links" }, { ...BASE, fixed: 3.4, lead: 2.02, tie: { y: 1.66, width: 0.5, below: 0.94 }, seed: "saal-rechts" }];
function curtains(kit: Kit): { samt: BufferGeometry[]; messing: BufferGeometry[]; gusseisen: BufferGeometry[] } {
  const out = { samt: [] as BufferGeometry[], messing: [] as BufferGeometry[], gusseisen: [] as BufferGeometry[] };
  for (const spec of CURTAINS) {
    const s = Math.sign(spec.fixed), { cord, tassel, hook } = kit.tieback(spec, { radius: 0.013 }), knob = kit.lathe([[0, 0], [0.02, 0.004], [0.034, 0.03], [0.02, 0.056], [0, 0.062]], { segments: 14, bevel: 0 });
    for (const [g, m] of kit.drape(spec)) out[m as keyof typeof out].push(g);
    out.messing.push(cord, kit.place(kit.tassel({ length: 0.24, radius: 0.034, strands: 14, seed: spec.seed }), { at: tassel }));
    const rod: V3[] = [[spec.fixed + s * 0.09, RAIL, CLOTH], [spec.lead - s * 0.1, RAIL, CLOTH]], arms = [spec.fixed + s * 0.04, spec.lead - s * 0.05].map((x) => kit.tube([[x, RAIL - 0.16, -0.565], [x, RAIL - 0.13, -0.42], [x, RAIL - 0.02, CLOTH]], 0.011, { radial: 6 }));
    out.gusseisen.push(kit.tube(rod, 0.014, { radial: 8 }), ...arms, kit.tube([[hook[0] + s * 0.03, hook[1], -0.56], hook], 0.009, { radial: 6 }), ...rod.map((at, i) => kit.place(knob, { at, up: [i ? -s : s, 0, 0] })));
  }
  return out;
}

export default defineAsset({
  id: "festsaal-buehne",
  budget: { triangles: 70000, size: [7.3, 5, 1.55], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.35, growth: 0.1, wall: false });
    const { samt, messing, gusseisen } = curtains(kit);
    return kit.group(
      kit.mesh(own(kit.merge(podium(kit))), "holz-dunkel"),
      kit.pivot("vorhang", [0, 0, 0], kit.mesh(kit.merge(samt), "samt"), kit.mesh(kit.merge(messing), "messing", { castShadow: false }), kit.mesh(kit.merge(gusseisen), "gusseisen", { castShadow: false })),
      kit.hotspot("hotspot-buehne", kit.place(kit.bevelBox(1.35, 4.5, 0.2, { bevel: 0 }), { at: [-2.7, 2.7, CLOTH] })),
    );
  },
});
