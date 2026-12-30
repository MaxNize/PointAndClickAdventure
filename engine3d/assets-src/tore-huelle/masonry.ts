// Mauer der Tore: Lagen aus großen Quadern, um beide Runde ausgeschnitten, ihre Kränze aus Keilsteinen, der Pfeiler mit dem Gegengewicht.
// Aller Stein trägt dunklen `putz`: Die Adern von `stein` glühten im hellen Streiflicht. Seine Tönung bleibt nahe −1, dort ist er am wenigsten
// rot. Unterschiede zwischen den Steinen macht der Schmutz, der den Farbton lässt.
import type { BufferGeometry } from "three";
import type { Kit, V2 } from "../kit/index.ts";
import { slab } from "../lehrsaal-huelle/slab.ts";
import { AXIS, BLIND, CROWN, GATE, PIER, YARD } from "./plan.ts";

const { w: W } = YARD, SUNK = 0.7;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
export const around = (x: number, r: number, from: number, to: number, n: number): V2[] => Array.from({ length: n + 1 }, (_, i) => { const t = from + ((to - from) * i) / n; return [x + r * Math.cos(t), GATE.y + r * Math.sin(t)]; });
const round = (x: number, r: number) => around(x, r, 0, 2 * Math.PI, 96).slice(0, -1).reverse();
/** Kranz des Tors und des blinden Runds: Halbmesser außen, abwechselnd */
const WREATH = [2.6, 2.7] as const, NICHE = [2.44, 2.5] as const;

/** Steine der Laibung: so weit (m) stehen sie vor dem Kern, so viele rundum, so viele hintereinander */
const REVEAL = { deep: 0.03, around: 28, rows: 3 } as const;

/** Mauerkern mit dem Tor, davor eine Schale mit beiden Runden. Sie liegt hinter den Quadern und ist nur in den Fugen zu sehen. */
export function core(kit: Kit): BufferGeometry[] {
  const { low, high, from, to } = CROWN, outline: V2[] = [[-1, -SUNK], [W + 1, -SUNK], [W + 1, low], [to, low], [to, high], [from, high], [from, low], [-1, low]], solid = (holes: V2[][], depth: number, z: number) => kit.place(kit.extrude({ outline, holes }, { depth, bevel: 0, rim: 0 }), { at: [0, 0, z] });
  return [solid([round(AXIS, GATE.r + REVEAL.deep)], GATE.deep - BLIND.deep, -GATE.deep), solid([round(AXIS, GATE.r + REVEAL.deep), round(BLIND.x, GATE.r)], BLIND.deep - 0.03, -BLIND.deep)].map((g) => own(kit.paint(kit.refine(g, 0.5), { tone: -1, dirt: 0.9 })));
}

type Block = { x0: number; x1: number; y0: number; y1: number };
const CUT = 2.42, STEPS = [0.01, 0.25, 0.5, 0.75, 0.99];
const inside = (x: number, y: number, cx: number) => Math.hypot(x - cx, y - GATE.y) < CUT;
/** Liegt der ganze Stein in einem der beiden Runde? */
const gone = ({ x0, x1, y0, y1 }: Block) => STEPS.every((u) => STEPS.every((v) => [AXIS, BLIND.x].some((c) => inside(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, c))));
const touches = ({ x0, x1, y0, y1 }: Block, cx: number) => inside(Math.min(x1, Math.max(x0, cx)), Math.min(y1, Math.max(y0, GATE.y)), cx);

/** Lage ab der Höhe y: ihre Höhe und wie weit sie reicht. An jeder Krone endet eine Lage, darüber geht es nur über dem Tor weiter. */
function layer(y: number, roll: () => number): { h: number; left: number; right: number; above: boolean } {
  const free = y < 1.2 ? 0.44 : 0.33 + 0.12 * roll(), above = y > CROWN.low - 0.01, end = above ? CROWN.high : CROWN.low, h = y + free > end - 0.2 ? end - y : free;
  return above ? { h, left: CROWN.from, right: CROWN.to, above } : { h, left: -0.25 - 0.6 * roll(), right: W + 0.2, above };
}

