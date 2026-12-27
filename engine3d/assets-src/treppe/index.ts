// Treppe am Ende des Lehrgangs: Steinstufen mit blanker Mitte, Geländer, und am Pfosten der Wegweiser mit einer Laterne darauf.
// Ursprung: Fuß der Treppe an der Rückwand. Im Raum steht sie 2 m links der rechten Wand.
import type { BufferGeometry, Mesh } from "three";
import { cast, studs } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { ink } from "../kit/ink.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lantern } from "../lehrgang-leuchten/lantern.ts";
import { plankOf } from "../lehrsaal-huelle/slab.ts";
import { banister, RAIL, RUN, stairs } from "./stairs.ts";

/** Wohin die Treppe führt, von oben nach unten. Ein Test vergleicht die Liste mit den Wegen des Inhalts. */
export const SIGNS = ["Festsaal", "Zimmer", "Prüfungssaal"] as const;
const POST = { x: 0.04, w: 0.11, h: 2.44 } as const, LETTER = 0.08, BOARD = 0.142, FRONT = RAIL.z + POST.w / 2;

/** Ein Brett als Pfeil, am Pfosten festgenagelt, die Schrift hell eingelassen */
function sign(kit: Kit, name: string, i: number): { wood: BufferGeometry; paint: BufferGeometry[]; nails: BufferGeometry } {
  const text = ink(kit.text7(name, { height: LETTER, depth: 0.004, weight: 0.17, align: "left", bevel: 0 }));
  text.computeBoundingBox();
  const w = text.boundingBox!.max.x + 0.16, h = BOARD / 2, tip = w + 0.17, outline: V2[] = [[-0.05, -h], [w + 0.09, -h + 0.004], [tip, 0.004], [w + 0.085, h], [-0.055, h - 0.003], [-0.035, 0.012]];
  const y = 2.31 - i * 0.165, z = FRONT + 0.002 + (i % 2) * 0.003, lean = [1.4, -1.1, 0.7][i], put = (g: BufferGeometry, at: V3) => kit.place(kit.place(g, { at }), { at: [POST.x - 0.05, y, z], rotate: [0, 0, lean] });
  const wood = kit.uv(kit.extrude(outline, { depth: 0.024, bevel: 0.005, segments: 1, rim: 0.012 }), "grain", { along: "x", offset: [i * 1.7, i * 0.6] }), arrow = ink(kit.text7("→", { height: LETTER * 0.8, depth: 0.004, weight: 0.2, align: "left", bevel: 0 }));
  return {
    wood: kit.paint(kit.paintWear(put(wood, [0, 0, 0]), { amount: 0.7, dirt: 0.4 }), { tone: [-0.3, -0.55, -0.2][i] }),
    paint: [put(text, [0.135, -LETTER / 2, 0.0215]), put(kit.place(arrow, { rotate: [0, 0, 39] }), [w + 0.02, -LETTER * 0.62, 0.0215])],
    nails: put(studs([[-0.022, 0.03], [0.1, -0.03]].map(([u, v]): readonly [V3, V3] => [[u + 0.012, v, 0.024], [0, 0, 1]]), 0.008), [0, 0, 0]),
  };
}
/** Pfosten mit Sockel, Halsring und Teller für die Laterne */
function newel(kit: Kit): BufferGeometry[] {
  const at = (y: number, w: number, h: number) => kit.paint(kit.uv(kit.place(kit.bevelBox(w, h, w, { bevel: 0.012, segments: 1, rim: 0 }), { at: [POST.x, y + h / 2, RAIL.z] }), "grain", { along: "y" }), { tone: -0.15 });
  const sides = [0, 90, 180, 270].map((a) => kit.place(kit.place(plankOf(kit, POST.w, POST.h - 0.1, 0.03, { bevel: 0.012, rows: 14, hewn: 3 + a, tone: -0.1 }), { at: [0, POST.h / 2, POST.w / 2 - 0.015] }), { rotate: [0, a, 0], at: [POST.x, 0, RAIL.z] }));
  return [at(0, 0.16, 0.24), at(0.24, 0.135, 0.03), at(1.72, 0.128, 0.03), at(POST.h - 0.06, 0.13, 0.03), at(POST.h - 0.03, 0.2, 0.03), ...sides];
}
/** Klickkörper: Stufen samt Geländer, die Wand dahinter und die Bretter. Mindestens so groß wie die Graukästen. */
function target(kit: Kit): Mesh {
  const box = (a: V3, b: V3) => kit.place(kit.bevelBox(b[0] - a[0], b[1] - a[1], b[2] - a[2], { bevel: 0 }), { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] });
  const columns = Array.from({ length: RUN.steps }, (_, i) => box([i * RUN.go, 0, 0.02], [(i + 1) * RUN.go, Math.min(3.13, RAIL.at((i + 1) * RUN.go) + 0.08), 1.1]));
  return kit.hotspot("hotspot-treppe", kit.merge([...columns, box([0, 0, 0], [2, 3.27, 0.03]), box([1.5, 1.6, 0], [2.001, 3.28, 1.1]), box([-0.08, 1.87, 1], [0.95, POST.h, 1.12])]));
}
export default defineAsset({
  id: "treppe",
  budget: { triangles: 55000, size: [2.13, 3.28, 1.13], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.15, wall: false });
    const boards = SIGNS.map((name, i) => sign(kit, name, i)), lamp = lantern(kit, [POST.x, POST.h, RAIL.z], 0);
    const letters = kit.paint(kit.merge(boards.flatMap((b) => b.paint)), { tone: 1, dirt: 0 });
    letters.userData.painted = true;
    return kit.group(
      // Sandstein wie in der Hülle: `stein` hat helle Adern
      kit.mesh(Object.assign(kit.merge(stairs(kit)), { userData: { painted: true } }), "putz"),
      kit.pivot("gelaender", [0, 0, 0], kit.mesh(kit.merge([...banister(kit), ...newel(kit)]), "holz-dunkel")),
      kit.pivot("wegweiser", [0, 0, 0], kit.mesh(kit.merge(boards.map((b) => b.wood)), "holz"), kit.mesh(letters, "papier", { castShadow: false }), kit.mesh(cast(kit.merge(boards.map((b) => b.nails))), "gusseisen")),
      kit.pivot("treppenlaterne", [0, 0, 0], ...lamp.body), kit.part("treppenlaterne-an", lamp.flame),
      target(kit),
    );
  },
});
