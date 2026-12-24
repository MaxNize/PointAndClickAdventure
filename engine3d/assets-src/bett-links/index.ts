// Vitas Bett. Ein altes Schulbett, in dem schon viele geschlafen haben: gedrechselte Pfosten, eine schwere Wolldecke. Abends
// liegt am Fußende das Wolltuch ihrer Mutter. Ursprung: Mitte der Standfläche, das Kopfende steht bei +X, die Wand bei −Z.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { panel, spindle, walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { blanket, pillow, TOP } from "./bedding.ts";

const HEAD = 0.82, SIDE = 0.43;
/** Pfosten: unten vierkant, darüber gedrechselt, oben ein Knauf */
function post(kit: Kit, x: number, z: number, tall: number): BufferGeometry[] {
  const profile: V2[] = [[0, 0], [0.026, 0], [0.03, 0.012], [0.022, 0.03], [0.026, 0.06], [0.021, tall - 0.62], [0.029, tall - 0.6], [0.019, tall - 0.575], [0.014, tall - 0.56], [0.031, tall - 0.525], [0.033, tall - 0.5], [0.02, tall - 0.468], [0, tall - 0.46]];
  return [kit.place(kit.board(0.058, 0.44, 0.058, { bevel: 0.006 }), { at: [x, 0.29, z] }), kit.place(spindle(kit, [[0, 0], [0.016, 0], [0.024, 0.03], [0.019, 0.055], [0.026, 0.072], [0, 0.072]]), { at: [x, 0, z] }), kit.place(spindle(kit, profile.map(([r, y]): V2 => [r, Math.max(0, y)]), 20), { at: [x, 0.51, z] })];
}

/** Haupt mit geschwungener Oberkante und zwei Füllungen, `s` sagt, wohin die Schauseite zeigt */
function board(kit: Kit, x: number, top: number, s: 1 | -1): BufferGeometry[] {
  const crest: V2[] = [[-SIDE, 0], [SIDE, 0], [SIDE, top - 0.52], ...Array.from({ length: 21 }, (_, i): V2 => { const t = 1 - i / 10; return [t * SIDE, top - 0.52 + 0.1 * Math.cos((t * Math.PI) / 2) ** 1.4]; }), [-SIDE, top - 0.52]];
  const rail = kit.place(kit.extrude(crest, { depth: 0.034, bevel: 0.008, segments: 2, rim: 0, center: true }), { at: [x, 0.44, 0], rotate: [0, 90, 0] });
  const fields = [-0.21, 0.21].flatMap((z) => { const { frame, field } = panel(kit, 0.36, top - 0.56, { deep: 0.012, grain: "x", seed: `haupt${x}${z}` }); return [frame, field].map((g) => kit.place(g, { at: [x + s * 0.0225, 0.45 + (top - 0.56) / 2, z], rotate: [0, s * 90, 0] })); });
  return [rail, ...fields];
}

export default defineAsset({
  id: "bett-links",
  budget: { triangles: 92000, size: [1.76, 1.02, 1.1], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.05, detail: 0.15, ground: true, wall: true });
    const wood = [...[-1, 1].flatMap((z) => [...post(kit, HEAD, z * SIDE, 0.98), ...post(kit, -HEAD, z * SIDE, 0.78)]), ...board(kit, HEAD, 0.92, -1), ...board(kit, -HEAD, 0.68, -1)];
    for (const z of [-1, 1]) wood.push(kit.place(kit.board(2 * HEAD - 0.05, 0.16, 0.032, { bevel: 0.007 }), { at: [0, 0.235, z * SIDE] }));
    const mattress = kit.paint(kit.place(kit.refine(kit.bevelBox(1.58, 0.17, 0.84, { bevel: 0.035, segments: 4 }), 0.12), { at: [0, TOP - 0.093, 0] }), { tone: -0.3, dirt: 0.85 });
    // Webstreifen quer über die Decke, dunkler Saum
    const wool = blanket(kit, -0.785, 0.4), stripe = (x: number) => [-0.62, -0.55, -0.33, 0.06, 0.27].some((at, i) => Math.abs(x - at) < (i === 1 ? 0.012 : 0.024));
    kit.paint(wool, { tone: 0.05 });
    kit.paint(wool, { tone: -0.95, where: ([x]) => (stripe(x) ? 1 : 0) });
    kit.paint(wool, { wear: 0.5, where: ([x, y, z]) => Math.max(0, 1 - Math.hypot((x - 0.1) / 0.5, (z - 0.4) / 0.12, (y - TOP) / 0.1)) });
    const sheet = kit.paint(blanket(kit, 0.36, 0.5, { hang: 0.2, lift: 0.021, seed: 3, nu: 20, nv: 70 }), { tone: 0.55 }), linen = pillow(kit, [0.52, TOP + 0.075, -0.01], 4);
    const shawl = kit.paint(blanket(kit, -0.7, -0.3, { hang: 0.2, lift: 0.024, seed: 7, nu: 56, nv: 84 }), { tone: -0.25 });
    const own = (g: BufferGeometry) => { g.userData.painted = true; return g; }, at: V3 = [0, 0, 0];
    return kit.group(
      kit.mesh(kit.merge(wood.map((g) => walnut(kit, g, -0.1))), "holz-dunkel"),
      kit.mesh(own(mattress), "stein"),
      // Leinen gibt es als Material nicht: Kalk auf `stein` ist hell, matt und rau genug dafür.
      // Eigene Knoten: Decke, Kissen und Laken liegen aufeinander und würden sich sonst schwarz verdecken.
      kit.pivot("decke", at, kit.mesh(own(wool), "samt")),
      kit.pivot("leinen", at, kit.mesh(own(kit.paint(kit.merge(sheet, linen), { tone: -0.2, dirt: 1 })), "stein")),
      kit.part("wolltuch", kit.mesh(own(shawl), "papier")),
    );
  },
});