/** Quader in Lagen, jeder anders getönt und verschieden weit vor. Wo ein Rund ansetzt, ist er ausgeschnitten. */
export function courses(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("quader"), out: BufferGeometry[] = [], drill = [AXIS, BLIND.x].map((x) => kit.place(kit.lathe([[0, 0], [CUT, 0], [CUT, 1], [0, 1]], { segments: 96, bevel: 0 }), { at: [x, GATE.y, -0.5], rotate: [90, 0, 0] }));
  for (let y = -0.02, row = 0; y < CROWN.high - 0.01; row++) {
    const low = y < 1.2, { h, left, right, above } = layer(y, roll);
    for (let x = left; x < right - 0.01;) {
      const wide = (low ? 0.95 : 0.6) + 0.6 * roll(), w = above && x + wide > right - 0.35 ? right - x : wide, b: Block = { x0: x + 0.005, x1: x + w - 0.005, y0: y + 0.005, y1: y + h - 0.005 };
      x += w;
      if (gone(b)) continue;
      const out3 = (low ? 0.02 : 0) + 0.022 * roll(), size = [b.x1 - b.x0, b.y1 - b.y0, 0.09] as const, at = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, out3 - 0.045] as const, cuts = drill.filter((_, i) => touches(b, [AXIS, BLIND.x][i]!));
      const g = cuts.length ? kit.csg.cut(kit.place(kit.bevelBox(...size, { bevel: 0.012, segments: 1, rim: 0 }), { at: [...at] }), cuts) : kit.place(slab(kit, ...size, { bevel: 0.013 + 0.01 * roll(), rows: 2, sides: false }), { at: [...at] });
      out.push(own(kit.paint(kit.uv(kit.refine(g, 0.5), "wall", { offset: [x * 1.3, row * 0.7] }), { tone: -1 + 0.22 * roll(), wear: 0.03, dirt: 0.1 + 0.75 * roll() })));
    }
    y += h;
  }
  return out;
}

/** Kranz aus Keilsteinen um ein Rund. Das Rad streift knapp davor vorbei, deshalb steht keiner weiter als 6 cm vor. */
function wedges(kit: Kit, x: number, radii: readonly [number, number], n: number, name: string, free: (at: V2) => boolean): BufferGeometry[] {
  const roll = kit.rng(name);
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.02) * 2 * Math.PI) / n, b = ((i + 0.98) * 2 * Math.PI) / n, m = (a + b) / 2, depth = 0.1 + (i % 2 ? 0 : 0.018) + 0.008 * roll(), tone = -1 + 0.25 * roll();
    if (!free([x + 2.5 * Math.cos(m), GATE.y + 2.5 * Math.sin(m)])) return [];
    return [own(kit.paint(kit.uv(kit.refine(kit.place(kit.extrude([...around(x, radii[i % 2]!, a, b, 4), ...around(x, GATE.r, b, a, 4)], { depth, bevel: 0.013, segments: 1, rim: 0 }), { at: [0, 0, -0.065] }), 0.3), "wall", { offset: [i * 0.7, 0] }), { tone, wear: 0.05, dirt: 0.5 * roll() }))];
  }).flat();
}
export const wreaths = (kit: Kit): BufferGeometry[] => [...wedges(kit, AXIS, WREATH, 28, "kranz", () => true), ...wedges(kit, BLIND.x, NICHE, 28, "kranz-blind", ([x, y]) => Math.hypot(x - AXIS, y - GATE.y) > 2.72)];

