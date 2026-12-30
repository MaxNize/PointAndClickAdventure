// Tür zwischen Gang und Büro: ein Blatt aus Rahmen und vier Füllungen, streng gerade, ohne Schild. Unter ihm bleibt ein Spalt von 3 cm.
// Ursprung: Mitte der Öffnung am Boden, in der Wandfläche des Büros, +Z zeigt in den Raum. Dahinter 30 cm Wand, dann der Gang.
// `part:tuer-schatten`: zwei Schuhe im Gang, dicht vor dem Blatt. Aus dem Raum sieht man nur, was sie vom Licht im Spalt wegnehmen.
import type { BufferGeometry } from "three";
import { DOOR } from "../buero-huelle/measures.ts";
import { lath } from "../buero-huelle/lath.ts";
import { knuckle, leafPivot, own, pintle } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import { panel } from "../kit/joinery.ts";
import type { Kit } from "../kit/types.ts";

const { half, height, deep, gap } = DOOR, LINING = 0.03, WIDE = 2 * (half - LINING) - 0.008, TOP = height - LINING - 0.005, HIGH = TOP - gap, THICK = 0.04;
/** Mitte zwischen den Schuhen (m, nach rechts vom Raum aus) und Abstand hinter der Wandfläche */
export const SHOES = { x: 0.21, apart: 0.12, heel: -0.35 } as const;

const wooden = (kit: Kit, w: number, h: number, d: number, x: number, y: number, z: number, tone = 0): BufferGeometry => lath(kit, [w, h, d], [x, y, z], { tone, bevel: 0.0035, wear: 0.32, ends: true });
/** Eine Seite des Blatts, in der Ebene z = 0 mit Blick nach +Z */
function side(kit: Kit, seed: string): BufferGeometry[] {
  const stile = 0.115, d = 0.012, inner = WIDE - 2 * stile, rails = [[gap, 0.2], [0.95, 0.15], [TOP - 0.12, 0.12]] as const, out: BufferGeometry[] = [], field = (inner - 0.1) / 2;
  for (const s of [-1, 1]) out.push(wooden(kit, stile, HIGH, d, s * (WIDE / 2 - stile / 2), gap + HIGH / 2, -d / 2, 0.05));
  for (const [y, h] of rails) out.push(wooden(kit, inner - 0.002, h, d, 0, y + h / 2, -d / 2 - 0.0003, -0.05));
  for (const k of [0, 1] as const) {
    const lo = rails[k][0] + rails[k][1], hi = rails[k + 1]![0], mid = (lo + hi) / 2;
    out.push(wooden(kit, 0.1, hi - lo - 0.002, d, 0, mid, -d / 2 - 0.0002, 0.1));
    for (const s of [-1, 1]) {
      const { frame, field: face } = panel(kit, field, hi - lo, { deep: 0.0115, grain: "y", step: 0.24, seed: `${seed}${k}${s}` }), at = { at: [s * (0.05 + field / 2), mid, 0] as [number, number, number] };
      out.push(own(kit.paint(kit.place(frame, at), { tone: -0.15 })), own(kit.paint(kit.place(face, at), { tone: 0.05 + 0.1 * s })));
    }
  }
  return out;
}
/** Rahmen: Futter in der Wand, Anschlag hinter dem Blatt, Bekleidung auf beiden Seiten. Eine Schwelle gibt es nicht. */
function frame(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], stop = -THICK - 0.012, wide = 0.12;
  for (const s of [-1, 1]) {
    out.push(wooden(kit, LINING, height - 0.001, deep - 0.002, s * (half - LINING / 2), height / 2, -deep / 2, -0.25), wooden(kit, 0.016, height - LINING, 0.02, s * (half - LINING - 0.008), (height - LINING) / 2, stop, -0.3));
    for (const z of [0.022, -deep - 0.022]) out.push(wooden(kit, wide, height, 0.05, s * (half + wide / 2 - 0.012), height / 2, z, -0.1), wooden(kit, wide + 0.02, 0.17, 0.062, s * (half + wide / 2 - 0.012), 0.085, z, -0.2));
  }
  out.push(wooden(kit, 2 * half, LINING, deep - 0.003, 0, height - LINING / 2, -deep / 2, -0.25), wooden(kit, 2 * (half - LINING), 0.016, 0.02, 0, height - LINING - 0.008, stop, -0.3));
  for (const z of [0.022, -deep - 0.022]) out.push(wooden(kit, 2 * half + 2 * wide - 0.02, 0.13, 0.054, 0, height + 0.052, z, -0.05), wooden(kit, 2 * half + 2 * wide + 0.05, 0.03, 0.085, 0, height + 0.13, z, 0.1));
  return out;
}
/** Drücker, Schild und Schlüsselloch einer Seite */
function handle(kit: Kit, z: number, s: 1 | -1): BufferGeometry[] {
  const x = -WIDE / 2 + 0.062, y = 1.04;
  return [
    kit.place(kit.bevelBox(0.046, 0.23, 0.006, { bevel: 0.002 }), { at: [x, y - 0.03, z + s * 0.003] }),
    kit.tube([[x, y, z], [x, y, z + s * 0.045], [x + 0.03, y, z + s * 0.055], [x + 0.115, y - 0.006, z + s * 0.053]], 0.0085, { bend: 0.016, bendSegments: 4, radial: 10 }),
    kit.place(kit.bevelBox(0.008, 0.022, 0.003, { bevel: 0 }), { at: [x, y - 0.095, z + s * 0.0065] }),
  ];
}
/** Schuh und Hosenbein, Spitze zur Tür */
function shoe(kit: Kit, x: number): { leather: BufferGeometry; cloth: BufferGeometry } {
  const sole = kit.extrude([[-0.02, 0], [0.265, 0], [0.284, 0.018], [0.268, 0.045], [0.17, 0.066], [0.11, 0.108], [0, 0.115], [-0.022, 0.06]], { depth: 0.09, bevel: 0.016, segments: 2, rim: 0, center: true });
  return { leather: kit.place(sole, { at: [x, 0.001, SHOES.heel], rotate: [0, -90, 0] }), cloth: kit.place(kit.lathe([[0.056, 0.085], [0.064, 0.09], [0.062, 0.3], [0.07, 0.52], [0.082, 0.78], [0, 0.79]], { segments: 14, bevel: 0 }), { at: [x, 0, SHOES.heel + 0.05] }) };
}

