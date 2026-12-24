// Dorf am See, Mühle am anderen Ufer, Zypressen und Tannen, Weg mit Laternen
import type { BufferGeometry } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { finish } from "../kit/solid.ts";
import { hex, ink, mix, night, quads } from "./ink.ts";
import { LAKE, MILL, onGround } from "./plan.ts";

type Quad = readonly [V3, V3, V3, V3];
/** Haus mit Satteldach, First entlang X, Fuß im Boden versenkt. */
function house(w: number, d: number, h: number, rise: number): { walls: BufferGeometry; roof: BufferGeometry } {
  const [x, z, b, o] = [w / 2, d / 2, -0.35, 0.035], e = h - (o * rise) / z, wall = (f: (s: number, y: number) => V3): Quad => [f(-1, b), f(1, b), f(1, h), f(-1, h)];
  const gable = (s: number): Quad => [[s * x, h, s * z], [s * x, h, -s * z], [s * x, h + rise, 0], [s * x, h + rise, 0]];
  const slope = (s: number): Quad => [[-s * (x + o), e, s * (z + o)], [s * (x + o), e, s * (z + o)], [s * (x + o), h + rise + 0.012, 0], [-s * (x + o), h + rise + 0.012, 0]];
  return { walls: quads([wall((s, y) => [s * x, y, z]), wall((s, y) => [-s * x, y, -z]), wall((s, y) => [x, y, -s * z]), wall((s, y) => [-x, y, s * z]), gable(1), gable(-1)]), roof: quads([slope(1), slope(-1)]) };
}
const box = (w: number, h: number, d: number): BufferGeometry => { const [x, z] = [w / 2, d / 2]; return quads([[[-x, 0, z], [x, 0, z], [x, h, z], [-x, h, z]], [[x, 0, z], [x, 0, -z], [x, h, -z], [x, h, z]], [[-x, 0, -z], [-x, 0, z], [-x, h, z], [-x, h, -z]], [[x, 0, -z], [-x, 0, -z], [-x, h, -z], [x, h, -z]], [[-x, h, z], [x, h, z], [x, h, -z], [-x, h, -z]]]); };
/** Drehkörper mit wenigen Ecken: Helm, Mühle, Baum. Profil von unten nach oben. */
const cone = (profile: readonly (readonly [r: number, y: number])[], n: number, turn = 0): BufferGeometry => {
  const points = profile.flatMap(([r, y]) => Array.from({ length: n }, (_, i): V3 => { const a = ((i + turn) / n) * 2 * Math.PI; return [Math.sin(a) * r, y, Math.cos(a) * r]; })).flat() as number[], index: number[] = [];
  for (let j = 0; j + 1 < profile.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n); index.push(a, b, b + n, a, b + n, a + n); }
  return finish({ points, index }, { crease: 70 });
};
const window = (x: number, y: number, z: number, w = 0.055, h = 0.085): Quad => [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]];

/** x, Tiefe, Drehung, Breite, Tiefe, Traufe, First. Von vorn am Ufer bis hinten am Hang. */
const HOUSES: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [1.02, 26.2, 12, 0.5, 0.36, 0.3, 0.22], [1.66, 26.0, 92, 0.42, 0.44, 0.34, 0.24], [2.2, 26.3, -8, 0.56, 0.36, 0.32, 0.24], [2.92, 26.4, 80, 0.4, 0.5, 0.36, 0.26], [3.6, 26.9, -14, 0.52, 0.36, 0.3, 0.22],
  [1.35, 27.6, -6, 0.46, 0.34, 0.34, 0.24], [1.95, 27.9, 86, 0.38, 0.42, 0.42, 0.26], [3.3, 28.1, 4, 0.5, 0.36, 0.36, 0.26], [4.2, 28.2, 70, 0.42, 0.46, 0.34, 0.24],
  [2.05, 29.6, 10, 0.44, 0.34, 0.34, 0.24], [3.75, 29.8, -10, 0.46, 0.34, 0.32, 0.24], [5.1, 28.8, -20, 0.5, 0.36, 0.3, 0.22], [0.35, 27.3, 20, 0.42, 0.34, 0.28, 0.22],
];
const CHURCH = { x: 2.72, d: 28.9 };