/** Grund des blinden Runds: Bogensteine in Ringen, dunkler als die Mauer. Kratzer und Reif zeigen, dass hier sonst das Rad steht. */
export function niche(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("rund"), out: BufferGeometry[] = [];
  for (const [r0, r1, n] of [[0.42, 1.02, 7], [1.02, 1.62, 13], [1.62, 2.24, 20]] as const) for (let i = 0; i < n; i++) {
    const s = r0, a = ((i + s) * 2 * Math.PI) / n + 0.006 / r1, b = ((i + 1 + s) * 2 * Math.PI) / n - 0.006 / r1, k = Math.max(3, Math.round(((b - a) * r1) / 0.2));
    out.push(own(kit.paint(kit.uv(kit.refine(kit.place(kit.extrude([...around(BLIND.x, r1 - 0.007, a, b, k), ...around(BLIND.x, r0 + 0.007, b, a, k)], { depth: 0.03 + 0.012 * roll(), bevel: 0.008, segments: 1, rim: 0 }), { at: [0, 0, -BLIND.deep - 0.012] }), 0.35), "wall", { offset: [i, r0] }), { tone: -1 + 0.2 * roll(), dirt: 0.3 + 0.5 * roll() })));
  }
  out.push(own(kit.paint(kit.place(kit.lathe([[0, 0], [0.413, 0], [0.413, 0.05], [0, 0.05]], { segments: 40, bevel: 0.01, bevelSegments: 1 }), { at: [BLIND.x, GATE.y, -BLIND.deep - 0.012], rotate: [90, 0, 0] }), { tone: -0.9, dirt: 0.4 })));
  return out;
}

/** Pfeiler rechts, er steht über die Mauer hinaus: Unter seiner Platte verschwindet das Seil des Gewichts */
export function pier(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("pfeiler"), out: BufferGeometry[] = [], { x, w, deep } = PIER;
  const block = (bw: number, h: number, d: number, at: V2) => out.push(own(kit.paint(kit.uv(kit.refine(kit.place(slab(kit, bw, h - 0.01, d, { bevel: 0.016, rows: 2 }), { at: [at[0], at[1] + h / 2, d / 2 - 0.02] }), 0.3), "wall", { offset: [at[1], bw] }), { tone: -1 + 0.2 * roll(), wear: 0.05, dirt: 0.15 + 0.5 * roll() })));
  block(w + 0.24, 0.4, deep + 0.14, [x, 0]);
  for (let y = 0.4, i = 0; y < 5.55; y += 0.515, i++) block(w - (i % 2) * 0.07, 0.515, deep, [x, y]);
  block(w + 0.22, 0.24, deep + 0.42, [x, 5.55]);
  return out;
}

/** Deckplatten der Krone, sie stehen vorn und an den Stufen ein wenig über. Auf den Seitenmauern liegt je eine Reihe längs. */
export function coping(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("krone"), out: BufferGeometry[] = [], { low, high, from, to, cap } = CROWN, deep = GATE.deep + 0.2;
  const plate = (w: number, d: number, [x, y, z]: readonly [number, number, number]) => out.push(own(kit.paint(kit.uv(kit.refine(kit.place(slab(kit, w - 0.008, cap + 0.012 * roll(), d, { bevel: 0.018, rows: 2 }), { at: [x, y + cap / 2, z] }), 0.4), "wall", { offset: [x, z] }), { tone: -1 + 0.2 * roll(), dirt: 0.1 + 0.5 * roll() })));
  for (const [a, b, y] of [[-0.95, from, low], [from - 0.09, to + 0.09, high], [to, W + 0.95, low]] as const) { const n = Math.round((b - a) / 0.92); for (let i = 0; i < n; i++) plate((b - a) / n, deep, [a + ((b - a) * (i + 0.5)) / n, y, 0.09 - deep / 2]); }
  for (const x of [-0.46, W + 0.46]) for (let z = 0.6; z < YARD.d + 1; z += 0.94) plate(1.08, 0.94, [x, low, z]);
  return out;
}

/**
 * Laibung des Tors: Bogensteine in drei Reihen, auf Lücke gesetzt. Man sieht sie nur, wenn das Tor offen ist, dann steht sie immer im selben
 * Morgenlicht. Deshalb ist sie gemalt (`bild`): Im streifenden Licht zeichnete `putz` Flecken wie Tarnmuster. Hell ist sie zur Schwelle draußen
 * hin, vor allem links, denn das Licht kommt von rechts. Dort liegt im Winter Reif.
 * `tones`: Grund, im Licht, an der Schwelle, in den Fugen
 */
