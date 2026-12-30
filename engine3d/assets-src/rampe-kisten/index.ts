// Kisten auf der Ladebank des Ausgangs: vorn eine offene voller Rüben, dahinter auf einer flachen vier kleine Kessel, rechts zwei vernagelte
// übereinander. Ein Klickkörper für alle. Ursprung: Mitte der Standfläche auf der Bank, zur Wand hin ist z negativ.
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { type Crate, crate } from "../kisten/crate.ts";
import { kettle, type Turnip, turnip } from "./goods.ts";

/** Kisten mit Ort und Drehung. In `beds` liegen Rüben, dahinter stehen auf `low` die Kessel. */
const OPEN = { size: [0.62, 0.3, 0.42] as V3, at: [-0.37, 0, 0.2] as V3, turn: -3 } as const, LOW = 0.36;
const CRATES: readonly (Omit<Crate, "seed"> & { at: V3; turn: number })[] = [
  { ...OPEN, boards: 3, tone: 0.15 },
  { size: [0.66, LOW, 0.32], boards: 3, lid: true, at: [-0.37, 0, -0.23], turn: 1, tone: -0.15 },
  { size: [0.6, 0.46, 0.5], boards: 4, lid: true, at: [0.35, 0, 0.02], turn: 5, tone: -0.05, nails: ["vorn", "links"] },
  { size: [0.52, 0.36, 0.42], boards: 3, lid: true, at: [0.31, 0.462, -0.01], turn: -9, tone: 0.2, nails: ["vorn", "links"] },
];
const KETTLES: readonly [r: number, at: V3, turn: number, lean: number][] = [[0.105, [-0.6, LOW, -0.24], 24, 6], [0.088, [-0.4, LOW, -0.19], -30, 62], [0.1, [-0.19, LOW, -0.25], 12, -4], [0.068, [-0.28, LOW, -0.12], 70, 80]];

/** Haufen: unten dicht, zur Mitte hoch, dazu zwei, die herausgefallen sind */
function heap(kit: Kit): Turnip[] {
  const roll = kit.rng("rueben"), out: Turnip[] = [], [w, h, d] = OPEN.size;
  const add = (at: V3, r: number, turn: V3) => out.push(turnip(kit, r, at, turn, out.length + 1));
  for (const [n, rows, y, reach] of [[6, 4, h - 0.035, 1], [4, 3, h + 0.035, 0.72], [3, 1, h + 0.095, 0.42]] as const) for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) {
    const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, v = rows > 1 ? (k / (rows - 1)) * 2 - 1 : 0, r = 0.047 + 0.014 * roll();
    add([OPEN.at[0] + u * reach * (w / 2 - 0.085) + 0.02 * (roll() - 0.5), y + 0.02 * (roll() - 0.5), OPEN.at[2] + v * reach * (d / 2 - 0.08) + 0.02 * (roll() - 0.5)], r, [(i + k) % 3 ? 15 + 45 * roll() : -95 + 35 * roll(), 0, 90 * (roll() - 0.5)]);
  }
  add([-0.02, 0.046, 0.36], 0.05, [70, 0, -50]); add([0.1, 0.05, 0.41], 0.054, [-80, 0, 35]);
  return out;
}

export default defineAsset({
  id: "rampe-kisten",
  budget: { triangles: 40000, size: [1.4, 0.83, 0.85], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.2, wall: false });
    const boxes = CRATES.map(({ at, turn, ...spec }, i) => { const c = crate(kit, { ...spec, seed: `rampenkiste-${i}` }); return { wood: kit.place(c.wood, { rotate: [0, turn, 0], at }), nails: kit.place(c.nails, { rotate: [0, turn, 0], at }) }; });
    const roots = heap(kit), pots = KETTLES.map((k) => kettle(kit, ...k)), click = (size: V3, at: V3) => kit.place(kit.bevelBox(...size, { bevel: 0 }), { at });
    const strap = kit.place(kit.bevelBox(0.05, 0.47, 0.006, { bevel: 0.0015, segments: 1, rim: 0 }), { at: [0.35, 0.235, 0.274], rotate: [0, 5, 0] });
    return kit.group(
      kit.mesh(kit.merge(boxes.map((b) => b.wood)), "holz"), kit.mesh(kit.merge([...boxes.map((b) => b.nails), kit.paint(strap, { wear: 0.4, dirt: 0.4 })]), "nietenstahl"),
      kit.mesh(kit.merge(roots.map((t) => t.root)), "papier"), kit.mesh(kit.merge(roots.map((t) => t.crown)), "pappe"), kit.mesh(kit.merge(roots.map((t) => t.stalks)), "holz"),
      kit.mesh(kit.merge([pots[0]!, pots[2]!, pots[3]!].flat()), "kupfer"), kit.mesh(kit.merge(pots[1]!), "gusseisen"),
      kit.hotspot("hotspot-kisten", kit.merge(click([0.72, 0.66, 0.92], [-0.37, 0.33, 0]), click([0.68, 0.86, 0.6], [0.34, 0.43, 0.02]))),
    );
  },
});
