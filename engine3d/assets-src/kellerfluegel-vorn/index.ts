// Vordergrund des Kellerflügels, vor den Kameras fast nur Umriss: `vorn-1` die Kante eines Pfeilers links, `vorn-2` ein Bogenansatz oben rechts,
// `vorn-3` eine hängende Kette mit Haken. Raumfest wie die Hülle. Alle drei bleiben schmal, damit sie weder Figuren noch Mündungen verdecken.
import type { BufferGeometry } from "three";
import { heads } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { ceilingAt } from "../kit/vault.ts";
import { edge, own } from "../kellerfluegel-gaenge/parts.ts";
import { GROOVE, VAULT } from "../kellerfluegel-huelle/measures.ts";
import { oneBrick } from "../kellerfluegel-huelle/stones.ts";

/** Pfeiler: Mitte in x und z, Breite von Fuß und Schaft, Tiefe */
const PIER = { x: 2.35, z: 7.75, foot: 0.5, shaft: 0.43, deep: 0.3 } as const;
function pier(kit: Kit): BufferGeometry[] {
  const { x, z, foot, shaft, deep } = PIER, random = kit.rng("keller-vorn-pfeiler"), top = ceilingAt(VAULT, x, z) + 0.04, out: BufferGeometry[] = [];
  const stone = (wide: number, thick: number, y0: number, y1: number, bevel = 0.016) => {
    const g = kit.refine(kit.bevelBox(wide, y1 - y0 - 0.006, thick, { bevel, segments: 1, rim: 0.02 }), 0.26), seed = random() * 40;
    // Bestoßene Kanten: Der Rand steht vor hellem Grund, dort sieht man jede Kerbe
    const worn = kit.deform(g, (p) => { const rim = Math.max(0, Math.abs(p.x) / (wide / 2) - 0.8) * 5; p.x -= Math.sign(p.x) * rim * Math.max(0, kit.noise(p.y * 9 + seed, p.z * 6, seed) - 0.5) * 0.05; });
    out.push(edge(kit, kit.paint(kit.place(worn, { at: [x + (random() - 0.5) * 0.012, (y0 + y1) / 2, z] }), { tone: -0.9 + random() * 0.4, dirt: 0.1 })));
  };
  const row = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => stone(shaft + (random() - 0.5) * 0.02, deep - 0.04 + (random() - 0.5) * 0.012, a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n));
  stone(foot, deep, 0, 0.3, 0.03); row(0.3, GROOVE.lo, 2); row(GROOVE.hi, 2.42, 4);
  stone(shaft + 0.03, deep - 0.01, 2.42, 2.47); stone(foot, deep, 2.47, 2.6, 0.03); row(2.6, top, 2);
  out.push(own(kit.paint(kit.place(kit.bevelBox(shaft - 0.04, 0.08, deep - 0.08, { bevel: 0.001, segments: 1, rim: 0 }), { at: [x, 1.05, z] }), { tone: -0.5, wear: 1 })));
  return out;
}
/** Bogen als Ellipse um [x, y]: Unterkante, Dicke, Vorderkante und Tiefe */
const ARC = { x: 4.7, y: 1.9, a: 1.45, b: 1.15, thick: 0.2, front: 7.34, deep: 0.28, from: 0.46, to: 1.36 } as const;
const onArc = (t: number, grow = 0): V2 => [ARC.x + Math.cos(t) * (ARC.a + grow), ARC.y + Math.sin(t) * (ARC.b + grow)];
function springer(kit: Kit): { bricks: BufferGeometry[]; stones: BufferGeometry[] } {
  const random = kit.rng("keller-vorn-bogen"), bricks: BufferGeometry[] = [], { thick, front, deep, from, to } = ARC, step = 0.081;
  for (let t = from; t < to;) {
    const dx = -Math.sin(t) * ARC.a, dy = Math.cos(t) * ARC.b, long = Math.hypot(dx, dy), mid = onArc(t + step / long / 2, thick / 2), turn = (Math.atan2(dy, dx) * 180) / Math.PI;
    const g = kit.place(kit.bevelBox(step - 0.007, thick + random() * 0.012, deep - random() * 0.014, { bevel: 0.008, segments: 1, rim: 0 }), { at: [mid[0], mid[1], front - deep / 2], rotate: [0, 0, turn] });
    bricks.push(own(kit.paint(oneBrick(g, thick, step, random), { tone: -0.65 + random() * 0.35, dirt: 0.3, wear: 0.4 }), "wall")); t += step / long;
  }
  // Mauerwerk darüber bis ins Gewölbe, darunter ein Kragstein
  const rim = Array.from({ length: 13 }, (_, i) => onArc(from + ((to - from) * i) / 12, thick - 0.02)), right = 6.4, roof = (x: number): V2 => [x, ceilingAt(VAULT, x, 7.2) + 0.03], shell: V2[] = [[right, rim[0]![1]], ...[0, 0.25, 0.5, 0.75, 1].map((k) => roof(right + (rim.at(-1)![0] - right) * k)), ...[...rim].reverse()];
  bricks.push(own(kit.uv(kit.paint(kit.place(kit.extrude(shell, { depth: deep - 0.06, bevel: 0, rim: 0 }), { at: [0, 0, front - deep + 0.02] }), { tone: -0.75, dirt: 0.4 }), "wall"), "wall"));
  const [cx, cy] = onArc(from, thick / 2), corbel = [[0.36, 0.09, 0], [0.26, 0.08, 0.09]].map(([w, h, low]) => edge(kit, kit.paint(kit.place(kit.bevelBox(w!, h!, deep + 0.03, { bevel: 0.014, segments: 1, rim: 0 }), { at: [Math.min(cx, right - w! / 2), cy - 0.05 - low! - h! / 2, front - deep / 2] }), { tone: -0.7 })));
  return { bricks, stones: corbel };
}
/** Kette vom Gewölbe bis zum Haken */
const CHAIN = { x: 3.9, z: 7.5, low: 1.75 } as const;
function hoist(kit: Kit): BufferGeometry[] {
  const { x, z, low } = CHAIN, top = ceilingAt(VAULT, x, z), at = (dx: number, y: number): V3 => [x + dx, low + y, z];
  const hook = kit.tube([at(0, 0.17), at(0, 0.115), at(-0.036, 0.09), at(-0.046, 0.05), at(-0.024, 0.014), at(0.012, 0.012), at(0.04, 0.036), at(0.046, 0.076)], 0.0125, { radial: 9, bend: 0.018 });
  const swivel = kit.place(kit.lathe([[0, 0], [0.02, 0], [0.026, 0.012], [0.026, 0.034], [0.018, 0.05], [0, 0.05]], { segments: 12, bevel: 0 }), { at: at(0, 0.155) });
  const plate = [kit.place(kit.bevelBox(0.15, 0.014, 0.15, { bevel: 0.003, segments: 1, rim: 0 }), { at: [x, top - 0.004, z] }), kit.place(heads(kit, [[-0.055, -0.055], [0.055, -0.055], [0.055, 0.055], [-0.055, 0.055]], 0, 0.011), { rotate: [90, 0, 0], at: [x, top - 0.011, z] }), kit.place(kit.tube(kit.circle(0.03, 14).map(([u, v]): V3 => [u, v, 0]), 0.008, { closed: true, radial: 7 }), { at: [x, top - 0.034, z] })];
  return [hook, swivel, ...plate, kit.chain({ path: [[x, top - 0.05, z], at(0, 0.2)], length: 0.1, width: 0.06, wire: 0.0135 })].map((g) => own(kit.paint(g, { tone: -0.55, wear: 0.35, dirt: 0.25 })));
}
export default defineAsset({
  id: "kellerfluegel-vorn",
  budget: { triangles: 12000, size: [4.3, 3.43, 0.84], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.02, detail: 0.1, ground: false, wall: false });
    const arc = springer(kit), still = { castShadow: false };
    return kit.group(
      kit.part("vorn-1", kit.mesh(own(kit.merge(pier(kit))), "stein", still)),
      kit.part("vorn-2", kit.mesh(own(kit.merge(arc.bricks), "wall"), "ziegel", still), kit.mesh(own(kit.merge(arc.stones)), "stein", still)),
      kit.part("vorn-3", kit.mesh(own(kit.merge(hoist(kit))), "eisen-matt", still)),
    );
  },
});