export const REVEALS = { winter: ["#212a42", "#5a6f94", "#aebfe2", "#121a2a"], sommer: ["#363036", "#8c7458", "#e2c48c", "#1e1a1e"] } as const;
export function reveal(kit: Kit, tones: (typeof REVEALS)[keyof typeof REVEALS]): BufferGeometry[] {
  const roll = kit.rng("laibung"), { deep, around: n, rows } = REVEAL, front = -0.06, long = (GATE.deep + front) / rows, clamp = (v: number) => Math.min(1, Math.max(0, v));
  /** Wie weit draußen, 0 bis 1, und wie sehr dem Licht zugewandt */
  const out = (z: number) => clamp(-z / GATE.deep), sun = (x: number, y: number) => clamp(0.45 - 0.45 * ((x - AXIS) / GATE.r) - 0.2 * ((y - GATE.y) / GATE.r));
  return Array.from({ length: rows }, (_, row) => Array.from({ length: n }, (_, i) => {
    const s = (row % 2) / 2, step = (2 * Math.PI) / n, a = (i + s + 0.012) * step, b = (i + s + 0.988) * step, own1 = 0.3 * roll();
    if (GATE.y + GATE.r * Math.max(Math.sin(a), Math.sin(b)) < -0.1) return [];
    const g = kit.place(kit.extrude([...around(AXIS, GATE.r + deep + 0.02, a, b, 4), ...around(AXIS, GATE.r + 0.004 * roll(), b, a, 4)], { depth: long - 0.01, bevel: 0.009, segments: 2, rim: 0 }), { at: [0, 0, -GATE.deep + row * long + 0.005] });
    const fine = kit.refine(g, 0.15), grain = ([x, y, z]: readonly number[]) => kit.noise(x! * 14, y! * 14, z! * 14) - 0.5;
    kit.paintColor(fine, tones[0]);
    kit.paintColor(fine, tones[1], { where: (p) => clamp((0.1 + own1 + 0.75 * out(p[2])) * (0.45 + 0.75 * sun(p[0], p[1])) + 0.18 * grain(p)) });
    kit.paintColor(fine, tones[2], { where: (p) => clamp(1.25 * out(p[2]) ** 5 * (0.35 + 0.8 * sun(p[0], p[1])) + 0.1 * grain(p)) });
    // In den Fugen bleibt es dunkel.
    return [own(kit.paintColor(fine, tones[3], { where: (p) => (Math.hypot(p[0] - AXIS, p[1] - GATE.y) > GATE.r + 0.014 ? 0.85 : 0) }))];
  }).flat()).flat();
}

/** Reif an der äußeren Kante der Laibung: ein dünner, ungleich breiter Saum, unten dichter als oben */
export function rime(kit: Kit): BufferGeometry {
  const at = (a: number): [number, number, number] => [AXIS + (GATE.r + 0.012) * Math.cos(a), GATE.y + (GATE.r + 0.012) * Math.sin(a), -GATE.deep + 0.015], from = -0.92, to = Math.PI + 0.92, m = 150;
  const g = kit.tube(Array.from({ length: m + 1 }, (_, i) => at(from + ((to - from) * i) / m)), 0.02, { radial: 6 });
  const centre = (x: number, y: number) => { const a = Math.atan2(y - GATE.y, x - AXIS); return at(a); };
  return own(kit.paint(kit.deform(g, (p) => { const c = centre(p.x, p.y), k = 0.25 + 1.5 * kit.noise(p.x * 3.1, p.y * 3.1, 6) * (p.y < GATE.y ? 1.15 : 0.8); p.set(c[0] + (p.x - c[0]) * k, c[1] + (p.y - c[1]) * k, c[2] + (p.z - c[2]) * k * 2.4); }), { tone: 1 }));
}
