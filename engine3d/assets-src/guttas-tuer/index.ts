// Guttas Tür: kein Durchgang zu einem Raum, dahinter liegt nur eine Nische in der Wandstärke. Ursprung: Mitte der Schwelle in der Wand.
// Das Blatt dreht `pivot:guttas-blatt`, die Schuhe im Lichtspalt wandern an `pivot:schuh-*` (beides in `lehrgang/tueren.json`).
import type { BufferGeometry } from "three";
import { doorstep, framed, meshes, type Opening } from "../kit/doorframe.ts";
import { own } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import { walnut } from "../kit/joinery.ts";
import type { Kit } from "../kit/types.ts";
import { GUTTA } from "../lehrgang-huelle/measures.ts";
import { cheeks, gap, room, shoe } from "./glow.ts";
import { drop, leaf, LEAF } from "./leaf.ts";

const HOLE: Opening = { half: GUTTA.half, high: GUTTA.height, deep: 0.36 };

/** Bekleidung mit Kehle und Schlussstein, darauf ein Tropfen aus Kupfer. Poliert wie das Blatt. */
function casing(kit: Kit): { wood: BufferGeometry[]; copper: BufferGeometry[] } {
  const { half, high } = HOLE, w = 0.125, d = 0.1, out: BufferGeometry[] = [], add = (g: BufferGeometry, tone = 0.3) => out.push(own(walnut(kit, g, tone, { wear: 0.25, dirt: 0.4 })));
  for (const s of [-1, 1]) {
    const x = s * (half - 0.004 + w / 2);
    add(kit.place(kit.refine(kit.board(w, high + 0.004, d - 0.02, { bevel: 0.006, tone: 0 }), 0.3), { at: [x, high / 2, (d - 0.02) / 2 - 0.004] }), 0.2);
    for (const [u, t, p] of [[0.04, 0.03, d], [-0.042, 0.018, d - 0.006]] as const) add(kit.place(kit.board(t, high - 0.2, p, { bevel: 0.007, tone: 0 }), { at: [x + s * u, high / 2 + 0.1, p / 2] }), 0.45);
    add(kit.place(kit.bevelBox(w + 0.008, 0.2, d + 0.008, { bevel: 0.007, segments: 1 }), { at: [x, 0.1, d / 2] }), 0.25);
  }
  const wide = 2 * (half + w);
  add(kit.place(kit.refine(kit.board(wide, 0.13, d - 0.01, { bevel: 0.006, tone: 0 }), 0.25), { at: [0, high + 0.066, (d - 0.01) / 2 - 0.004] }), 0.25);
  add(kit.place(kit.board(wide + 0.03, 0.03, d + 0.022, { bevel: 0.01, tone: 0 }), { at: [0, high + 0.144, (d + 0.022) / 2] }), 0.45);
  add(kit.place(kit.extrude([[-0.04, high - 0.012], [0.04, high - 0.012], [0.062, high + 0.13], [-0.062, high + 0.13]], { depth: d + 0.012, bevel: 0.006, segments: 1, rim: 0 }), { at: [0, 0, 0] }), 0.4);
  return { wood: out, copper: [kit.place(kit.extrude(drop(0.022, 0.066), { depth: 0.01, bevel: 0.0035, segments: 2, rim: 0 }), { at: [0, high + 0.045, d + 0.01] })] };
}

export default defineAsset({
  id: "guttas-tuer",
  budget: { triangles: 55000, size: [1.24, 2.24, 0.5], tolerance: 0.14 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.05, detail: 0.15, ground: true, wall: false });
    const { wood, copper } = casing(kit), foot = shoe(kit), far = { castShadow: false }, step = (name: string, x: number) => kit.pivot(name, [x, 0, 0], kit.mesh(foot.body.clone(), "leder"), kit.mesh(foot.outline.clone(), "bild", far));
    const { wood: panels, metal, text } = leaf(kit), inner = kit.group(...meshes(kit, panels), kit.pivot("guttas-beschlag", [0, 0, 0], ...meshes(kit, metal)), kit.pivot("guttas-schild", [0, 0, 0], ...meshes(kit, text)));
    inner.position.set(-GUTTA.half, 0, -LEAF.pin);
    return kit.group(
      ...meshes(kit, { dielen: wood, "holz-dunkel": framed(kit, HOLE, 0.2), putz: [doorstep(kit, HOLE, 0.004)], kupfer: copper }),
      kit.pivot("tiefe", [0, 0, 0], kit.mesh(room(kit), "bild", far)), kit.pivot("leibung", [0, 0, 0], kit.mesh(cheeks(kit), "bild", far)),
      kit.part("lichtspalt", kit.mesh(gap(kit), "bild", far), step("schuh-links", -0.12), step("schuh-rechts", 0.02)),
      kit.pivot("guttas-blatt", [GUTTA.half, 0, LEAF.pin], inner),
      kit.hotspot("hotspot-guttas-tuer", kit.place(kit.bevelBox(1.2, 2.2, 0.24, { bevel: 0 }), { at: [0, 1.1, 0.06] })),
    );
  },
});
