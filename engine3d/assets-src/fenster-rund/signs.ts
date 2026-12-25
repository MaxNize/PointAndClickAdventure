// Die sieben Metalle der Alchemie als Einlagen aus Messing im Bogen über dem Fenster: Blei, Zinn, Eisen, Gold, Kupfer,
// Quecksilber, Silber. Jedes Zeichen liegt in einem Feld von 1 × 1 um den Ursprung.
import type { BufferGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const arc = (x: number, y: number, r: number, from: number, to: number, n = 18): V2[] =>
  Array.from({ length: n + 1 }, (_, i): V2 => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
const circle = (x: number, y: number, r: number): V2[] => arc(x, y, r, 90, 450, 26);
const line = (a: V2, b: V2): V2[] => [a, b];
export const SIGNS: Record<string, V2[][]> = {
  blei: [line([-0.12, 0.45], [-0.12, -0.3]), line([-0.3, 0.28], [0.1, 0.28]), [...arc(0.06, -0.02, 0.18, 150, -40), [0.1, -0.32], [0.24, -0.4]]],
  zinn: [[...arc(-0.14, 0.22, 0.19, 160, -20), [-0.02, -0.06], [-0.32, -0.18]], line([-0.32, -0.18], [0.34, -0.18]), line([0.18, 0.12], [0.18, -0.42])],
  eisen: [circle(-0.08, -0.1, 0.27), line([0.11, 0.09], [0.38, 0.38]), [[0.14, 0.4], [0.39, 0.39], [0.38, 0.14]]],
  gold: [circle(0, 0, 0.36), circle(0, 0, 0.05)],
  kupfer: [circle(0, 0.17, 0.25), line([0, -0.08], [0, -0.46]), line([-0.18, -0.27], [0.18, -0.27])],
  quecksilber: [circle(0, 0.08, 0.2), arc(0, 0.46, 0.19, 190, 350), line([0, -0.12], [0, -0.46]), line([-0.17, -0.3], [0.17, -0.3])],
  silber: [[...arc(0, 0, 0.38, 60, 300), ...arc(0.24, 0, 0.35, 250, 110)]],
};

/** Zeichen in Metern, halb in den Stein eingelassen */
export function sign(kit: Kit, name: string, size: number): BufferGeometry {
  const strokes = SIGNS[name].map((path) => kit.tube(path.map(([x, y]) => [x * size, y * size, 0]), 0.0042, { radial: 6, bend: 0.001 }));
  return kit.paint(kit.merge(strokes), { dirt: 0.45, wear: 0.25 });
}
