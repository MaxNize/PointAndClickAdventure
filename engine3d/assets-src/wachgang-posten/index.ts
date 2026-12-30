// Was ein Wächter an seinem Pfeiler zurücklässt, wenn er weggeht: ein Zinnbecher auf dem Sockel, daneben ein Krug.
// Raumfest, Ursprung = Ecke hinten links wie in base.json. Je Posten ein Raumteil `posten-N-leer` mit dem Klickkörper.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { PIER, PIERS } from "../wachgang-huelle/plan.ts";

/** Oberkante und Vorsprung des Pfeilersockels in der Hülle */
export const LEDGE = { top: 0.312, out: 0.06 } as const;
const handle = (kit: Kit, points: readonly V2[], r: number): BufferGeometry => kit.tube(points.map(([x, y]): V3 => [x, y, 0]), r, { bend: 0.02, radial: 7 });

function mug(kit: Kit): BufferGeometry {
  const body = kit.lathe([[0, 0], [0.033, 0], [0.034, 0.006], [0.031, 0.012], [0.029, 0.06], [0.0305, 0.098], [0.0325, 0.104], [0.0295, 0.104], [0.027, 0.06], [0.028, 0.012], [0, 0.01]], { segments: 22, bevel: 0, crease: 35 });
  return kit.paint(kit.merge(body, handle(kit, [[0.029, 0.084], [0.052, 0.082], [0.055, 0.05], [0.029, 0.026]], 0.0042)), { tone: -0.35, wear: 0.4, dirt: 0.15 });
}
function jug(kit: Kit): BufferGeometry {
  const body = kit.lathe([[0, 0], [0.056, 0], [0.06, 0.008], [0.078, 0.07], [0.08, 0.11], [0.066, 0.17], [0.043, 0.205], [0.04, 0.23], [0.049, 0.256], [0.044, 0.257], [0.035, 0.23], [0.037, 0.205], [0, 0.18]], { segments: 26, bevel: 0, crease: 40 });
  return kit.paint(kit.merge(body, handle(kit, [[0.043, 0.226], [0.088, 0.222], [0.1, 0.17], [0.074, 0.125]], 0.0075)), { tone: 0.35, dirt: 0.1 });
}

export default defineAsset({
  id: "wachgang-posten",
  budget: { triangles: 3000, size: [7.1, 0.42, 0.23] },
  build(kit) {
    kit.ambient({ distance: 0.1, growth: 0, wall: false });
    const cup = mug(kit), can = jug(kit), put = (g: BufferGeometry, at: V3, turn: number) => { const set = kit.place(g, { at, rotate: [0, turn, 0] }); set.userData.painted = true; return set; };
    // Beide stehen auf der Seite, von der der Wächter kommt: Von der Kamera aus verdeckt er sie nicht, wenn er zurückgeht.
    return kit.group(...[PIERS[1], PIERS[3]].map((x, i) => kit.part(`posten-${i + 1}-leer`,
      kit.mesh(put(cup, [x + 0.16, LEDGE.top, PIER.front + 0.036], -35 + 60 * i), "eisen-matt"),
      kit.mesh(put(can, [x + 0.38 - 0.7 * i, 0, PIER.front + LEDGE.out + 0.09], 20 + 130 * i), "stein"),
      kit.hotspot(`hotspot-posten-${i + 1}`, kit.place(kit.bevelBox(0.5, 1.5, 0.12, { bevel: 0 }), { at: [x, 0.9, PIER.front + LEDGE.out] })),
    )));
  },
});
