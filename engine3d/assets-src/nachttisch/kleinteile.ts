// Was auf dem Nachttisch steht: Reginas Tasse auf einem Untersetzer aus Leder und abends Vitas Haarspange. Im Schlussbild des Prologs
// liegt die Kamera keinen Meter davor, deshalb runde Umrisse und feine Zeichnung. `top` ist die Höhe der Platte.
import { CatmullRomCurve3, Vector3, type BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Weiche Kurve durch die Punkte statt gerader Stücke */
export const smooth = (points: readonly V3[], parts: number): V3[] => new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, "centripetal").getPoints(parts).map((p): V3 => [p.x, p.y, p.z]);
export const smoothOutline = (points: readonly V2[], parts: number): V2[] => smooth(points.map(([x, y]): V3 => [x, y, 0]), parts).map(([x, y]): V2 => [x, y]);

const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);
/** Dichtere Zeichnung des Materials, für Kleines, das nah ins Bild kommt */
function denser(g: BufferGeometry, times: number): BufferGeometry {
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * times, uv.getY(i) * times);
  return g;
}

/** Tasse mit Henkel und Löffel. Der Rand ist heller, wo die Glasur dünn wird. */
export function cup(kit: Kit, top: number): { clay: BufferGeometry; spoon: BufferGeometry; mat: BufferGeometry } {
  const MAT = 0.0035, at: V3 = [0.118, top + MAT, 0.075], wall = smoothOutline([[0.021, 0.004], [0.027, 0.02], [0.03, 0.044], [0.0305, 0.05]], 9);
  const body = kit.lathe([[0, 0.002], [0.019, 0], ...wall, [0.0285, 0.05], ...smoothOutline([[0.028, 0.048], [0.025, 0.022], [0.017, 0.007]], 4), [0, 0.006]], { segments: 56 });
  kit.paint(body, { tone: 0.5, where: ([, y]) => near(y - 0.05, 0.006) });
  kit.paint(body, { tone: -0.35, dirt: 0.4, where: ([x, y, z]) => near(y - 0.012 - 0.006 * kit.noise(x * 60, 3, z * 60), 0.004) });
  const handle = kit.tube(smooth([[0.027, 0.041, 0], [0.041, 0.0415, 0], [0.0475, 0.029, 0], [0.041, 0.0165, 0], [0.025, 0.013, 0]], 20), 0.0031, { radial: 10 });
  const stem = kit.tube([[-0.008, 0.012, 0], [-0.024, 0.052, -0.005], [-0.042, 0.088, -0.009]], 0.0014, { radial: 10 }), ball = [-1, -0.7, 0, 0.7, 1].map((u): V2 => [0.0027 * Math.sqrt(1 - u * u), 0.0027 * u]);
  const spoon = kit.merge(stem, kit.place(kit.lathe(ball, { segments: 14 }), { at: [-0.0425, 0.089, -0.0091] })), place = (g: BufferGeometry, turn = 0) => kit.place(g, { at, rotate: [0, turn, 0] });
  const mat = kit.lathe([[0, 0], [0.0385, 0], [0.0405, 0.0014], [0.0395, MAT - 0.0004], [0.036, MAT], [0.0352, MAT - 0.0006], [0.0344, MAT], [0, MAT]], { segments: 48 });
  kit.paint(mat, { tone: 0.35 });
  return { clay: place(denser(kit.merge(body, handle), 3), -35), spoon: place(spoon, 20), mat: kit.place(mat, { at: [at[0], top, at[2]] }) };
}

/** Vitas Haarspange aus dunklem Metall, erst abends abgelegt: ein Blatt mit Adern, das auf seinem Bügel schräg steht und die Fläche zeigt */
export function barrette(kit: Kit, top: number): BufferGeometry {
  const LONG = 0.028, WIDE = 0.0076, LEAN = -58, along = Array.from({ length: 25 }, (_, i) => i / 12 - 1);
  /** Halbe Breite des Blatts: vorn spitz, hinten rund */
  const width = (u: number) => WIDE * Math.sqrt(Math.max(0, 1 - u * u)) * (1 - 0.28 * u);
  const arch = (x: number) => 0.0045 * (1 - (x / LONG) ** 2), leaf: V2[] = [...along.map((u): V2 => [u * LONG, -width(u)]), ...along.toReversed().slice(1, -1).map((u): V2 => [u * LONG, width(u)])];
  const plate = kit.deform(kit.refine(kit.extrude(leaf, { depth: 0.0014, bevel: 0.0004, segments: 1, rim: 0 }), 0.004), (p) => { p.z += arch(p.x); });
  const vein = (from: V2, to: V2, r: number) => kit.tube([0, 0.5, 1].map((t): V3 => { const x = from[0] + (to[0] - from[0]) * t; return [x, from[1] + (to[1] - from[1]) * t, arch(x) + 0.0014]; }), r, { radial: 6 });
  const veins = [vein([-0.026, 0], [0.027, 0], 0.0006), ...[-0.017, -0.008, 0.001, 0.01].flatMap((x) => [1, -1].map((s) => vein([x, 0], [x + 0.007, s * width((x + 0.007) / LONG) * 0.82], 0.00035)))];
  const pin = kit.tube([[-0.025, -0.002, 0], [0, -0.004, -0.007], [0.025, -0.002, 0]], 0.0008, { radial: 6 }), tilt = (LEAN * Math.PI) / 180;
  return kit.place(kit.merge([plate, ...veins, pin].map((g) => kit.place(g, { rotate: [LEAN, 0, 0] }))), { at: [-0.113, top + WIDE * Math.cos(tilt) + 0.0004, 0.115], rotate: [0, 14, 0] });
}
