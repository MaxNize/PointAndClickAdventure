// Bogenfenster über der Lagertür: vor Jahren zersprungen, vom Professor aus Scherben wieder zusammengeklebt, mit dicken Nähten aus Leim.
// Durch dieses Fenster kommt das Licht des Raums. Die Nähte werfen ihre Schatten als Netz auf den Boden. Raumfest.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { areaOf, bead, type Broken, type Crack, inset, middleOf, shatter } from "../kit/mend.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { arch, WINDOW } from "../professorenzimmer-huelle/measures.ts";

/** Farben des Glases, im Schatten und nah an der Lampe. Trübe Scherben sind gemalt. Alle bleiben matter als jede Seelenfarbe (docs/licht-professorenzimmer.md). */
export const GLASS = {
  silber: ["#141b31", "#d3e2ff"], honig: ["#1b1412", "#b0946a"], rauch: ["#0c0e18", "#5f6c8c"], gruen: ["#0d1615", "#56766b"],
} as const;
type Tint = keyof typeof GLASS;
const MIX: readonly (Tint | "klar")[] = ["silber", "klar", "honig", "silber", "rauch", "silber", "klar", "silber", "gruen", "honig", "silber", "rauch"];
/** Die Lampe des Lagers steht, von der Standardkamera gesehen, über dem Scheitel. */
const shine = (x: number, y: number) => 1 / (1 + (Math.hypot(x - WINDOW.x, (y - 4.15) * 1.15) / 1.15) ** 2);
const z = WINDOW.glass, SEED = "scherben-102316";

function pane(kit: Kit, shape: readonly V2[], i: number, random: () => number): BufferGeometry {
  const [mx, my] = middleOf(shape), loose = i % 23 === 7, tilt = loose ? 9 : 2.2, flat = kit.extrude(inset(shape, 0.004).map(([x, y]): V2 => [x - mx, y - my]), { depth: 0.004, bevel: 0, rim: 0 });
  return kit.place(kit.refine(flat, 0.09), { at: [mx, my, z - 0.002 + (loose ? 0.022 : 0)], rotate: [(random() - 0.5) * tilt, (random() - 0.5) * tilt, loose ? 5 : 0] });
}
/** Trübes Glas: Schlieren, Staub in den Ecken, heller zur Lampe hin */
function milky(kit: Kit, g: BufferGeometry, tint: Tint, seed: number): BufferGeometry {
  const [dark, light] = GLASS[tint], own = 0.72 + 0.5 * kit.noise(seed * 3.7, 1, 2);
  kit.paintColor(g, dark, { occlusion: 0 });
  return kit.paintColor(g, light, { occlusion: 0, where: ([x, y]) => Math.min(1, shine(x, y) * own * 1.75 * (0.25 + 0.8 * kit.noise(x * 4 + seed, y * 7, seed) + 0.5 * kit.noise((x + y) * 16, (x - y) * 2.5, seed))) });
}
const flat = ([a, b]: Crack): V3[] => [[a[0], a[1], z], [b[0], b[1], z]];
/** Leim: ein Wulst, der Schatten wirft, und vorn ein schmaler Kern, durch den Licht dringt */
function glue(kit: Kit, lines: readonly V3[][]): Object3D[] {
  const width = (i: number) => seamWidth(kit, i);
  const body = lines.map((line, i) => bead(kit, line, { r: width(i), seed: i, high: 0.7, low: 0.9 }));
  const core = lines.map((line, i) => bead(kit, line.map(([x, y]): V3 => [x, y, z + width(i) * 0.42]), { r: width(i) * 0.8, seed: i, low: 0.1, high: 0.75 }));
  const amber = kit.paintColor(kit.merge(core), "#3b1d0c", { occlusion: 0 });
  kit.paintColor(amber, "#b9742f", { occlusion: 0, where: ([x, y], n) => Math.min(1, Math.max(0, n[2]) ** 1.5 * (0.25 + 1.2 * shine(x, y)) * (0.45 + 0.8 * kit.noise(x * 13, y * 13, 3))) });
  return [kit.mesh(kit.paint(kit.merge(body), { tone: -0.7, dirt: 0.4 }), "papier"), kit.mesh(amber, "bild", { castShadow: false })];
}

/** Halbe Breite der Naht `i` in m */
export const seamWidth = (kit: Kit, i: number): number => 0.01 + 0.0115 * kit.noise(i * 5.3, 2, 7);
/** Scherben und Nähte. Die Saat ist so gewählt, dass beide Fundorte jedes Möbels gleich viel Licht bekommen, ein Test rechnet nach. */
export const pattern = (kit: Kit, seed = SEED): Broken => shatter(arch(0.01), { random: kit.rng(seed), count: 54, hit: [4.68, 3.2], rays: 4 });

/** Buchdeckel in einer Lücke: Maße, Drehung in Grad und die Stelle, der er am nächsten liegt. Er ist dicht und wirft Schatten, also weit weg von den
 *  Bahnen zu den Fundorten. `netLight` rechnet ihn mit. */
export const COVER = { w: 0.25, h: 0.34, turn: 17, near: [5.56, 2.55] as V2 } as const;
/** Die Scherbe, die fehlt: groß und nah an der Stelle */
export function gapOf(shards: readonly V2[][]): number {
  const far = (p: readonly V2[]) => { const [x, y] = middleOf(p); return Math.hypot(x - COVER.near[0], y - COVER.near[1]) - areaOf(p); };
  return shards.reduce((best, s, i) => (far(s) < far(shards[best]) ? i : best), 0);
}

export default defineAsset({
  id: "professor-fenster",
  budget: { triangles: 45000, size: [3.05, 1.1, 0.1], tolerance: 0.1 },
  build(kit) {
    kit.ambient(false);
    const random = kit.rng("scherben"), outline = arch(0.01), { shards, cracks } = pattern(kit);
    const painted: BufferGeometry[] = [], clear: BufferGeometry[] = [];
    const gap = gapOf(shards);
    shards.forEach((s, i) => {
      if (i === gap) return;
      const g = pane(kit, s, i, random), kind = MIX[(i * 7 + Math.floor(random() * 3)) % MIX.length];
      if (kind === "klar") clear.push(kit.paint(g, { dirt: 0.16, where: ([x, y]) => 0.2 + 0.8 * kit.noise(x * 4, y * 9, 1) })); else painted.push(milky(kit, g, kind, i));
    });
    const [gx, gy] = middleOf(shards[gap]), cover = kit.place(kit.bevelBox(COVER.w, COVER.h, 0.012, { bevel: 0.004, segments: 1 }), { at: [gx, gy, z + 0.02], rotate: [2, -3, COVER.turn] });
    const border = outline.map(([x, y]): V3 => [x, y, z]);
    return kit.group(
      kit.mesh(kit.merge(painted), "bild", { castShadow: false }), kit.mesh(kit.merge(clear), "glas-alt", { castShadow: false }),
      kit.mesh(kit.paint(cover, { tone: 0.2, wear: 0.5 }), "leder"),
      ...glue(kit, [...cracks.map(flat), [...border, border[0]]]),
      kit.marker("emit", "staub", [WINDOW.x, 2.2, 1.2]),
    );
  },
});
