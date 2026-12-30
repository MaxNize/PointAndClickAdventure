// Was auf und vor Reginas Bett liegt: ein aufgeschlagenes Buch mit Feder als Lesezeichen, ein Bündel Briefe, Hausschuhe.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

type Placed = { at: V3; turn: number };
const put = (kit: Kit, g: BufferGeometry, { at, turn }: Placed) => kit.place(g, { at, rotate: [0, turn, 0] });

/** Aufgeschlagen, die linke Hälfte dicker: Sie ist fast durch. Mitte des Rückens im Ursprung, lesbar von +Z */
export function openBook(kit: Kit, place: Placed) {
  const w = 0.125, d = 0.18, side = (s: 1 | -1, thick: number) => cloth(16, 22, (v, u) => {
    const t = s > 0 ? u : 1 - u, bulge = Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * thick * (1 - 0.35 * t) + 0.004 * Math.sin(t * Math.PI);
    return [s * t * w, 0.005 + bulge + curl(kit, s, t, v), (v - 0.5) * d];
  }, 0);
  // Der Block bleibt unter der gewölbten Seite, sonst steht seine Kante am Falz über den Zeilen.
  const block = (s: 1 | -1, thick: number) => kit.deform(kit.place(kit.refine(kit.bevelBox(w * 0.97, thick * 0.72, d - 0.004, { bevel: 0, rim: 0 }), 0.012), { at: [s * w * 0.5, 0.004 + thick * 0.33, 0] }), (p) => { p.y = Math.min(p.y, 0.0044 + lift(Math.abs(p.x), thick, w)); });
  const cover = kit.paintWear(kit.paint(kit.place(kit.refine(kit.bevelBox(2 * w + 0.014, 0.0045, d + 0.012, { bevel: 0.0015, segments: 2, rim: 0 }), 0.05), { at: [0, 0.00225, 0] }), { tone: -0.2 }), { amount: 0.7, radius: 0.012 });
  // Beide Seiten beginnen links: rechts am Falz, links am Außenrand. Die Tinte liegt auf der gewölbten Seite, auch wo die Ecke hochsteht.
  const lines = ([1, -1] as const).flatMap((s) => Array.from({ length: 13 }, (_, i) => {
    const thick = s > 0 ? 0.011 : 0.021, long = i % 5 === 4 ? 0.055 : 0.088, from = s > 0 ? 0.018 : -0.11;
    return cloth(8, 1, (q, v) => { const x = from + long * (1 - q), z = -0.073 + i * 0.0115 + v * 0.0022; return [x, 0.0062 + lift(Math.abs(x), thick, w) + curl(kit, s, Math.abs(x) / w, z / d + 0.5), z]; }, 0);
  }));
  const paper = kit.paint(kit.merge(side(1, 0.011), side(-1, 0.021), block(1, 0.011), block(-1, 0.021)), { tone: 0.3 });
  return { cover: put(kit, cover, place), paper: put(kit, paper, place), ink: put(kit, kit.merge(lines), place) };
}
/** So hoch steht der Außenrand der Seite hoch: `t` quer, `v` längs, beide 0 bis 1 */
const curl = (kit: Kit, s: 1 | -1, t: number, v: number) => 0.0025 * Math.max(0, t - 0.75) * kit.noise(v * 6, s, 2) * 12;
/** Höhe der gewölbten Seite im Abstand `x` vom Rücken */
export const lift = (x: number, thick: number, w: number) => { const t = x / w; return Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * thick * (1 - 0.35 * t) + 0.004 * Math.sin(t * Math.PI); };

/** Schwungfeder: Kiel, zwei Fahnen, an einer Stelle aufgespleißt */
export function feather(kit: Kit, place: Placed): BufferGeometry {
  const long = 0.21, half = (s: 1 | -1) => cloth(4, 40, (u, v) => {
    const t = v, wide = (s > 0 ? 0.017 : 0.011) * Math.sin(Math.min(1, t * 1.6 + 0.02) * Math.PI * 0.5) * Math.sqrt(Math.max(0, 1 - t ** 4)), split = s > 0 && Math.abs(t - 0.45) < 0.02 ? 0.45 : 1;
    const x = (s > 0 ? u : 1 - u) * wide * split;
    return [s * x + 0.02 * t * t, 0.004 + 0.03 * t * t - x * 0.25, -(0.045 + t * (long - 0.045)) - x * 0.7];
  }, 0.0006);
  const shaft = kit.tube(Array.from({ length: 9 }, (_, i): V3 => { const t = i / 8; return [0.02 * Math.max(0, t * 1.27 - 0.27) ** 2, 0.004 + 0.03 * Math.max(0, t * 1.27 - 0.27) ** 2, -long * t]; }), 0.0018, { radial: 6, taper: (t) => 1 - 0.75 * t });
  return put(kit, kit.paint(kit.merge(half(1), half(-1), shaft), { tone: 0.75 }), place);
}

