// Flache Packkiste: Deckel verrutscht, Holzwolle quillt heraus, darin nur noch Bruch. Flach, damit ihr Schatten keinen Fundort trifft
// (docs/licht-professorenzimmer.md). Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { edges, own } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import { bead, inset, shatter } from "../kit/mend.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { wool } from "./wool.ts";

const W = 0.78, D = 0.53, H = 0.205, T = 0.016;
function planks(kit: Kit): { wood: BufferGeometry[]; nails: V3[] } {
  const random = kit.rng("kiste"), wood: BufferGeometry[] = [], nails: V3[] = [];
  const add = (w: number, h: number, t: number, at: V3, rotate: V3 = [0, 0, 0], tone = 0) => wood.push(own(edges(kit, kit.paint(kit.place(kit.refine(kit.board(w, h, t, { bevel: 0.004, segments: 1, rim: 0, tone: 0 }), 0.16), { at, rotate }), { tone: tone + random() * 0.5 - 0.2, dirt: 0.2 }), 1)));
  for (const s of [-1, 1]) for (const [i, y] of [0.054, 0.153].entries()) {
    add(W - (i && s > 0 ? 0.012 : 0), 0.092, T, [0, y, s * (D / 2 - T / 2)], [0, 0, (random() - 0.5) * 1.2], 0.1);
    add(D - 2 * T - 0.002, 0.092, T, [s * (W / 2 - T / 2), y, 0], [0, 90, 0], -0.1);
    for (const x of [-1, 1]) nails.push([x * (W / 2 - 0.045), y + 0.02, D / 2 + 0.0165], [x * (W / 2 - 0.045), y - 0.02, D / 2 + 0.0165]);
  }
  // Leisten an den Ecken vorn, Boden
  for (const x of [-1, 1]) add(0.058, H - 0.004, T, [x * (W / 2 - 0.045), H / 2, D / 2 + 0.008], [0, 0, 0], -0.35);
  wood.push(kit.paint(kit.place(kit.bevelBox(W - 0.03, 0.012, D - 0.03, { bevel: 0 }), { at: [0, 0.012, 0] }), { tone: -0.8 }));
  return { wood, nails };
}
/** Deckel: vier Bretter auf zwei Leisten, nach hinten geschoben und verdreht, eines gesprungen und geklebt */
function lid(kit: Kit): { wood: BufferGeometry[]; glue: BufferGeometry } {
  const random = kit.rng("deckel"), turn = (g: BufferGeometry) => Object.assign(kit.place(g, { at: [-0.03, H + 0.026, -0.058], rotate: [2.6, 7, -1.2] }), { userData: { ...g.userData } });
  const wood = [-0.158, -0.053, 0.053, 0.158].map((z, i) => turn(own(edges(kit, kit.paint(kit.place(kit.refine(kit.board(W - 0.02 - (i === 2 ? 0.05 : 0), 0.013, 0.1, { bevel: 0.004, segments: 1, rim: 0, tone: 0 }), 0.16), { at: [i === 2 ? 0.02 : 0, 0, z] }), { tone: random() * 0.6 - 0.1, dirt: 0.15 }), 1))));
  wood.push(...[-0.27, 0.27].map((x) => turn(kit.paint(kit.place(kit.board(0.05, 0.012, 0.4, { bevel: 0.003, segments: 1, rim: 0 }), { at: [x, -0.012, 0] }), { tone: -0.3 }))));
  return { wood, glue: turn(bead(kit, [[-0.16, 0.0068, 0.012], [-0.05, 0.0068, 0.05], [0.04, 0.0068, 0.04], [0.13, 0.0068, 0.1]], { r: 0.006, normal: [0, 1, 0], step: 0.025, high: 0.6, low: 0.2 })) };
}
/** Bruch zwischen der Holzwolle: Scherben eines großen Tellers */
function bits(kit: Kit): BufferGeometry[] {
  const random = kit.rng("bruch"), { shards } = shatter(kit.circle(0.12, 14), { random, count: 9 });
  return shards.slice(0, 7).map((s, i) => kit.paint(kit.place(kit.extrude(inset(s, 0.004), { depth: 0.006, bevel: 0.0015, segments: 1, rim: 0 }), { at: [-0.24 + i * 0.075, 0.16 + random() * 0.03, 0.17 + (random() - 0.5) * 0.05], rotate: [-60 - random() * 50, random() * 60 - 30, random() * 90] }), { tone: 0.7 }));
}
export default defineAsset({
  id: "professor-kiste",
  budget: { triangles: 25000, size: [0.86, 0.27, 0.66], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.18, growth: 0.1, wall: false });
    const { wood, nails } = planks(kit), top = lid(kit), random = kit.rng("wolle");
    const stuff = kit.merge(kit.place(wool(kit, random, { count: 84, x: 0.37, z: 0.09, high: 0.05 }), { at: [0, 0.165, 0.165] }), kit.place(wool(kit, random, { count: 26, x: 0.15, z: 0.02, high: 0.03, curl: 0.02 }), { at: [0.12, 0.012, 0.28] }), kit.place(wool(kit, random, { count: 14, x: 0.12, z: 0.012, high: 0.06, curl: 0.022 }), { at: [0.12, 0.11, 0.278] }));
    return kit.group(kit.mesh(own(kit.merge([...wood, ...top.wood])), "holz"), kit.mesh(kit.rivets(nails, { radius: 0.006, segments: 6 }), "gusseisen"), kit.mesh(own(stuff), "papier"), kit.mesh(kit.paint(top.glue, { tone: -0.1, wear: 0.3 }), "papier"), kit.mesh(kit.merge(bits(kit)), "papier"));
  },
});
