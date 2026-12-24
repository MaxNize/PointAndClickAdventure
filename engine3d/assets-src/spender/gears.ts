// Die Zahnräder aus dem Spender: zehn Zähne, golden, handtellergroß. Dieselbe Form in Kugel, Tellertaschen und Schale.
import { Euler, Quaternion, type BufferGeometry } from "three";
import type { Kit, Placement, V2, V3 } from "../kit/index.ts";
import { LOOSE } from "./layout.ts";
import pile from "./pile.json" with { type: "json" };

/** `fine` bricht die Kanten: für die wenigen Räder, die man einzeln sieht. In der Kugel reichen 184 Dreiecke. */
export function looseGear(kit: Kit, fine = false): BufferGeometry {
  const { teeth, outer, root, bore, width } = LOOSE, step = (2 * Math.PI) / teeth;
  const outline = Array.from({ length: teeth }, (_, i) => [[-0.31, root], [-0.165, outer], [0.165, outer], [0.31, root]].map(([a, r]): V2 => [Math.cos((i + a) * step) * r, Math.sin((i + a) * step) * r])).flat();
  const g = kit.extrude({ outline, holes: [kit.circle(bore, fine ? 12 : 6)] }, { depth: width, bevel: fine ? 0.0028 : 0, segments: 1, rim: 0, center: true });
  kit.paint(g, { wear: 0.42, dirt: 0.12, tone: 0.1 });
  kit.paint(g, { wear: 1, dirt: 0, tone: 0.35, where: ([x, y], n) => (Math.hypot(x, y) > root - 0.001 ? (Math.abs(n[2]) > 0.9 ? 0.75 : 0.9) : 0) });
  g.userData.painted = true;
  return g;
}

/** Ruhelagen in der Kugel, gerechnet von settle.ts, Ort von der Kugelmitte aus. */
export const heap = (): Placement[] => (pile as number[][]).map(([x, y, z, a, b, c, d, scale]) => {
  const e = new Euler().setFromQuaternion(new Quaternion(a, b, c, d).normalize()), deg = 180 / Math.PI;
  return { at: [x, y, z] as V3, rotate: [e.x * deg, e.y * deg, e.z * deg] as V3, scale };
});
