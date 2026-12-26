// Der Kessel selbst: Guss, außen verrußt, innen blank gerührt. Dazu Dreibein, Rührholz und das Schild am Rand.
import type { BufferGeometry, Object3D } from "three";
import { cast } from "../kit/fittings.ts";
import { visible } from "../kit/hidden.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";

/** Rand, größte Weite und Boden des Kessels. `LEVEL` ist die Oberfläche, wie im Graukasten bei einem Meter. */
export const RIM = { y: 1.015, r: 0.335 } as const, LEVEL = 0.965, RING = { y: 0.84, r: 0.392 } as const;
const OUTER: V2[] = [[0, 0.44], [0.1, 0.444], [0.2, 0.468], [0.3, 0.53], [0.36, 0.62], [0.383, 0.72], [0.38, 0.8], [0.362, 0.88], [0.336, 0.945], [0.328, 0.972]];
/** Innen nur bis knapp unter den Sud, dort schließt ein Boden ab. Tiefer sieht niemand */
const INNER: V2[] = [[0.31, 0.972], [0.318, 0.94], [0.32, 0.93], [0, 0.93]];
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

export function pot(kit: Kit): Object3D[] {
  const lip: V2[] = [[0.332, 0.985], [0.352, 0.993], [0.36, 1.003], [0.354, 1.014], [0.335, 1.017], [0.314, 1.01], [0.307, 0.995]];
  const shell = kit.lathe([...kit.curve(OUTER, 3), ...lip, ...INNER], { segments: 72, bevel: 0, crease: 45 });
  // Nicht genau rund, mit Gussnaht und Narben
  const dented = kit.deform(shell, (p) => { const a = Math.atan2(p.z, p.x), k = 1 + 0.006 * Math.sin(a * 2 + 1) + 0.008 * (kit.noise(p.x * 6, p.y * 6, p.z * 6) - 0.5); p.x *= k; p.z *= k; });
  const outside = (p: readonly number[], n: readonly number[]) => p[0]! * n[0]! + p[2]! * n[2]! + (p[1]! < 0.5 ? -n[1]! * 0.3 : 0) > 0.02;
  kit.paint(dented, { dirt: 0.85, tone: 0.25, where: (p, n) => (outside(p, n) ? Math.max(0, kit.noise(p[0] * 9, p[1] * 5, p[2] * 9) - 0.5) * 2.6 : 0) });
  // Unten Ruß bis zur größten Weite, oben eingetrocknete Läufer vom Überkochen, der Rand blank von Kellen
  kit.paint(dented, { tone: -0.95, dirt: 0.35, wear: 0, where: (p, n) => (outside(p, n) ? Math.max(0, 1 - (p[1] - 0.44) / (0.33 + 0.12 * kit.noise(p[0] * 6, p[2] * 6, 4))) : 0) });
  kit.paint(dented, { dirt: 0.95, tone: 0.7, where: (p, n) => { const a = Math.atan2(p[2], p[0]), long = 0.05 + 0.34 * Math.max(0, kit.noise(a * 7, 1, 2) - 0.42) * 2.2; return outside(p, n) && p[1] > 0.6 ? Math.max(0, 1 - (0.99 - p[1]) / long) * (0.4 + 0.6 * kit.noise(a * 34, 1, 5)) : 0; } });
  kit.paint(dented, { wear: 0.95, dirt: 0, where: ([, y]) => Math.max(0, 1 - Math.abs(y - 1.012) / 0.012) });
  const seam = kit.tube(kit.curve(OUTER, 2).slice(3).map(([r, y]): V3 => [r + 0.001, y, 0]), 0.0035, { radial: 5 }), seams = [35, 215].map((a) => cast(kit.place(seam, { rotate: [0, a, 0] }), { wear: 0.5, dirt: 0.2 }));
  // Zwei Ohren mit Ringen
  const ears = [0, 180].flatMap((a) => {
    const ear = kit.tube([[0.35, 0.93, -0.045], [0.4, 0.95, -0.03], [0.4, 0.95, 0.03], [0.35, 0.93, 0.045]], 0.0105, { radial: 9, bend: 0.02 }), hoop = kit.tube(kit.circle(0.052, 22).map(([u, v]): V3 => [0.412 + 0.012 * (v / 0.052), 0.905 + v, u]), 0.0068, { radial: 7, closed: true });
    return [ear, hoop].map((g) => cast(kit.place(g, { rotate: [0, a + 8, 0] }), { wear: 0.65, dirt: 0.2 }));
  });
  return [kit.mesh(kit.merge([own(dented), ...seams, ...ears]), "gusseisen")];
}