export default defineAsset({
  id: "buero-tuer",
  budget: { triangles: 15000, size: [1.39, 2.45, 0.45], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.05, detail: 0.12, ground: true, wall: false });
    const front = side(kit, "innen"), back = side(kit, "aussen").map((g) => own(kit.place(g, { at: [0, 0, -THICK], rotate: [0, 180, 0] }))), core = wooden(kit, WIDE - 0.004, HIGH - 0.004, THICK - 0.024, 0, gap + HIGH / 2, -THICK / 2, -0.3);
    const shoes = [-1, 1].map((s) => shoe(kit, SHOES.x + s * SHOES.apart)), hinges = [0.32, 1.15, 1.98];
    return kit.group(
      kit.pivot("buero-tuer-rahmen", [0, 0, 0], kit.mesh(own(kit.merge(frame(kit))), "holz-dunkel"), kit.mesh(kit.merge(hinges.map((y) => pintle(kit, -1, y))), "gusseisen")),
      leafPivot(kit, "tuerblatt", -1,
        kit.mesh(own(kit.merge([...front, ...back, core])), "holz-dunkel"),
        kit.mesh(kit.merge([...hinges.map((y) => knuckle(kit, -1, y)), ...handle(kit, 0, 1), ...handle(kit, -THICK, -1)]), "gusseisen")),
      // Das Teil erscheint mit `show`, die Schuhe rücken mit `pose`: zwei Antriebe, zwei Knoten
      kit.part("tuer-schatten", kit.pivot("tuer-schuhe", [0, 0, 0], kit.mesh(kit.merge(shoes.map((s) => s.leather)), "leder"), kit.mesh(kit.merge(shoes.map((s) => s.cloth)), "stoff"))),
      kit.hotspot("hotspot-tuer", kit.place(kit.bevelBox(1.2, 2.4, 0.5, { bevel: 0 }), { at: [0, height / 2, 0.02] })),
    );
  },
});
