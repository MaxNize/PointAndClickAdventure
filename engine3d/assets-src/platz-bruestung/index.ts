// Die Brüstung am Rand der Mulde: ein Sockel, zwei Lagen Quader mit ungleichen Fugen und eine Deckplatte mit Abplatzern. In der Mitte haben
// Hände die Oberkante blank gerieben und flach ausgeschliffen. Davor sitzt die Tafel, ihre Inschrift ist die aus room.json.
import type { BufferGeometry } from "three";
import { defineAsset, type V2, type V3 } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, MID, RAIL, smooth } from "../platz-huelle/plan.ts";
import { Body, Heap, leaning } from "../platz-mulde/body.ts";

const Z = RAIL.z - RAIL.deep / 2, LINES = ["Einmal in der Woche.", "Sonst schweigt der Platz."] as const;
/** Wo die meisten Hände liegen, 0 bis 1 */
const hands = (x: number) => smooth(3.4, 0.5, Math.abs(x - MID + 0.8));

/** Eine Lage aus Quadern verschiedener Breite. Ecken sind abgeplatzt, einzelne Steine stehen ein wenig vor. */
function course(kit: Kit, heap: Heap, [y0, y1]: V2, deep: number, [least, more]: V2, seed: string, mesh = 0.35): void {
  const roll = kit.rng(seed);
  for (let x: number = RAIL.from; x < RAIL.to - 0.05; ) {
    const rest = RAIL.to - x, wide = rest < least + more ? rest : least + more * roll(), joint = 0.005 + 0.013 * roll() ** 2, half: V3 = [wide / 2 - joint, (y1 - y0) / 2 - 0.004, deep / 2 + 0.012 * (roll() - 0.5)];
    let stone = Body.box(...half);
    const size = Math.hypot(...half);
    // Kanten gebrochen: vorn oben immer, die Ecken je Stein verschieden stark
    for (const [a, b, c, off] of [[0, 1, 1, 0.014], [0, -1, 1, 0.01], [1, 0, 1, 0.012], [-1, 0, 1, 0.012], [0, 1, -1, 0.014]] as const) stone = stone.cut([a, b, c], (Math.abs(a) * half[0] + Math.abs(b) * half[1] + Math.abs(c) * half[2]) / Math.SQRT2 - off * (0.6 + 0.8 * roll()));
    for (let k = 0; k < 3; k++) { const way: V3 = [roll() < 0.5 ? -1 : 1, (roll() - 0.3) * 1.6, 0.5 + 0.8 * roll()], l = Math.hypot(...way); stone = stone.cut(way, (Math.abs(way[0]) * half[0] + Math.abs(way[1]) * half[1] + way[2] * half[2]) / l - (roll() < 0.55 ? 0.012 : 0.03 + 0.07 * roll()) * Math.min(1, size)); }
    heap.put(stone, leaning([x + wide / 2, (y0 + y1) / 2, Z + 0.007 * (roll() - 0.5)], 0.008 * (roll() - 0.5), [0.008 * (roll() - 0.5), 1, 0]), { tone: -0.95 + 0.34 * roll(), dirt: 0.25 * roll() }, mesh, () => -9);
    x += wide;
  }
}
/** Tafel mit vertieftem Feld, die Schrift ist gemeißelt. Unten rechts fehlt eine Ecke. */
function tablet(kit: Kit): BufferGeometry {
  const front = 0.05, plate = kit.bevelBox(2.4, 0.46, 2 * front, { bevel: 0.01 }), field = kit.place(kit.bevelBox(2.28, 0.345, 0.03, { bevel: 0 }), { at: [0, 0, front] });
  const words = LINES.map((line, i) => kit.place(kit.text7(line, { height: 0.092, depth: 0.05, weight: 0.17, spacing: 0.26, bevel: 0 }), { at: [0, i ? -0.128 : 0.036, front - 0.034] })), lost = kit.place(kit.bevelBox(0.3, 0.16, 0.3, { bevel: 0 }), { at: [1.24, -0.25, 0.02], rotate: [12, 8, 38] });
  const stone = kit.csg.cut(plate, [field, ...words, lost]);
  // In den Buchstaben sitzt der Schmutz von Jahrhunderten.
  return kit.place(kit.paint(kit.paint(stone, { tone: -0.5 }), { dirt: 1, tone: -1, where: ([, , z]) => (z < front - 0.017 && z > 0.005 ? 1 : 0) }), { at: [MID - 0.7, 0.35, RAIL.z - 0.03], rotate: [-1.2, 0, 0] });
}
export default defineAsset({
  id: "platz-bruestung",
  budget: { triangles: 40000, size: [11.7, 0.8, 0.6], tolerance: 0.3 },
  build(kit) {
    const heap = new Heap();
    course(kit, heap, [0, 0.16], RAIL.deep, [1.1, 0.9], "sockel"); course(kit, heap, [0.16, 0.42], RAIL.deep - 0.09, [0.5, 0.55], "lage-1"); course(kit, heap, [0.42, 0.655], RAIL.deep - 0.09, [0.6, 0.6], "lage-2"); course(kit, heap, [0.655, RAIL.tall], RAIL.deep + 0.02, [1.2, 0.8], "decke", 0.13);
    const stone = heap.done(), p = stone.attributes.position!, c = stone.attributes.color!;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), top = smooth(0.7, RAIL.tall - 0.004, y), blank = hands(x) * top * (0.7 + 0.5 * kit.noise(x * 3, p.getZ(i) * 4, 2));
      if (y > 0.7) p.setY(i, y - 0.014 * hands(x) * top * (0.4 + 0.6 * kit.noise(x * 1.6, 0, 9)));
      c.setY(i, clamp(c.getY(i) + 0.55 * blank + 0.12 * top)); c.setZ(i, clamp(c.getZ(i) * (1 - blank) + 0.35 * smooth(0.2, 0, y))); c.setW(i, clamp(c.getW(i) + 0.3 * blank));
    }
    return kit.group(kit.mesh(kit.uv(kit.merge(stone, tablet(kit)), "wall"), "putz"));
  },
});
