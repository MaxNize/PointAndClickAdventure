// Ein Stück der alten Brüstung, das abgerutscht ist: 4 m lang, in der Mitte gerissen, die rechte Hälfte tiefer und stärker geneigt. Rechts ist es
// abgebrochen, davor liegen eine Deckplatte und Bruch. Die Deckplatten sind blank von den Händen vieler Jahre.
import { Matrix4, Vector3 } from "three";
import { defineAsset, type V2, type V3 } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, RAIL, smooth } from "../platz-huelle/plan.ts";
import { Heap, leaning } from "../platz-mulde/body.ts";
import { hewn, lay, rubble, slate } from "./stones.ts";

/** Lagen wie an der alten Brüstung: Sockel, zwei Lagen Quader, Deckplatte. Rechts endet jede woanders, dort ist sie gebrochen. */
const COURSES: readonly { y: V2; deep: number; wide: V2; ends: V2 }[] = [
  { y: [0, 0.16], deep: RAIL.deep, wide: [0.75, 0.5], ends: [-1.98, 1.98] }, { y: [0.16, 0.42], deep: RAIL.deep - 0.09, wide: [0.42, 0.4], ends: [-1.93, 1.86] },
  { y: [0.42, 0.655], deep: RAIL.deep - 0.09, wide: [0.45, 0.45], ends: [-1.96, 1.5] }, { y: [0.655, RAIL.tall], deep: RAIL.deep + 0.02, wide: [0.8, 0.4], ends: [-1.99, 1.12] },
];
const CRACK = 0.28;
/** Lage der Hälften: links kaum gesackt, rechts tiefer und nach hinten gekippt */
const half = (right: boolean): Matrix4 => {
  const turn = leaning([0, right ? -0.045 : 0, right ? -0.03 : 0], right ? -0.035 : 0.012, right ? [0.062, 1, -0.075] : [-0.012, 1, -0.022]);
  return right ? turn.multiply(new Matrix4().makeTranslation(0.03, 0, 0)) : turn;
};
/** Wo die meisten Hände lagen */
const hands = (x: number) => smooth(1.7, 0.2, Math.abs(x + 0.55));

function wall(kit: Kit, heap: Heap): void {
  const sides = [half(false), half(true)] as const, at = new Matrix4(), v = new Vector3();
  COURSES.forEach(({ y, deep, wide, ends }, row) => {
    const roll = kit.rng(`lage-${row}`), top = row === 3;
    for (let x = ends[0]; x < ends[1] - 0.1; ) {
      // Der Riss läuft durch eine Fuge jeder Lage, Stein für Stein versetzt.
      const crack = CRACK + (row - 1.5) * 0.13, stop = x < crack - 0.1 ? crack : ends[1], left = stop - x, w = left < wide[0] + wide[1] ? left : wide[0] + wide[1] * roll(), size: V3 = [w / 2 - 0.004 - 0.006 * roll(), (y[1] - y[0]) / 2 - 0.004, deep / 2 + 0.01 * (roll() - 0.5)], last = x + w > ends[1] - 0.02;
      const stone = hewn(roll, size, last ? 7 : top ? 2 : 3, last ? 0.16 : 0.045), base = sides[x < crack - 0.1 ? 0 : 1], under = base.clone().invert(), skin = slate(roll);
      at.copy(base).multiply(leaning([x + w / 2, (y[0] + y[1]) / 2, 0.01 * (roll() - 0.5)], 0.012 * (roll() - 0.5), [0.006 * (roll() - 0.5), 1, 0]));
      lay(heap, stone, at, (p, n) => {
        const own = skin(p, n), local = v.set(...p).applyMatrix4(under), blank = top ? clamp(hands(local.x) * smooth(0.7, RAIL.tall - 0.006, local.y) * (0.65 + 0.5 * kit.noise(local.x * 3, local.z * 4, 2))) : 0;
        return { tone: own.tone! + 0.62 * blank, dirt: own.dirt! * (1 - blank), wear: 0.4 * blank };
      }, top ? 0.12 : 0.3);
      x += w;
    }
  });
}
function fallen(kit: Kit, heap: Heap): void {
  const roll = kit.rng("bruch"), slab: V3 = [0.36, 0.06, 0.25];
  // Eine Deckplatte ist nach vorn gefallen und lehnt am Sockel.
  lay(heap, hewn(roll, slab, 4, 0.11), leaning([1.5, 0.2, 0.33], 0.24, [0.1, 0.62, 0.78]), slate(roll), 0.14);
  for (let i = 0; i < 26; i++) {
    const near = i < 17, x = near ? 1.45 + 0.62 * (roll() + roll() - 0.8) : -1.8 + 3.4 * roll(), z = 0.3 + 0.2 * roll(), size = near ? 0.03 + 0.085 * roll() ** 2 : 0.018 + 0.03 * roll(), { body, half: h } = rubble(roll, size);
    lay(heap, body, leaning([Math.min(1.9, x), h[1] * 0.55, z], roll() * 7, [roll() - 0.5, 1.6, roll() - 0.5]), slate(roll), 0.3);
  }
}
export default defineAsset({
  id: "platz-abend-bruestung",
  budget: { triangles: 13000, size: [4, 0.95, 0.9], tolerance: 0.15 },
  build(kit) {
    kit.ambient({ growth: 0.15 });
    const heap = new Heap();
    wall(kit, heap); fallen(kit, heap);
    return kit.group(kit.part("heute-bruestung", kit.mesh(kit.uv(heap.done(), "wall"), "putz"), kit.hotspot("hotspot-bruestung", kit.place(kit.bevelBox(4, 0.86, 0.62, { bevel: 0 }), { at: [0, 0.43, 0] }))));
  },
});
