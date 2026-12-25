// Tür zwischen Zimmer und Korridor: Blatt, Futter, Bekleidung auf beiden Seiten und eine ausgetretene Schwelle. Der Türsturz
// im Zimmer trägt das Zeichen des Quecksilbers. Ursprung: Mitte der Schwelle, vorn (+Z) liegt das Zimmer.
import type { BufferGeometry } from "three";
import { DOORWAY, doorTargets, fromHall, leafPivot, pintle } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import { walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { sign } from "../fenster-rund/signs.ts";
import { DOOR } from "../zimmer-huelle/measures.ts";
import { BANDS, handles, notice, straps, wood } from "./leaf.ts";

const HALF = DOOR.half, HIGH = DOOR.height, WALL = DOORWAY.wall, CASING = 0.07, FACE = 0.032;

/** Futter: kleidet die Laibung aus. Die Falzleiste hinter dem Blatt hält den Luftzug ab, unten bleibt der Spalt. */
function lining(kit: Kit): BufferGeometry[] {
  const deep = WALL + 0.03, z = -WALL / 2, at = (g: BufferGeometry, p: V3) => kit.place(g, { at: p });
  return [
    ...[-1, 1].flatMap((s) => [at(kit.refine(kit.board(0.022, HIGH, deep, { bevel: 0.003 }), 0.3), [s * (HALF - 0.009), HIGH / 2, z]), at(kit.board(0.034, HIGH - 0.02, 0.05, { bevel: 0.005 }), [s * (HALF - 0.037), HIGH / 2 - 0.01, -0.072])]),
    at(kit.board(2 * HALF, 0.022, deep, { bevel: 0.003 }), [0, HIGH - 0.009, z]), at(kit.board(2 * HALF - 0.04, 0.034, 0.05, { bevel: 0.005 }), [0, HIGH - 0.035, -0.072]),
  ];
}

/** Bekleidung einer Seite: schmale Ständer auf Sockelklötzen, darüber ein schwerer Sturz mit geschweifter Unterkante */
function casing(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], x = HALF - 0.014 + CASING / 2;
  for (const s of [-1, 1]) {
    out.push(kit.place(kit.refine(kit.board(CASING, HIGH - 0.18, FACE, { bevel: 0.006 }), 0.3), { at: [s * x, HIGH / 2 + 0.1, FACE / 2 - 0.004] }), kit.place(kit.board(CASING + 0.008, 0.2, FACE + 0.012, { bevel: 0.006 }), { at: [s * x, 0.1, FACE / 2] }));
    out.push(kit.place(kit.board(0.012, HIGH - 0.2, 0.014, { bevel: 0.004, rim: 0 }), { at: [s * (x + 0.012), HIGH / 2 + 0.1, FACE + 0.001] }));
  }
  const wide = HALF + CASING - 0.004, sweep = Array.from({ length: 25 }, (_, i): V2 => { const t = i / 12 - 1; return [t * wide, HIGH - 0.016 + 0.014 * (1 - t * t)]; });
  const lintel: V2[] = [...sweep, [wide, HIGH + 0.15], [0.17, HIGH + 0.17], [0.1, HIGH + 0.215], [-0.1, HIGH + 0.215], [-0.17, HIGH + 0.17], [-wide, HIGH + 0.15]];
  out.push(kit.place(kit.uv(kit.refine(kit.extrude(lintel, { depth: FACE + 0.018, bevel: 0.006, segments: 2, rim: 0 }), 0.07), "grain", { along: "x", offset: [2.3, 0.7] }), { at: [0, 0, -0.004] }));
  for (const s of [-1, 1]) out.push(kit.place(kit.board(wide - 0.17, 0.026, FACE + 0.046, { bevel: 0.007 }), { at: [s * (wide + 0.17) / 2, HIGH + 0.16, 0.026], rotate: [0, 0, s * -2.2] }));
  return out;
}

/** Schwelle aus Eiche, in der Mitte tief ausgetreten */
function threshold(kit: Kit): BufferGeometry {
  const g = kit.deform(kit.refine(kit.board(2 * HALF - 0.03, 0.03, WALL + 0.05, { bevel: 0.006 }), 0.05), (p) => { if (p.y > 0) p.y -= 0.008 * Math.exp(-((p.x / 0.3) ** 2)); });
  return kit.paint(kit.place(g, { at: [0, -0.003, -WALL / 2 + 0.01] }), { wear: 0.9, where: ([x, y]) => (y > 0 ? Math.exp(-((x / 0.32) ** 2)) : 0) });
}

export default defineAsset({
  id: "tuer-zimmer",
  budget: { triangles: 60000, size: [1.25, 2.6, 0.55], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.05, detail: 0.15, ground: true, wall: false });
    const frame = [...lining(kit), ...casing(kit), ...casing(kit).map((g) => fromHall(kit, g))].map((g) => walnut(kit, g, 0.45)), { sheet, ink, pins } = notice(kit), leaf = kit.merge(wood(kit)), step = threshold(kit);
    const mark = () => kit.place(sign(kit, "quecksilber", 0.13), { at: [0, HIGH + 0.1, FACE + 0.0145] });
    for (const g of [leaf, step]) g.userData.painted = true;
    return kit.group(
      kit.mesh(kit.merge(frame), "holz-dunkel"),
      kit.mesh(step, "dielen"),
      kit.mesh(kit.merge(BANDS.map((y) => pintle(kit, 1, y, 0.12))), "gusseisen"),
      kit.pivot("zeichen", [0, 0, 0], kit.mesh(kit.merge(mark(), fromHall(kit, mark())), "messing", { castShadow: false })),
      leafPivot(kit, "tuerblatt", 1,
        kit.mesh(leaf, "holz"),
        kit.mesh(kit.merge(straps(kit)), "gusseisen"),
        kit.mesh(kit.merge(...handles(kit), pins), "messing"),
        kit.mesh(sheet, "papier", { castShadow: false }),
        kit.mesh(ink, "tafel", { castShadow: false }),
      ),
      ...doorTargets(kit, "hotspot-tuer-korridor", "hotspot-tuer-zimmer"),
    );
  },
});