/** Drei Beine mit Füßen, ein Ring mit Nieten, in dem der Kessel sitzt, unten ein Reif, der sie zusammenhält */
export function tripod(kit: Kit): BufferGeometry[] {
  const parts: BufferGeometry[] = [], flat = (r: number, h: number, t: number) => kit.lathe([[r, 0], [r + t - 0.002, 0], [r + t, 0.002], [r + t, h - 0.002], [r + t - 0.002, h], [r, h]], { segments: 48, bevel: 0 });
  parts.push(kit.place(flat(RING.r - 0.006, 0.038, 0.013), { at: [0, RING.y - 0.05, 0] }), kit.place(flat(0.405, 0.022, 0.01), { at: [0, 0.2, 0] }));
  for (const a of [-32, 90, 212]) {
    const leg = kit.tube([[0.41, 0.84, 0], [0.414, 0.5, 0], [0.424, 0.2, 0], [0.452, 0.05, 0], [0.492, 0.014, 0]], 0.0165, { radial: 4, bend: 0.06 }), foot = kit.place(kit.lathe([[0, 0], [0.034, 0], [0.034, 0.008], [0.02, 0.016], [0, 0.017]], { segments: 14, bevel: 0 }), { at: [0.488, 0, 0] });
    const bolts = kit.rivets([[0.43, 0.808, 0], [0.43, 0.832, 0]], { radius: 0.0085, segments: 8, up: [1, 0, 0] }), scroll = kit.tube([[0.424, 0.84, 0], [0.436, 0.875, 0], [0.462, 0.88, 0], [0.468, 0.858, 0], [0.452, 0.85, 0]], 0.008, { radial: 6, bend: 0.012 });
    parts.push(...[leg, foot, bolts, scroll].map((g) => kit.place(g, { rotate: [0, a, 0] })));
  }
  return parts.map((g) => cast(kit.paint(g, { tone: -0.4, dirt: 0.25 }), { wear: 0.45 }));
}

/** Rührholz, lehnt hinten im Kessel. Der Stiel ist hell gegriffen, unten vom Sud verfärbt */
export function paddle(kit: Kit): BufferGeometry {
  const stick = kit.lathe([[0, 0], [0.013, 0.004], [0.0135, 0.2], [0.012, 0.6], [0.0145, 0.82], [0.016, 0.86], [0.01, 0.885], [0, 0.888]], { segments: 12, bevel: 0 }), g = kit.uv(kit.place(stick, { at: [0.03, 0.53, 0.06], rotate: [-20, 0, 17] }), "grain", { along: "y" });
  kit.paint(g, { tone: -0.45, wear: 0.15 }); kit.paint(g, { wear: 0.7, tone: -0.1, where: ([, y]) => Math.max(0, 1 - Math.abs(y - 1.27) / 0.13) });
  return own(kit.paint(g, { tone: -0.9, dirt: 0.8, where: ([, y]) => Math.min(1, Math.max(0, (1.1 - y) / 0.09)) }));
}

/** Pappschild an einer Schnur über dem Rand. Zwei Fassungen: vor und nach dem Projekt von Novitas */
export function sign(kit: Kit, id: string, lines: readonly [string, string], tilt: number): Object3D[] {
  const at: V3 = [0, 0.8, 0.418], w = 0.29, h = 0.145, front = visible(kit.bevelBox(w, h, 0.004, { bevel: 0.0012, segments: 1, rim: 0 }), (_, n) => n[2] > -0.1), plate = kit.deform(kit.refine(front, 0.036), (p) => { p.z -= p.x * p.x * 1.1; });
  const card = kit.paint(kit.paint(plate, { tone: 0.65 }), { tone: -0.5, dirt: 0.7, where: ([x, y]) => 0.8 * Math.max(0, kit.noise(x * 24, y * 24, 5) - 0.5) + Math.max(0, 1 - (y + h / 2) / 0.02) * 0.6 });
  const words = lines.map((t, i) => kit.place(kit.deform(visible(kit.text7(t, { height: 0.033, depth: 0.0018, weight: 0.17, bevel: 0 }), (_, n) => n[2] > -0.5), (p) => { p.z += 0.0026 - p.x * p.x * 1.1; }), { at: [0, 0.026 - i * 0.056 - 0.016, 0] }));
  const swing = (g: BufferGeometry) => kit.place(g, { rotate: [0, 27, 0] }), turn = (g: BufferGeometry) => swing(kit.place(g, { at, rotate: [5, 0, tilt] })), string = kit.tube([[-0.1, at[1] + 0.062, at[2] - 0.006], [-0.035, 0.96, 0.366], [-0.02, 1.023, 0.342], [0.02, 1.023, 0.342], [0.035, 0.96, 0.366], [0.1, at[1] + 0.062, at[2] - 0.006]], 0.0022, { radial: 5, bend: 0.01 });
  return [kit.mesh(own(turn(card)), "papier"), kit.pivot(`${id}-schrift`, [0, 0, 0], kit.mesh(kit.merge(words.map(turn)), "tafel", { castShadow: false })), kit.mesh(kit.paint(swing(string), { tone: -0.2 }), "papier")];
}