export type Village = { painted: BufferGeometry[]; lights: BufferGeometry[]; mirror: Quad[] };
export function village(kit: Kit): Village {
  const painted: BufferGeometry[] = [], lights: BufferGeometry[] = [], mirror: Quad[] = [], random = kit.rng("dorf");
  const wall = (p: V3, n: V3) => mix(night(p, n, { shine: 0.9 }), hex("#6b4a5e"), 0.28), roof = (p: V3, n: V3) => night(p, n, { dark: 0.72, shine: 1.15, sharp: 1.1 });
  HOUSES.forEach(([x, d, turn, w, deep, h, rise]) => {
    const at = { at: onGround(x, d), rotate: [0, turn, 0] as V3 }, { walls, roof: top } = house(w, deep, h, rise), side = Math.abs(turn) > 45;
    painted.push(ink(kit.place(walls, at), wall), ink(kit.place(top, at), roof), ink(kit.place(kit.place(box(0.055, 0.17, 0.055), { at: [w * 0.27, h + rise * 0.55, -0.05] }), at), roof));
    // Fenster nur auf der Seite zum Tor. Bei gedrehten Häusern ist das der Giebel.
    const [face, wide] = side ? [w / 2, deep] : [deep / 2, w], n = wide > 0.45 ? 3 : 2, panes: Quad[] = [];
    for (let k = 0; k < n; k++) if (random() < 0.82) panes.push(window(((k + 0.5) / n - 0.5) * wide * 0.86, h * 0.42, face + 0.012));
    if (side || random() < 0.3) panes.push(window(0, h * 1.12, face + (side ? 0.012 : -0.5), 0.045, 0.06));
    if (panes.length) lights.push(kit.place(quads(panes), { at: at.at, rotate: [0, side ? turn - 90 : turn, 0] }));
    if (d < 26.6) mirror.push(...panes.slice(0, 2).map((p): Quad => { const cx = x + (p[0][0] + p[1][0]) / 2, a = LAKE.far - 0.75, b = a - 0.9 - random() * 1.1, y = LAKE.y + 0.012, at = (r: number, w: number): V3 => [((cx + w) * (13.5 + r)) / (13.5 + d), y, -r]; return [at(b, -0.02), at(b, 0.02), at(a, 0.026), at(a, -0.026)]; }));
  });
  // Kirche: Schiff, Turm, spitzer Helm mit Kugel, Uhr
  const c = { at: onGround(CHURCH.x, CHURCH.d) }, nave = house(0.95, 0.46, 0.5, 0.36), put = (g: BufferGeometry, x: number, y: number) => kit.place(kit.place(g, { at: [x, y, 0.02] }), c);
  painted.push(ink(kit.place(nave.walls, c), wall), ink(kit.place(nave.roof, c), roof), ink(put(box(0.31, 1.5, 0.31), -0.52, -0.35), wall), ink(put(cone([[0.255, 1.12], [0.12, 1.42], [0, 2.02]], 4, 0.5), -0.52, 0), roof), ink(put(cone([[0, 1.99], [0.028, 2.03], [0, 2.07]], 5), -0.52, 0), (p, n) => mix(night(p, n), hex("#e2b56a"), 0.6)));
  lights.push(kit.place(quads([window(-0.52, 0.86, 0.185, 0.07, 0.15), ...[-0.1, 0.12, 0.34].map((x) => window(x, 0.17, 0.245, 0.06, 0.2))]), c));
  // Mühle: Turm und Haube, die Flügel dreht `pivot:muehlenrad`
  const m = { at: onGround(MILL.x, MILL.d, -0.1) };
  painted.push(ink(kit.place(cone([[0.27, -0.2], [0.17, MILL.height - 0.12]], 9), m), wall), ink(kit.place(cone([[0.205, MILL.height - 0.12], [0.17, MILL.height + 0.02], [0, MILL.height + 0.16]], 9), m), roof));
  lights.push(kit.place(quads([window(0.03, 0.34, 0.235, 0.06, 0.09), window(-0.01, 0.66, 0.212, 0.045, 0.07)]), m));
  return { painted, lights, mirror };
}
/** Vier Flügel mit Sprossen, um Z drehend. Tuch halb gesetzt. */
export function sails(kit: Kit): BufferGeometry {
  const blade = quads([[[-0.012, 0.03, 0], [0.012, 0.03, 0], [0.012, 0.66, 0], [-0.012, 0.66, 0]], ...[0.17, 0.29, 0.41, 0.53, 0.65].map((y): Quad => [[0.012, y - 0.014, 0], [0.13, y - 0.014, 0], [0.13, y, 0], [0.012, y, 0]]), [[0.118, 0.156, 0], [0.13, 0.156, 0], [0.13, 0.65, 0], [0.118, 0.65, 0]], [[0.014, 0.17, -0.006], [0.128, 0.17, -0.006], [0.128, 0.65, -0.006], [0.014, 0.65, -0.006]]]);
  const color = (p: V3) => (p[2] < -0.003 ? hex("#8a739f") : hex("#1c1434"));
  return kit.merge([0, 90, 180, 270].map((a) => kit.place(ink(blade.clone(), color), { rotate: [0, 0, a] })), ink(kit.place(cone([[0.045, 0], [0.03, 0.03], [0, 0.04]], 6), { rotate: [90, 0, 0] }), () => hex("#2a1f4e")));
}