/** Briefe von zu Hause, mit einem Band verschnürt */
export function letters(kit: Kit, place: Placed) {
  const random = kit.rng("briefe"), sheets = Array.from({ length: 7 }, (_, i) => kit.paint(kit.place(kit.bevelBox(0.13, 0.0036, 0.085, { bevel: 0.0008, segments: 1, rim: 0 }), { at: [(random() - 0.5) * 0.008, 0.002 + i * 0.0043, (random() - 0.5) * 0.007], rotate: [0, (random() - 0.5) * 7, 0] }), { tone: 0.5 - random() * 0.6 }));
  const h = 0.0335, loop = (along: "x" | "z") => { const a = along === "x" ? 0.068 : 0.046, p: V3[] = ([[-a, 0], [a, 0], [a, h], [-a, h]] as V2[]).map(([q, y]) => (along === "x" ? [q, y, 0] : [0, y, q])); return kit.tube(p, 0.0022, { closed: true, radial: 6, bend: 0.003 }); };
  const bow = [1, -1].flatMap((s) => [kit.tube([[0, h, 0], [s * 0.016, h + 0.012, 0.007], [s * 0.029, h + 0.006, 0.002], [s * 0.016, h + 0.001, -0.004], [0, h, 0]], 0.0018, { radial: 6 }), kit.tube([[0, h, 0], [s * 0.012, h + 0.002, 0.016], [s * 0.02, h + 0.001, 0.034]], 0.0018, { radial: 6 })]);
  return { paper: put(kit, kit.merge(sheets), place), ribbon: put(kit, kit.merge(loop("x"), loop("z"), ...bow), place) };
}

/** Hausschuh aus Leder, Fersen heruntergetreten. Zehe nach +Z, Mitte der Sohle im Ursprung */
export function slipper(kit: Kit, place: Placed, s: 1 | -1): BufferGeometry[] {
  const width = (t: number) => 0.027 + 0.014 * Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.62) - 0.016 * Math.max(0, t - 0.82) ** 1.2 * 5, long = 0.225, bend = (t: number) => s * 0.012 * Math.sin(t * Math.PI);
  const rim: V2[] = Array.from({ length: 33 }, (_, i): V2 => { const a = (i / 32) * Math.PI * 2, t = 0.5 - 0.5 * Math.cos(a); return [Math.sign(Math.sin(a)) * Math.sqrt(Math.abs(Math.sin(a))) * width(t) + bend(t), (t - 0.5) * long]; }).slice(0, 32);
  const sole = kit.place(kit.extrude(rim.map(([x, z]): V2 => [x, -z]), { depth: 0.009, bevel: 0.002, segments: 1, rim: 0 }), { rotate: [-90, 0, 0] });
  const upper = cloth(26, 18, (u, v) => {
    const t = 0.44 + 0.54 * v, a = Math.PI * u, tall = 0.056 * (1 - 0.62 * v ** 1.6) + 0.008 * Math.sin(a) * (1 - v), w = width(t) * (1 - 0.1 * v);
    return [-Math.cos(a) * w + bend(t), 0.008 + Math.sin(a) ** 0.8 * tall, (t - 0.5) * long - 0.008 * v];
  }, 0.003);
  const heel = cloth(20, 5, (u, v) => { const a = Math.PI * (1 + u), w = width(0.12) + 0.004; return [Math.cos(a) * w * (1 - 0.25 * v) + bend(0.1), 0.008 + 0.018 * Math.sin(v * Math.PI * 0.7), (0.17 - 0.5) * long + Math.sin(a) * 0.035 * (1 - 0.35 * v) - 0.002]; }, 0.003);
  return [sole, upper, heel].map((g) => put(kit, kit.paint(kit.paint(g, { tone: -0.1 }), { wear: 0.6, where: ([, y, z]) => Math.max(0, 1 - Math.hypot((z - 0.08) / 0.05, (y - 0.03) / 0.03)) }), place));
}
