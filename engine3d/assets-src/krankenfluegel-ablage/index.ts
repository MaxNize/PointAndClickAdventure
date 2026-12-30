// Niedrige Wäschetruhe am Fußende von Bett 5. Auf einem Leinentuch liegen darauf ein paar Dinge, jedes ein eigenes Asset. Der Deckel ist
// 0,45 m hoch, hinten steht eine Leiste, an die sich etwas lehnen lässt. Ursprung: Mitte am Boden.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import { defineAsset } from "../kit/index.ts";
import { moulding, panel, plank } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import { linen } from "../krankenfluegel-bett-1/bedding.ts";
import { own, pale } from "../krankenfluegel-schreibtisch/things.ts";

export const CHEST = { w: 0.96, d: 0.3, high: 0.45 } as const;
export default defineAsset({
  id: "krankenfluegel-ablage",
  budget: { triangles: 9000, size: [0.99, 0.55, 0.33], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.18, growth: 0.06, ground: true, wall: false });
    const { w, d, high } = CHEST, holz: BufferGeometry[] = [], z = d / 2 - 0.012, low = 0.06, top = high - 0.024, h = top - low, mid = (top + low) / 2;
    const put = (g: BufferGeometry, at: V3, turn: number, tone: number, seed = "truhe") => holz.push(pale(kit, kit.place(kit.refine(g, 0.16), { at, rotate: [0, turn, 0] }), tone, seed));
    holz.push(own(kit.paint(kit.place(kit.bevelBox(w - 0.06, h, d - 0.05, { bevel: 0 }), { at: [0, mid, 0] }), { tone: -0.7 })));
    // Drei Füllungen vorn, je eine an den Seiten
    const bay = (w - 0.03 - 4 * 0.05) / 3;
    for (let i = 0; i < 4; i++) put(plank(kit, 0.05, h, 0.022, `stolle/${i}`), [-(w - 0.03) / 2 + 0.025 + i * (bay + 0.05), mid, z - 0.004], 0, -0.1);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * (bay + 0.05), { frame, field } = panel(kit, bay, h - 0.1, { step: 0.1, seed: `feld/${i}` });
      for (const g of [frame, field]) put(g, [x, mid, z + 0.006], 0, 0.02 + 0.08 * (i % 2), `feld/${i}`);
      for (const s of [-1, 1]) put(plank(kit, bay, 0.05, 0.0216, `riegel/${i}/${s}`), [x, mid + s * (h / 2 - 0.025), z - 0.004], 0, -0.06);
    }
    for (const s of [-1, 1]) put(plank(kit, d - 0.02, h, 0.02, `seite/${s}`), [s * (w / 2 - 0.022), mid, 0], s * 90, -0.12);
    holz.push(...moulding(kit, { w: w - 0.004, d: d - 0.002 }, [[0, 0], [0, 0.045], [0.008, 0.058], [0.014, 0.062]], { step: 0.14, seed: "sockel" }).map((g) => pale(kit, g, -0.3)));
    put(kit.board(w + 0.02, 0.024, d + 0.014, { bevel: 0.005, segments: 2, rim: 0.01 }), [0, high - 0.012, 0], 0, 0.1, "deckel");
    put(kit.board(w - 0.02, 0.085, 0.016, { bevel: 0.004, segments: 1, rim: 0 }), [0, high + 0.0425, -d / 2 + 0.012], 0, -0.05, "leiste");
    const straps = [-0.33, 0.33].map((x) => kit.tube([[x, high - 0.05, z + 0.0085], [x, high - 0.001, d / 2 + 0.009], [x, high + 0.0012, d / 2 - 0.03]], 0.001, { bend: 0.004, profile: [[-0.0011, -0.012], [0.0011, -0.012], [0.0011, 0.012], [-0.0011, 0.012]], normal: [1, 0, 0] }));
    // Das Tuch hängt vorn eine Handbreit über
    const runner = cloth(38, 14, (u, v): V3 => {
      const x = (0.5 - u) * 0.9 + 0.004 * Math.sin(v * 7), s = v * 0.3, flat = 0.232, fold = 0.004 * Math.sin(x * 38 + 1.7 * kit.noise(x * 5, 1, 2)) * Math.max(0, (s - flat) / 0.07), nap = 0.0022 + 0.0032 * Math.max(0, kit.noise(x * 13, s * 17, 5) - 0.45);
      return s < flat ? [x, high + nap, -0.075 + s] : [x, high + nap - (s - flat) * (0.96 + 0.08 * kit.noise(x * 6, 3, 1)), Math.min(-0.075 + s, d / 2 + 0.0135) + 0.0025 + fold];
    }, 0);
    const sheet = own(kit.paint(linen(kit, runner, 0.05), { tone: -0.1, dirt: 0.7, where: ([, y]) => (Math.abs(y - (high - 0.052)) < 0.003 ? 0.8 : 0) }));
    return kit.group(kit.part("r08-ablage", kit.mesh(kit.merge(holz), "holz"), kit.mesh(kit.merge(straps), "gusseisen"), kit.mesh(sheet, "stein")));
  },
});
