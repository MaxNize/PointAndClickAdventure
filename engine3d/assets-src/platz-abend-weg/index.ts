// Der Weg zurück: vier ausgetretene Stufen und der Rest des Bogens, der über ihnen stand. Der hintere Pfeiler trägt noch den Anfang der Wölbung,
// vom vorderen ist nur der Fuß geblieben. Alles ist zur Kamera gedreht, damit man Stufen und Bogen von vorn liest. Ursprung: Mitte am Boden.
import { Matrix4 } from "three";
import { defineAsset, type V3 } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { Heap, leaning } from "../platz-mulde/body.ts";
import { EXIT, smooth } from "../platz-huelle/plan.ts";
import { hewn, lay, rubble, slate } from "../platz-abend-bruestung/stones.ts";

/** Drehung des Wegs: 0 hieße gerade zur Kamera. `SHIFT` rückt ihn vom Platz weg, damit die unterste Stufe vor der begehbaren Fläche endet. */
const TURN = 0.72, SHIFT = -0.17, STEP = { tall: 0.165, deep: 0.27, wide: 0.52, many: 4 } as const;
/** Bogen im Maßstab des alten Ausgangs, aber schmaler: lichte Halbe und Höhe der Kämpfer über dem Boden */
const ARCH = { half: EXIT.half * 0.45, spring: 1.72, thick: 0.3, deep: 0.36 } as const;
const BACK = -0.62, TOP = STEP.tall * STEP.many;

