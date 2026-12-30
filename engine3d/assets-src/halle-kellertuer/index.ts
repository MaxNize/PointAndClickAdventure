// Kellertür der Halle in drei Stellungen: zu, einen Finger breit offen mit Keil, ganz offen. Das Schloss ist neuer als alles andere.
// Das geschlossene Blatt dreht sich um `pivot:halle-kellertuer-blatt`, die Stellung schaltet `moebel.json`.
// Ursprung: Mitte der Schwelle, 0,3 m vor der Wand, Blick nach +X. Öffnung, Laibung und dunkle Rückwand gehören zur Hülle.
import type { BufferGeometry, Object3D } from "three";
import { CELLAR, DADO } from "../halle-huelle/measures.ts";
import { own } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2 } from "../kit/solid.ts";
import { type Goods, put } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";
import { leaf } from "./leaf.ts";
import { HINGE, LEAF, OPEN, WALL } from "./measures.ts";

const { half: HOLE, top: TOP } = CELLAR, JAMB = 0.16;
/** Gebaut vor der Wand mit Blick nach +Z, steht dann an der linken Wand */
const TURNED = { rotate: [0, 90, 0], at: [WALL, 0, 0] } as const;

/** Gewände aus wechselnd tiefen Quadern und ein schwerer Sturz. Unter dem Sockel bloßer Stein, darüber überkalkt wie an der Treppe. */
function frame(kit: Kit): BufferGeometry[] {
  const random = kit.rng("kellertuer-steine"), rows = 5, h = TOP / rows;
  const stone = (line: V2[], proud: number, lime: boolean) => kit.paint(kit.place(kit.extrude(line, { depth: 0.06 + proud, bevel: 0.01, segments: 1, rim: 0 }), { at: [0, 0, -0.06] }), lime ? { tone: random() * 0.4, dirt: 0.8 + random() * 0.2, wear: 0.2 } : { tone: -0.8 + random() * 0.25, dirt: 0.06, wear: 0.2 });
  const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
  const posts = [-1, 1].flatMap((s) => Array.from({ length: rows }, (_, i) => { const far = HOLE + JAMB + ((i + 1) % 2) * 0.05 + random() * 0.012, [a, b] = s < 0 ? [-far, -HOLE] : [HOLE, far]; return stone(box(a, b, i * h + 0.003, (i + 1) * h - 0.003), 0.042 + random() * 0.01, (i + 0.5) * h > DADO); }));
  const lintel = [[-1, 0], [0, 1]].map(([a, b]) => stone(box(a! * (HOLE + 0.26) + 0.002, b! * (HOLE + 0.26) - 0.002, TOP + 0.003, TOP + 0.27), 0.055, true));
  return [...posts, ...lintel];
}
/** Schwelle, in der Mitte ausgetreten. `putz` wie die Bodenplatten. */
function sill(kit: Kit): BufferGeometry {
  const g = kit.deform(kit.refine(kit.bevelBox(2 * HOLE - 0.01, 0.05, 0.42, { bevel: 0.01, segments: 1, rim: 0 }), 0.17), (p) => { if (p.y > 0) p.y -= 0.008 * Math.exp(-((p.x / 0.25) ** 2)); });
  kit.paint(g, { tone: -0.5, dirt: 0.4 });
  return own(kit.paint(kit.place(g, { at: [0, -0.006, -0.08] }), { tone: 0.2, wear: 0.4, dirt: 0.1, where: ([x, y]) => (y > 0 ? Math.exp(-((x / 0.3) ** 2)) : 0) }));
}
/** Hinter der Schwelle geht es hinab ins Dunkel. Gemalt (`bild`), denn jedes andere Material nähme hier Licht an und stünde als graue Wand. */
function abyss(kit: Kit): BufferGeometry[] {
  const back = kit.place(kit.refine(kit.bevelBox(2 * HOLE + 0.02, TOP + 0.04, 0.004, { bevel: 0 }), 0.4), { at: [0, TOP / 2, -CELLAR.depth + 0.02] }), floor = kit.place(kit.bevelBox(2 * HOLE + 0.02, 0.004, 0.22, { bevel: 0 }), { at: [0, -0.012, -CELLAR.depth + 0.11] });
  return [back, floor].map((g) => kit.paintColor(kit.paintColor(g, "#020202", { occlusion: 0 }), "#080605", { occlusion: 0, where: ([, y]) => Math.max(0, 1 - y / 0.9) * 0.8 }));
}
/** Kloben, auf denen das Blatt hängt */
const pintles = (kit: Kit): BufferGeometry[] => [0.42, 1.86].map((y) => kit.paint(kit.place(kit.bevelBox(0.05, 0.04, 0.07, { bevel: 0.006, segments: 1, rim: 0 }), { at: [LEAF.half + 0.03, y - 0.075, 0.07] }), { tone: 0.1, dirt: 0.3 }));
/** Holzkeil unter der freien Kante des angelehnten Blatts, die Spitze zur Wand */
function wedge(kit: Kit): BufferGeometry {
  const g = kit.place(kit.extrude([[0, 0], [0.15, 0], [0.15, 0.05], [0, 0.006]], { depth: 0.055, bevel: 0.003, segments: 1, rim: 0 }), { at: [WALL + 0.12, 0.002, LEAF.half - 0.16], rotate: [0, 12, 0] });
  return own(kit.paint(g, { tone: 0.9, wear: 0.5 }));
}
/** Blatt um seinen Drehpunkt gestellt, um `turn` Grad geöffnet */
const hung = (kit: Kit, goods: Goods, turn = 0): Goods => put(kit, put(kit, goods, { rotate: [0, 90, 0], at: [0, 0, LEAF.half + LEAF.pin] }), { rotate: [0, turn, 0] });
/** Blatt mit der Schrift des Schilds in einem eigenen Knoten: So verdeckt sie das Schild nicht, sonst lägen dunkle Flecken um die Buchstaben. */
function lettered(kit: Kit, name: string, { tafel = [], ...goods }: Goods): Object3D[] {
  return [...laid(kit, goods), kit.pivot(name, [0, 0, 0], ...laid(kit, { tafel }))];
}

export default defineAsset({
  id: "halle-kellertuer",
  budget: { triangles: 20000, size: [1.55, 2.5, 1.6], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.03, detail: 0.1, wall: false, ground: true });
    const still: Goods = { stein: frame(kit), putz: [sill(kit)], bild: abyss(kit), gusseisen: pintles(kit) }, at = [HINGE[0], 0, HINGE[1]] as const;
    return kit.group(
      ...laid(kit, put(kit, still, TURNED)),
      kit.part("halle-tuer-zu", kit.pivot("halle-kellertuer-blatt", at, ...lettered(kit, "halle-schrift-zu", hung(kit, leaf(kit, false))))),
      kit.part("halle-tuer-offen", kit.pivot("halle-kellertuer-offen", at, ...lettered(kit, "halle-schrift-offen", hung(kit, leaf(kit, true), OPEN)))),
      kit.part("halle-spalt", kit.mesh(wedge(kit), "holz")),
      kit.hotspot("hotspot-kellertuer", kit.place(kit.bevelBox(0.2, 2.36, 1.24, { bevel: 0 }), { at: [WALL + 0.1, 1.18, 0] })),
    );
  },
});
