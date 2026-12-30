// Netz des Kraters. Die Reihen folgen Kamm und Grubenrand, so liegt jede Bruchkante genau auf einer Reihe. Fein ist es nur, wo eine Ansicht
// hinkommt: in der Tiefe und an den Seiten. Fels bekommt eigene Flächen mit harten Kanten, Asche weiche Normalen.
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";
import { Heap, type Skin } from "../platz-mulde/body.ts";
import { type Form, FRONT, POLE, type Ray } from "./plan.ts";

/** Reihen von außen nach innen: Abstand vom Kamm, Teile der Stufe, Abstand vom Grubenrand, Teile bis zur Mitte */
const OUT = [-7, -4, -2, -1, -0.45, -0.15, 0, 0.12, 0.3, 0.5, 0.72, 1, 1.4, 1.9], STEPS = 28, IN = [-0.9, -0.5, -0.2, 0, 0.12, 0.26, 0.42, 0.62, 0.85, 1.1, 1.35, 1.6, 1.9, 2.25, 2.65, 3.1, 3.6, 4.2, 4.9, 5.7], REST = [0.72, 0.45, 0.2, 0];
const rows = ({ crest, pit }: Ray): number[] => {
  const from = crest - OUT.at(-1)!, to = pit - IN[0]!, foot = pit - IN.at(-1)!;
  return [...OUT.map((w) => crest - w), ...Array.from({ length: STEPS - 1 }, (_, i) => from + ((to - from) * (i + 1)) / STEPS), ...IN.map((v) => pit - v), ...REST.map((k) => foot * k)];
};
/** Winkel der Spalten: fein, so weit eine Kamera zur Seite sieht (Bogenmaß) */
const SEEN = 1.5, FINE = 0.0098, COARSE = 0.14;
const angles = (): number[] => { const n = Math.round((2 * SEEN) / FINE), m = Math.round((2 * Math.PI - 2 * SEEN) / COARSE); return [...Array.from({ length: n }, (_, i) => -SEEN + (i * 2 * SEEN) / n), ...Array.from({ length: m }, (_, i) => SEEN + (i * (2 * Math.PI - 2 * SEEN)) / m)]; };

type Point = { p: V3; n: V3; soft?: number };
const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const facing = (a: V3, b: V3, c: V3): V3 => { const [x, y, z] = minus(b, a), [u, v, w] = minus(c, a), n: V3 = [y * w - z * v, z * u - x * w, x * v - y * u], l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };

export function ground(kit: Kit, form: Form): Heap {
  const heap = new Heap(), { noise } = kit, all = angles(), e = 0.12;
  const look = ([x, y, z]: V3, n: V3): Skin => {
    // Asche liegt hell auf allem Flachen und in den Strahlen, der Fels der Wände ist dunkel und in Bänke geschichtet.
    const flat = smooth(0.78, 0.95, n[1]), bed = noise(x * 0.25, y * 2.6, z * 0.25);
    return { tone: clamp(-0.45 + 0.45 * flat + 0.55 * flat * form.streak(x, z) + 1.5 * (1 - flat) * (bed - 0.5) + 0.4 * (noise(x * 1.7, z * 1.7, 53) - 0.5), -1, 1), dirt: 0.4 * smooth(-4.6, -6, y) + 0.3 * (1 - flat) * smooth(0.55, 0.7, bed), rough: 0.36 - 0.22 * flat };
  };
  const point = (a: number, r: number): Point => {
    // Unter der Bank endet das Netz an einer geraden Linie.
    const far = Math.cos(a) < 0 ? Math.min(r, (POLE.z - FRONT) / Math.cos(a)) : r, x = POLE.x + Math.sin(a) * far, z = POLE.z - Math.cos(a) * far, nx = (form.height(x - e, z) - form.height(x + e, z)) / (2 * e), nz = (form.height(x, z - e) - form.height(x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz);
    // Wo es steil ist, springt der Fels vor und zurück, auf ebenem Boden nicht.
    const y = form.at(a, far), steep = smooth(0.85, 0.6, 1 / l), out = steep * form.crag(x, y, z), side = Math.hypot(nx, nz) || 1;
    return { p: [x + (nx / side) * out, y, z + (nz / side) * out], n: [nx / l, 1 / l, nz / l] };
  };
  const net = all.map((a) => rows(form.ray(a)).map((r) => point(a, r)));
  const soft = (q: Point) => (q.soft ??= heap.corner(q.p, q.n, look(q.p, q.n)));
  const face = (t: readonly [Point, Point, Point]) => {
    const n = facing(t[0].p, t[1].p, t[2].p);
    if (Math.hypot(...minus(t[0].p, t[1].p)) < 1e-3 || Math.hypot(...minus(t[1].p, t[2].p)) < 1e-3 || Math.hypot(...minus(t[2].p, t[0].p)) < 1e-3) return;
    if (n[1] > 0.88) heap.triangle(soft(t[0]), soft(t[1]), soft(t[2]));
    else { const [i, j, k] = t.map((q) => heap.corner(q.p, n, look(q.p, n))) as [number, number, number]; heap.triangle(i, j, k); }
  };
  net.forEach((left, i) => {
    const right = net[(i + 1) % net.length]!;
    for (let k = 0; k < left.length - 1; k++) {
      const [a, b, c, d] = [left[k]!, right[k]!, left[k + 1]!, right[k + 1]!];
      if ((i + k) % 2) { face([a, c, b]); face([b, c, d]); } else { face([a, c, d]); face([a, d, b]); }
    }
  });
  return heap;
}
