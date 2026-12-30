// Vier Einbauten an der linken Wand des Kellerflügels, je Kreuzung höchstens einer: Kisten und Fass, Stützbalken mit Putzschutt, leeres Regal,
// Ketten und Haken. Raumfest, x 0 bis 0,8 und z 2,0 bis 3,3. Jeder hat von vorn einen eigenen Umriss, im Dunkeln sieht man wenig mehr.
import type { BufferGeometry } from "three";
import { crate } from "../kisten/crate.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, jar, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { cask, rubble } from "./cask.ts";
import { arm, rail } from "./chains.ts";
import { beam, grime, soaked } from "./timber.ts";

/** Kiste an ihrem Platz, unten nass */
function box(kit: Kit, size: V3, at: V3, yaw: number, seed: string, more: { lid?: boolean; tone?: number } = {}): Goods {
  const { wood, nails } = crate(kit, { size, boards: Math.max(2, Math.round(size[1] / 0.14)), seed, nails: ["vorn", "rechts"], tone: 0.1, ...more }), here = (g: BufferGeometry) => { const from = kit.place(g, { at, rotate: [0, yaw, 0] }); from.userData = { ...g.userData, uv: "grain", painted: true }; return from; };
  return { "holz-dunkel": [soaked(kit, here(wood))], nietenstahl: [here(nails)] };
}
/** Vorn das Fass, dahinter zwei Kisten übereinander und ein Deckel, der hochkant dagegen lehnt */
function stores(kit: Kit): Goods {
  const random = kit.rng("keller-deckel-l1"), lean = [-0.13, 0, 0.13].map((dz) => beam(kit, [0.71, 0.03, 2.3 + dz], [0.57, 1.02, 2.3 + dz], { w: 0.12, t: 0.018, tone: 0.3, bevel: 0.004 }, random));
  return stack(
    put(kit, cask(kit, { r: 0.295, h: 0.84, seed: "keller-fass-l1" }), { at: [0.44, 0, 2.99], rotate: [0, 14, 0] }),
    box(kit, [0.52, 0.5, 0.52], [0.28, 0, 2.32], 2, "keller-kiste-1", { lid: true }), box(kit, [0.42, 0.42, 0.4], [0.27, 0.5, 2.3], -13, "keller-kiste-2"),
    { "holz-dunkel": [...lean, beam(kit, [0.665, 0.42, 2.12], [0.665, 0.42, 2.48], { w: 0.018, t: 0.05, bevel: 0.004 }, random)] },
  );
}
/** Zwei schräge Streben stützen die Wand: Schwelle, Keil, Wandbalken, Bohlen quer. Darunter liegt, was schon gefallen ist. */
function shoring(kit: Kit): Goods {
  const random = kit.rng("keller-stuetze"), wood: BufferGeometry[] = [], iron: BufferGeometry[] = [];
  for (const z of [2.16, 3.14]) {
    wood.push(beam(kit, [0.085, 0, z], [0.085, 2.5, z], { w: 0.16, t: 0.11 }, random), beam(kit, [0.7, 0.09, z], [0.17, 2.14, z], { w: 0.13, t: 0.13, tone: 0.3 }, random), beam(kit, [0.14, 0.62, z], [0.44, 0.98, z], { w: 0.1, t: 0.08 }, random));
    wood.push(beam(kit, [0.24, 0.035, z], [0.8, 0.035, z], { w: 0.24, t: 0.07, tone: -0.6 }, random), beam(kit, [0.7, 0.1, z - 0.09], [0.79, 0.11, z + 0.1], { w: 0.07, t: 0.09 }, random), beam(kit, [0.14, 2.2, z], [0.21, 2.2, z], { w: 0.14, t: 0.12 }, random));
    iron.push(...[0.6, 2.1].map((y) => kit.paint(kit.rivets([[0.146, y, z - 0.03], [0.146, y + 0.05, z + 0.03]], { radius: 0.014, up: [1, 0, 0], segments: 8 }), { wear: 0.9, tone: -0.2 })));
  }
  for (const [y, w] of [[1.35, 0.2], [1.62, 0.17], [2.34, 0.21]] as const) wood.push(beam(kit, [0.02, y, 2.02], [0.02, y + (random() - 0.5) * 0.03, 3.29], { w: 0.028, t: w, tone: 0.2 }, random));
  return stack({ "holz-dunkel": wood, nietenstahl: iron }, rubble(kit, "keller-schutt", { at: [0.42, 2.66], r: [0.34, 0.4], high: 0.26, count: 46 }));
}
/** Regal für Schweres, ausgeräumt. Von der Seite steht es wie eine Leiter im Bild, ein Brett ist aus der Wange gerutscht. */
function shelves(kit: Kit): Goods {
  const random = kit.rng("keller-regal"), wood: BufferGeometry[] = [], post = { w: 0.06, t: 0.045 };
  for (const z of [2.05, 2.66, 3.27]) wood.push(...[0.04, 0.43].map((x, i) => beam(kit, [x, 0, z], [x, 2 - i * 0.02, z], post, random)), ...[0.16, 0.7, 1.24, 1.78].map((y) => beam(kit, [0.03, y, z + 0.035], [0.45, y, z + 0.035], { w: 0.03, t: 0.05 }, random)));
  for (const y of [0.2, 0.74, 1.28, 1.82]) for (const x of [0.135, 0.335]) {
    if (y === 1.28 && x > 0.2) wood.push(beam(kit, [x, 1.3, 2.04], [x + 0.03, 0.78, 3.17], { w: 0.19, t: 0.024, tone: -0.1, bevel: 0.004 }, random));
    else wood.push(beam(kit, [x, y, 2.01], [x, y - random() * 0.012, 3.3], { w: 0.19, t: 0.024, tone: -0.25, bevel: 0.004 }, random));
  }
  wood.push(beam(kit, [0.012, 0.2, 2.03], [0.012, 1.82, 3.28], { w: 0.014, t: 0.07, bevel: 0.003 }, random));
  return stack({ "holz-dunkel": wood }, put(kit, jar(kit, { r: 0.07, h: 0.2, segments: 28 }), { at: [0.3, 1.902, 3.0], rotate: [90, 0, 62] }));
}
const chains = (kit: Kit): Goods => stack(rail(kit), arm(kit));

export default defineAsset({
  id: "kellerfluegel-einbau-links",
  budget: { triangles: 38000, size: [0.85, 2.55, 1.5], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.05, detail: 0.16, ground: true, wall: false });
    const foot = (spots: Parameters<typeof grime>[1], seed: number) => kit.mesh(grime(kit, spots, [-0.02, 0.86], seed), "stein", { castShadow: false });
    return kit.group(
      kit.part("einbau-l1", ...shelve(kit, stores(kit)), foot([[0.44, 2.99, 0.4, 0.4], [0.28, 2.32, 0.42, 0.42], [0.6, 2.3, 0.22, 0.3]], 3)),
      kit.part("einbau-l2", ...shelve(kit, shoring(kit)), foot([[0.42, 2.66, 0.46, 0.6], [0.4, 2.16, 0.46, 0.24], [0.4, 3.14, 0.46, 0.24]], 5)),
      kit.part("einbau-l3", ...shelve(kit, shelves(kit)), foot([[0.23, 2.1, 0.34, 0.24], [0.23, 2.66, 0.34, 0.4], [0.23, 3.22, 0.34, 0.24]], 7)),
      kit.part("einbau-l4", ...shelve(kit, chains(kit))),
    );
  },
});
