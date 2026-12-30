// Werkstein und Bogenziegel des Kellerflügels: Gewände um jede Öffnung, Halbpfeiler, Eckpfeiler, Schildbögen an den Wänden und die Grate
// des Gewölbes. Die Kanten tragen den dunklen Raum, deshalb ist jeder Stein ein eigener Körper mit Fase.
import type { BufferGeometry } from "three";
import { block } from "../kit/doorway.ts";
import { KALK } from "../kit/kalk.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { archLine, ceilingAt, type Vault } from "../kit/vault.ts";
import { BRICK, brickLeft } from "../werkstatt-huelle/masonry.ts";
import { FRONT, GROOVE, HOLES, JAMB, type Opening, PILLAR, ROOM, type Side, STAND, VAULT } from "./measures.ts";

/** Vorsprung der Steine vor der Wand, Fuge zwischen ihnen */
const PROUD = 0.05, JOINT = 0.003;
/** Nasser Stein, oft überstrichen, unten dunkler. Das Material ist `putz` in dunklem Ton: `stein` stünde violett und hart vor der Wand. Blank sind nur die Kanten: Auf ihnen steht das Licht. */
function damp(kit: Kit, g: BufferGeometry, y: number, random: () => number): BufferGeometry {
  kit.paint(g, y < 1.2 ? { tone: -0.95 + random() * 0.3, dirt: 0.35, wear: 0.12 } : { tone: -0.75 + random() * 0.4, dirt: 0.2, wear: 0.1 });
  return kit.paint(g, { wear: 1, where: (p, [, , nz]) => (Math.abs(nz) > 0.2 && Math.abs(nz) < 0.93 ? Math.max(0, kit.noise(p[0] * 7, p[1] * 7, p[2] * 7) * 2.2 - 0.4) : 0) });
}
/** Umriss eines Keilsteins zwischen zwei Radien und zwei Winkeln, Mitte des Bogens in der Höhe `spring` */
function wedge([near, far]: V2, spring: number, [from, to]: V2): V2[] {
  const on = (t: number, r: number): V2 => [Math.cos(t) * r, spring + Math.sin(t) * r], ts = [0, 0.33, 0.67, 1].map((k) => from + (to - from) * k);
  return [...ts.map((t) => on(t, far)), ...[...ts].reverse().map((t) => on(t, near))];
}
/** Schichten einer senkrechten Steinreihe bis `top`. An der Rille ist eine Lücke. */
function courses(top: number, high = 0.35): V2[] {
  const split = (a: number, b: number): V2[] => { const n = Math.max(1, Math.round((b - a) / high)); return Array.from({ length: n }, (_, i): V2 => [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n]); };
  return [...split(0, GROOVE.lo), ...split(GROOVE.hi, top)];
}
/** Gewände und Bogen um eine Öffnung, Ursprung Mitte unten. Die Steine reichen in die Laibung, die Rille läuft um ihre Kante. */
export function surround(kit: Kit, seed: string, { half, spring }: Opening): BufferGeometry[] {
  const random = kit.rng(seed), out: BufferGeometry[] = [], count = 2 * Math.round(half * 5) + 5;
  const put = (outline: V2[], front: number, y: number) => out.push(damp(kit, kit.place(kit.extrude(outline, { depth: JAMB + front, bevel: 0.012, segments: 1, rim: 0 }), { at: [0, 0, -JAMB] }), y, random));
  for (const s of [-1, 1]) {
    const side = (near: number, far: number): V2 => (s < 0 ? [-far, -near] : [near, far]), slab = ([x0, x1]: V2, [y0, y1]: V2): V2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    courses(spring).forEach(([y0, y1], i) => put(slab(side(half + random() * 0.004, half + (i % 2 ? 0.27 : 0.18) + random() * 0.02), [y0 + JOINT, y1 - JOINT]), PROUD + random() * 0.012, y0));
    out.push(kit.paint(kit.place(kit.extrude(slab(side(half + GROOVE.deep, half + 0.17), [GROOVE.lo - 0.02, GROOVE.hi + 0.02]), { depth: JAMB + PROUD - GROOVE.deep, bevel: 0.001, segments: 1, rim: 0 }), { at: [0, 0, -JAMB] }), { tone: -0.5, wear: 1 }));
  }
  for (let i = 0; i < count; i++) {
    const key = i === (count - 1) / 2, far = half + (key ? 0.3 : 0.2 + random() * 0.025), inner = half + (key ? -0.012 : random() * 0.005);
    put(wedge([inner, far], spring, [(Math.PI * i) / count + JOINT, (Math.PI * (i + 1)) / count - JOINT]), PROUD + (key ? 0.035 : random() * 0.014), spring);
  }
  return out;
}
/** Halbpfeiler der Rückwand vom Boden bis unter den Schildbogen, mit Fuß und Deckplatte */
function pillar(kit: Kit, x: number, nr: number): BufferGeometry[] {
  const random = kit.rng(`keller-pfeiler-${nr}`), { w, out } = PILLAR, top = ceilingAt(VAULT, x, 0) - 0.22, back = 0.03;
  const stone = (wide: number, deep: number, y0: number, y1: number) => damp(kit, kit.place(block(wide, y1 - y0 - 2 * JOINT, deep + back, 0.012), { at: [x, (y0 + y1) / 2, -back] }), y0, random);
  return [...courses(top, 0.38).map(([y0, y1], i) => stone(w + (random() - 0.5) * 0.016 + (i ? 0 : 0.08), out + (random() - 0.5) * 0.01 + (i ? 0 : 0.05), y0, y1)), stone(w + 0.12, out + 0.06, top, top + 0.09),
    kit.paint(kit.place(block(w - 0.03, 0.08, out - GROOVE.deep + back, 0.001), { at: [x, 1.05, -back] }), { tone: -0.5, wear: 1 })];
}
/** Eckpfeiler hinten, auf ihnen stehen die Grate */
function corner(kit: Kit, side: "left" | "right"): BufferGeometry[] {
  const random = kit.rng(`keller-ecke-${side}`), s = side === "left" ? 1 : -1, x = side === "left" ? 0 : ROOM.w, size = 0.3;
  const stone = (wide: number, y0: number, y1: number) => damp(kit, kit.place(kit.bevelBox(wide, y1 - y0 - 2 * JOINT, wide, { bevel: 0.012, segments: 1, rim: 0 }), { at: [x + s * (wide / 2 - 0.02), (y0 + y1) / 2, wide / 2 - 0.02] }), y0, random);
  return [...courses(VAULT.spring - 0.09, 0.38).map(([y0, y1], i) => stone(size + (i ? (random() - 0.5) * 0.012 : 0.06), y0, y1)), stone(size + 0.08, VAULT.spring - 0.09, VAULT.spring),
    kit.paint(kit.place(kit.bevelBox(size - 0.04, 0.08, size - 0.04, { bevel: 0.001, segments: 1, rim: 0 }), { at: [x + s * 0.12, 1.05, 0.12] }), { tone: -0.5, wear: 1 })];
}
/** Jeder Bogenziegel zeigt genau einen Stein des Materials, sonst liefen gemalte Fugen quer über ihn */
export function oneBrick(g: BufferGeometry, wide: number, long: number, random: () => number): BufferGeometry {
  const row = 40 + Math.floor(random() * 30), left = brickLeft(row, 30 + Math.floor(random() * 30)), p = g.attributes.position!, uv = g.attributes.uv!;
  for (let i = 0; i < p.count; i++) uv.setXY(i, left + BRICK.w * (0.5 + (0.8 * p.getY(i)) / long), (row + 0.5 + (0.54 * p.getX(i)) / wide) * BRICK.h);
  return Object.assign(g, { userData: { uv: "wall", painted: true } });
}
/** Bogen aus einer Lage hochkant stehender Ziegel in der Ebene z = 0. Der Rücken steckt im Gewölbe und fehlt, je Stein 18 Dreiecke. */
function ring(kit: Kit, seed: string, long: number): BufferGeometry[] {
  const random = kit.rng(seed), v: Vault = { w: long, d: 0, spring: VAULT.spring, rise: VAULT.rise }, high = 0.17, line = archLine(v, 600, 0.05), out: BufferGeometry[] = [], step = 0.081;
  let run = 0, next = step / 2;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1]!, [bx, by] = line[i]!;
    run += Math.hypot(bx - ax, by - ay);
    if (run < next) continue;
    next += step;
    const lying = kit.place(oneBrick(block(step - 0.008, 0.17 + random() * 0.012, high + random() * 0.01, 0.008), step, 0.18, random), { rotate: [90, 0, 0] });
    out.push(kit.paint(kit.place(lying, { at: [bx, by, 0], rotate: [0, 0, (Math.atan2(by - ay, bx - ax) * 180) / Math.PI] }), { tone: KALK.arch.tone - 0.25 + (random() - 0.5) * 0.4, dirt: KALK.arch.dirt * 0.6, wear: 0.4 }));
  }
  return out;
}
/** Vor der Kamera hängt kein Bogenstein im Bild, dort spart die Hülle Dreiecke */
const seen = (all: BufferGeometry[], most = 6.8): BufferGeometry[] => all.filter((g) => { g.computeBoundingBox(); return g.boundingBox!.min.z < most; });
/** Schildbögen an drei Wänden, zwei Grate von Ecke zu Ecke und der Schlussstein */
export function ribs(kit: Kit): BufferGeometry[] {
  const { spring, rise } = VAULT, { w, d } = ROOM, diagonal = Math.hypot(w, d), turn = (Math.atan2(d, w) * 180) / Math.PI;
  const walls: [number, readonly [number, number, number], number][] = [[w, [0, 0, 0], 0], [d, [0, 0, d], 90], [d, [w, 0, 0], -90]];
  const boss = kit.paint(kit.place(kit.lathe([[0, 0], [0.13, 0], [0.19, 0.035], [0.21, 0.09], [0.21, 0.2], [0, 0.2]], { segments: 18, bevel: 0.006, bevelSegments: 1 }), { at: [w / 2, spring + rise - 0.15, d / 2] }), { tone: -0.5, wear: 0.4 });
  return [boss, ...walls.flatMap(([long, at, y], i) => seen(ring(kit, `keller-schild-${i}`, long).map((g) => kit.place(kit.place(g, { at: [0, 0, 0.075] }), { at, rotate: [0, y, 0] })))),
    ...([[0, -turn], [w, turn - 180]] as const).flatMap(([x, y], i) => seen(ring(kit, `keller-grat-${i}`, diagonal).map((g) => kit.place(g, { at: [x, 0, 0], rotate: [0, y, 0] }))))];
}
export function masonry(kit: Kit): BufferGeometry[] {
  const around = (side: Side) => HOLES[side].flatMap((hole, i) => surround(kit, `keller-bogen-${side}-${i}`, hole).map((g) => kit.place(kit.place(g, { at: [hole.at, 0, 0] }), STAND[side])));
  return [...around("back"), ...around("left"), ...around("right"), ...PILLAR.x.flatMap((x, i) => pillar(kit, x, i)), ...corner(kit, "left"), ...corner(kit, "right")].filter((g) => { g.computeBoundingBox(); return g.boundingBox!.min.z < FRONT; });
}
