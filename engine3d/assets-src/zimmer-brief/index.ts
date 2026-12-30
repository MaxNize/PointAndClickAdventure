// Umschlag, den jemand unter der Zimmertür durchgeschoben hat (Kapitel 2): zugeklebt, ohne Siegel und ohne Namen. Er liegt mit der Klappe nach
// oben, eine Ecke steht hoch, der Rand ist vom Türspalt staubig. Ursprung: Mitte des Umschlags auf dem Boden.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { paper, type PaperSpec } from "../kit/paper.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const WIDE = 0.22, HIGH = 0.14, HALF = WIDE / 2, E = 0.0012;
const SPEC = { wide: WIDE, high: HIGH, seed: "umschlag", worn: 0.22, step: 0.011, folds: { y: [[0.092, 0.0012]] }, curl: (x: number, y: number) => 0.012 * Math.max(0, (x / HALF + y / HIGH - 1.05) / 0.95) ** 2 + 0.004 * Math.max(0, -x / HALF - 0.4) ** 2 } satisfies PaperSpec;
/** Laschen in der Reihenfolge, in der sie übereinander kleben: links, rechts, unten, zuletzt die Klappe */
const LAPS: readonly { outline: readonly V2[]; tone: number }[] = [
  { outline: [[-HALF + E, E], [-0.012, 0.066], [-HALF + E, HIGH - E]], tone: 0.1 }, { outline: [[HALF - E, HIGH - E], [0.012, 0.066], [HALF - E, E]], tone: 0.1 },
  { outline: [[-HALF + E, E], [HALF - E, E], [0.008, 0.076], [-0.008, 0.076]], tone: 0.3 }, { outline: [[HALF - E, HIGH - E], [-HALF + E, HIGH - E], [-0.01, 0.051], [0, 0.046], [0.01, 0.051]], tone: 1.15 },
];
/** Abstand zur nächsten Kante des Umrisses */
const rim = (outline: readonly V2[], x: number, y: number): number => Math.min(...outline.map(([ax, ay], i) => {
  const [bx, by] = outline[(i + 1) % outline.length]!, dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}));
/** Lasche als dünnes Blatt, am Rand dunkler, dort zeichnet sie sich auf der darunter ab */
function lap(kit: Kit, { outline, tone }: (typeof LAPS)[number], level: number): BufferGeometry {
  const sheet = kit.place(kit.refine(kit.extrude([...outline], { depth: 0.0006, bevel: 0 }), 0.0095), { at: [0, 0, level * 0.0007] });
  return kit.paint(kit.paint(sheet, { tone, dirt: 0.05 }), { tone: tone - 1.3, dirt: 0.6, where: ([x, y]) => 0.85 * Math.exp(-((rim(outline, x, y) / 0.0016) ** 2)) });
}

export default defineAsset({
  id: "zimmer-brief",
  budget: { triangles: 16000, size: [0.24, 0.022, 0.18], tolerance: 0.025 },
  build(kit) {
    kit.ambient({ distance: 0.02, dirt: 0, ground: false, wall: false });
    const { page, lay } = paper(kit, { ...SPEC, tone: 0.45 }), under = kit.place(paper(kit, { ...SPEC, tone: 0.4, step: 0.02 }).page, { at: [0, 0, -0.0016] });
    const folded = kit.merge(under, page, lay(LAPS.map((l, i) => lap(kit, l, i))));
    kit.paint(folded, { tone: -0.35, dirt: 0.8, where: ([x, y]) => 0.55 * Math.max(0, 1 - (HIGH - y) / 0.03) * kit.noise(x * 90, y * 14, 4) });
    // Flach auf den Boden, 3 mm darüber, sonst flimmert er mit den Dielen
    const lying = kit.place(kit.place(kit.place(folded, { at: [0, -HIGH / 2, 0] }), { rotate: [-90, 0, 0] }), { at: [0, 0.0045, 0], rotate: [0, -13, 0] });
    lying.userData.painted = true;
    return kit.group(
      kit.part("zimmer-brief", finer(kit, "umschlag", 2.2, kit.mesh(lying, "papier"))),
      kit.hotspot("hotspot-brief", kit.place(kit.bevelBox(0.34, 0.12, 0.26, { bevel: 0 }), { at: [0, 0.01, 0] })),
    );
  },
});
