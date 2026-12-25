// Körper der Kupferfigur: alles rund. Die Falten des Gewands steigen als Wirbel um den Leib, der Kragen ist ein Kranz aus
// Blütenblättern, in den Händen liegt eine runde Phiole mit dem Zeichen des Kupfers.
import type { Kit, V2, V3 } from "../kit/index.ts";
import { pleat, type SculptPart } from "../kit/sculpt.ts";
import type { Section, Shape } from "../kit/shapes.ts";
import { both, FIT, NECK, sign, smooth, type Piece } from "./aufbau.ts";

const FLASK = { y: 0.365, z: 0.172, r: 0.066 } as const;
const PETALS = 9;
/** Neun Falten, die sich nach oben um den Leib drehen. */
const swirl: Shape = (x, y, z) => (9 * Math.atan2(x, z)) / (2 * Math.PI) + 2.6 * y + 0.16 * Math.sin(y * 11);
const depth: Shape = (_, y) => 0.012 + 0.04 * (1 - smooth(0.05, 0.36, y)) - 0.012 * smooth(0.44, 0.5, y);

const round = (y: number, x: number, front = x, back = front): Section => ({ y, x, front, back, power: 2 });
const ROBE = [round(0.045, 0.232), round(0.09, 0.214), round(0.2, 0.158), round(0.3, 0.12, 0.11), round(0.35, 0.108, 0.098), round(0.43, 0.118, 0.105), round(0.5, 0.136, 0.1), round(0.55, 0.1, 0.085), round(NECK, 0.074)];

function petals(kit: Kit): SculptPart[] {
  return Array.from({ length: PETALS }, (_, i): SculptPart => {
    const turn = (i * 360) / PETALS, a = (turn * Math.PI) / 180;
    return { shape: kit.sdf.egg([Math.sin(a) * 0.094, 0.583, Math.cos(a) * 0.094], [0.034, 0.042, 0.0125], [24, turn, 0]), k: 0.007 };
  });
}

function shape(kit: Kit): Shape {
  const { sdf, sculpt } = kit;
  const arms = both((s) => [
    { shape: sdf.limb([[s * 0.118, 0.492, 0.004], [s * 0.176, 0.4, 0.036], [s * 0.112, 0.345, 0.118]], [0.042, 0.047, 0.057], 0.03), k: 0.022 },
    { shape: sdf.ball([s * 0.094, 0.342, 0.146], 0.043), k: 0.012, cut: true },
    { shape: sdf.egg([s * 0.066, 0.343, 0.166], [0.03, 0.026, 0.038], [0, -s * 38, 0]), k: 0.004 },
  ]);
  return sculpt.join([
    { shape: sculpt.drapery(sculpt.column(ROBE), swirl, depth) }, ...arms, ...petals(kit),
    { shape: (x, y, z) => Math.max(Math.hypot(x, z) - FIT.kupfer.hole, 0.584 - y), k: 0.004, cut: true },
  ]);
}

/** Runde Phiole mit Hals und Lippe, vorn das Zeichen. */
function flask(kit: Kit): Piece[] {
  const { y, z, r } = FLASK, arc = Array.from({ length: 15 }, (_, i): V2 => { const a = -Math.PI / 2 + (i / 14) * 2.72; return [Math.cos(a) * r, Math.sin(a) * r]; });
  arc[0] = [0, -r];
  const body = kit.place(kit.lathe([...arc, [0.02, 0.078], [0.02, 0.098], [0.03, 0.106], [0.03, 0.114], [0, 0.114]], { segments: 36, bevel: 0.002, crease: 50 }), { at: [0, y, z], rotate: [10, 0, 0] });
  const mark = sign(kit, "kupfer", 0.078, 0.0042, ([u, v]) => [u, y + v - 0.004, z + Math.sqrt(Math.max(0, r * r - u * u - v * v)) + 0.0012]);
  return [[kit.paint(body, { wear: 0.62, dirt: 0.04, tone: 0.4 }), "kupfer"], [mark, "kupfer"]];
}

/** Wulst am Ärmelsaum, damit die Öffnung sauber endet. */
function cuffs(kit: Kit): Piece {
  const rings = [-1, 1].map((s) => {
    const n = 28, u: V3 = [s * 0.75, 0, 0.66], c: V3 = [s * 0.096, 0.3405, 0.137];
    return kit.tube(Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * 2 * Math.PI, k = Math.cos(a) * 0.0525; return [c[0] + u[0] * k, c[1] + Math.sin(a) * 0.0525, c[2] + u[2] * k]; }), 0.0072, { closed: true, radial: 8 });
  });
  return [kit.paint(kit.merge(...rings), { wear: 0.7, tone: 0.4 }), "kupfer"];
}

/** Fuß mit Buckeln wie an getriebenem Geschirr. */
function base(kit: Kit): Piece {
  const g = kit.lathe([[0, 0], [0.246, 0], [0.256, 0.006], [0.268, 0.02], [0.264, 0.034], [0.246, 0.042], [0.238, 0.046], [0.236, 0.056], [0, 0.056]], { segments: 96, bevel: 0.002, crease: 50 });
  kit.deform(g, (p) => { const k = 1 + 0.022 * Math.cos(24 * Math.atan2(p.x, p.z)) * smooth(0.004, 0.02, p.y) * (1 - smooth(0.034, 0.042, p.y)); p.set(p.x * k, p.y, p.z * k); });
  kit.paint(g, { tone: 0.4 });
  kit.paint(g, { wear: 0.75, where: ([, y]) => (y > 0.012 && y < 0.034 ? 0.8 : 0) });
  return [kit.paint(g, { dirt: 0.72, where: ([, y]) => smooth(0.036, 0.044, y) }), "kupfer"];
}

/** Gürtel als gedrehte Schnur mit zwei hängenden Enden. */
function belt(kit: Kit): Piece {
  const n = 36, loop = kit.cord(Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return [Math.sin(a) * 0.123, 0.318 - 0.012 * Math.cos(a), Math.cos(a) * 0.114 + 0.002]; }), { radius: 0.0095, closed: true });
  return [kit.paint(loop, { wear: 0.6, tone: 0.4 }), "kupfer"];
}

export function copperBody(kit: Kit): Piece[] {
  const g = kit.sculpt.mesh(shape(kit), { min: [-0.26, 0.044, -0.26], max: [0.26, 0.65, 0.27], cell: 0.0095, triangles: 15000 });
  const valley = ([x, y, z]: readonly number[]) => 1 - pleat(swirl(x!, y!, z!));
  kit.paint(kit.paintWear(g, { amount: 0.5, dirt: 0.2 }), { tone: 0.4 });
  // Rücken der Falten blank gegriffen, Grünspan nur unten in den Tälern und hinter den Blütenblättern
  kit.paint(g, { wear: 0.8, where: (p, n) => (n[1] > -0.5 ? 0.75 * smooth(0.75, 0.98, 1 - valley(p)) : 0) });
  kit.paint(g, { dirt: 0.92, where: (p) => smooth(0.5, 0.95, valley(p)) * (1 - 0.75 * smooth(0.12, 0.4, p[1])) });
  kit.paint(g, { dirt: 0.8, where: ([x, y, z]) => 0.75 * smooth(0.118, 0.1, Math.hypot(x, z)) * smooth(0.52, 0.55, y) * smooth(0.585, 0.565, y) });
  return [[g, "kupfer"], ...flask(kit), base(kit), belt(kit), cuffs(kit)];
}