function stairs(kit: Kit, heap: Heap, frame: Matrix4): void {
  const roll = kit.rng("stufen");
  for (let i = 0; i < STEP.many; i++) {
    const front = BACK + 0.12 + STEP.deep * (STEP.many - i), deep = front - BACK + 0.34, split = (roll() - 0.5) * 0.4, y = STEP.tall * (i + 0.5);
    for (const [a, b] of [[-STEP.wide - 0.05 * roll(), split], [split, STEP.wide + 0.06 * roll()]] as const) {
      const size: V3 = [(b - a) / 2 - 0.003, STEP.tall / 2 - 0.002, deep / 2 + 0.012 * (roll() - 0.5)], skin = slate(roll);
      const at = frame.clone().multiply(leaning([(a + b) / 2, y, front - deep / 2], 0.01 * (roll() - 0.5), [0.008 * (roll() - 0.5), 1, 0.006 * roll()])), under = frame.clone().invert(), local = new Matrix4();
      lay(heap, hewn(roll, size, 3, 0.05), at, (p, n) => {
        // In der Mitte sind die Stufen von Füßen blank, an den Rändern liegt Asche.
        const e = local.makeTranslation(...p).premultiply(under).elements, tread = n[1] > 0.6 ? smooth(0.42, 0.08, Math.abs(e[12]! + 0.05)) : 0, own = skin(p, n);
        return { tone: own.tone! + 0.4 * tread, dirt: own.dirt! * 0.5 + (n[1] > 0.6 ? 0.4 * (1 - tread) : 0.1), wear: 0.25 * tread };
      }, 0.2);
    }
  }
}
/** Pfeiler aus Quadern, `tall` über dem Boden. Oben schließt der stehende mit einem Kämpfer ab, der gebrochene endet schräg. */
function pier(kit: Kit, heap: Heap, frame: Matrix4, side: 1 | -1, tall: number, whole: boolean): void {
  const roll = kit.rng(`pfeiler-${side}`), x = side * (ARCH.half + ARCH.thick / 2 + 0.03);
  for (let y = 0; y < tall - 0.05; ) {
    const h = Math.min(tall - y, 0.24 + 0.12 * roll()), last = y + h > tall - 0.05, wide = last && whole ? 0.05 : 0, size: V3 = [ARCH.thick / 2 + wide + 0.008 * roll(), h / 2 - 0.003, ARCH.deep / 2 + wide + 0.008 * roll()];
    lay(heap, hewn(roll, size, last && !whole ? 7 : 3, last && !whole ? 0.17 : 0.045), frame.clone().multiply(leaning([x + 0.008 * (roll() - 0.5), y + h / 2, BACK - 0.02], 0.03 * (roll() - 0.5), [0, 1, 0])), slate(roll), 0.2);
    y += h;
  }
}
/** Keilsteine von der Seite des stehenden Pfeilers aus, bis kurz vor den Scheitel. Der letzte hängt gebrochen über. */
function vault(kit: Kit, heap: Heap, frame: Matrix4): void {
  const roll = kit.rng("keilsteine"), many = 9, share = Math.PI / many, r = ARCH.half + ARCH.thick / 2 + 0.03;
  for (let i = 0; i < 4; i++) {
    const a = share * (i + 0.5), size: V3 = [ARCH.thick / 2 + 0.012 * roll(), (r * share) / 2 - 0.002, ARCH.deep / 2 + 0.01 * roll()], stone = hewn(roll, size, i === 3 ? 7 : 2, i === 3 ? 0.14 : 0.03);
    // Zur Mitte des Bogens hin schmaler, sonst stießen die Steine innen ineinander.
    const cut = stone.cut([-Math.sin(share / 2), Math.cos(share / 2), 0], (r - 0.006) * Math.sin(share / 2)).cut([-Math.sin(share / 2), -Math.cos(share / 2), 0], (r - 0.006) * Math.sin(share / 2));
    lay(heap, cut, frame.clone().multiply(new Matrix4().makeTranslation(Math.cos(a) * r, ARCH.spring + Math.sin(a) * r, BACK - 0.02)).multiply(new Matrix4().makeRotationZ(a)), slate(roll), 0.2);
  }
  // Rest der Übermauerung auf dem Pfeiler
  for (const [x, y, w, h] of [[0.1, 0.13, 0.17, 0.12], [0.13, 0.37, 0.14, 0.11], [0.09, 0.57, 0.11, 0.08]] as const) lay(heap, hewn(roll, [w, h, ARCH.deep / 2 - 0.02], 4, y > 0.5 ? 0.12 : 0.05), frame.clone().multiply(leaning([r + ARCH.thick / 2 + x, ARCH.spring + y, BACK - 0.02], 0.02 * (roll() - 0.5), [0, 1, 0])), slate(roll), 0.2);
}
function debris(kit: Kit, heap: Heap, frame: Matrix4): void {
  const roll = kit.rng("schutt");
  // Zwei Keilsteine liegen, wo sie hingefallen sind: neben den Stufen, nicht darauf.
  for (const [x, z, spin, up] of [[-0.72, 0.42, 0.5, [0.3, 1, 0.2]], [-0.78, 0.02, 1.9, [-0.15, 0.6, 0.7]]] as const) lay(heap, hewn(roll, [0.15, 0.09, 0.17], 4, 0.05), frame.clone().multiply(leaning([x, 0.1, z], spin, up)), slate(roll), 0.2);
  for (let i = 0; i < 22; i++) { const { body, half } = rubble(roll, 0.02 + 0.06 * roll() ** 2), left = i < 15; lay(heap, body, frame.clone().multiply(leaning([left ? -0.95 + 0.38 * roll() : 0.6 + 0.2 * roll(), half[1] * 0.5, -0.4 + (left ? 1.1 : 0.7) * roll()], roll() * 7, [roll() - 0.5, 1.5, roll() - 0.5])), slate(roll)); }
}
export default defineAsset({
  id: "platz-abend-weg",
  budget: { triangles: 13000, size: [2, 2.6, 2.25], tolerance: 0.15 },
  build(kit) {
    kit.ambient({ growth: 0.1 });
    const heap = new Heap(), frame = new Matrix4().makeTranslation(SHIFT, 0, 0).multiply(new Matrix4().makeRotationY(TURN));
    stairs(kit, heap, frame); pier(kit, heap, frame, 1, ARCH.spring, true); pier(kit, heap, frame, -1, TOP + 0.42, false); vault(kit, heap, frame); debris(kit, heap, frame);
    return kit.group(kit.part("heute-weg", kit.mesh(kit.uv(heap.done(), "wall"), "putz"), kit.hotspot("hotspot-zurueck", kit.place(kit.bevelBox(1.7, 2.4, 1.3, { bevel: 0 }), { at: [SHIFT, 1.2, 0], rotate: [0, (TURN * 180) / Math.PI, 0] }))));
  },
});