/** Zypressen am ersten Hügel wie im Original, Tannen auf Kämmen und um das Dorf. */
export function trees(kit: Kit): BufferGeometry[] {
  const random = kit.rng("baeume"), out: BufferGeometry[] = [], bark = (p: V3, n: V3) => night(p, n, { dark: 0.66, shine: 0.72, sharp: 2 });
  const cypress = (x: number, d: number, h: number) => out.push(ink(kit.place(cone([[0.05, 0], [0.13, 0.16], [0.15, 0.36], [0.1, 0.7], [0, 1]], 7, random()), { at: onGround(x, d, -0.06), scale: [h * (0.95 + random() * 0.2), h, h] }), bark));
  for (const [x, d, h] of [[-1.72, 10.6, 1.28], [-2.02, 11, 1.02], [-1.36, 11.6, 0.8], [1.86, 11, 1.12], [2.12, 11.5, 0.85], [-4.4, 9.4, 1.5], [-4.9, 10, 1.2], [5.2, 9.2, 1.5], [6.1, 9.8, 1.25]] as const) cypress(x, d, h);
  const fir = (x: number, d: number, h: number, n = 5) => out.push(ink(kit.place(kit.merge(cone([[0.24, 0.05], [0.07, 0.55]], n, random()), cone([[0.18, 0.4], [0, 1]], n, random())), { at: onGround(x, d, -0.05), scale: h * (0.85 + random() * 0.4) }), bark));
  const grove = (n: number, x: number, d: number, wide: number, deep: number, h: number) => { for (let i = 0; i < n; i++) fir(x + (random() - 0.5) * wide * (0.6 + random() * 0.4), d + (random() - 0.5) * deep, h); };
  grove(7, -3.6, 12.3, 2.4, 1, 0.62); grove(7, 3.9, 12.2, 2.6, 1, 0.62); grove(8, -4.6, 29.2, 3.4, 2.6, 0.72); grove(7, 5.6, 30.4, 2.6, 1.6, 0.7); grove(5, 0.2, 29.6, 1.6, 1.6, 0.55); grove(5, 3, 30.8, 2, 0.5, 0.6); grove(3, -9, 12, 5, 3, 0.9); grove(3, 9, 12, 5, 3, 0.9); grove(4, -14, 28, 9, 4, 1); grove(4, 14, 28, 9, 4, 1);
  return out;
}

/** Weg von der Treppe über den ersten Hügel, drüben am Ufer weiter ins Dorf. Alle paar Schritte ein Licht. */
export function road(kit: Kit): { painted: BufferGeometry[]; lights: BufferGeometry[] } {
  const painted: BufferGeometry[] = [], lights: BufferGeometry[] = [];
  const ribbon = (list: readonly (readonly [number, number])[], wide: number, lamps: readonly number[]) => {
    const path = kit.curve(list.map(([x, d]): [number, number] => [x, d]), 4), quad: Quad[] = [], edge = path.map(([x, d], i) => { const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]], dx = b[0] - a[0], dd = b[1] - a[1], l = Math.hypot(dx, dd), w = (wide / 2) * (1 - 0.35 * (i / path.length)); return [[x - (dd / l) * w, d + (dx / l) * w], [x + (dd / l) * w, d - (dx / l) * w]] as const; });
    const lift = (x: number, d: number): V3 => onGround(x, d, 0.045 + 0.05 * Math.exp(-(((d - 6) / 1.6) ** 2)));
    for (let i = 0; i + 1 < edge.length; i++) quad.push([lift(...edge[i][0]), lift(...edge[i][1]), lift(...edge[i + 1][1]), lift(...edge[i + 1][0])]);
    const glow = lamps.map((i) => edge[i][i % 2]);
    painted.push(ink(quads(quad, 180), (p, n) => mix(mix(night(p, n), hex("#8a6f9c"), 0.42), hex("#e0a066"), 0.75 * Math.max(0, ...glow.map(([x, d]) => 1 - Math.hypot(p[0] - x, -p[2] - d) / 0.75)))));
    lamps.forEach((i) => { const [x, d] = edge[i][i % 2], s = d > 20 ? 1.3 : 1, at = onGround(x + (i % 2 ? 0.07 : -0.07), d); painted.push(ink(kit.place(cone([[0.014, 0], [0.01, 0.3], [0.04, 0.42], [0, 0.46]], 5), { at, scale: s }), (p, n) => night(p, n, { dark: 0.6 }))); lights.push(kit.place(cone([[0.012, 0.3], [0.032, 0.345], [0.03, 0.39], [0, 0.41]], 6), { at, scale: s })); });
  };
  ribbon([[0, 4.7], [-0.12, 5.6], [-0.55, 6.8], [-1.12, 8.2], [-1.15, 9.6], [-0.7, 10.9], [-0.42, 12.2]], 0.62, [4, 9, 14, 19]);
  ribbon([[-1.5, 25.7], [-0.6, 25.9], [0.3, 26.2], [0.9, 26.9], [1.65, 27.1], [2.5, 27.4]], 0.34, [3, 9, 14]);
  return { painted, lights };
}
