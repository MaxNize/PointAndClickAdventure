// Der Ring um das Incendium: ein uraltes Bauwerk aus Bogengängen, das den Stein umfasst wie eine Fassung. Der Stein ragt weit darüber hinaus.
// Links stehen noch drei Geschosse, zur Sonne hin ist der Ring abgetragen. Tor und Turm blicken zum Pilgerweg, an festen Posten
// brennen kleine Feuer. Alles ist ein Netz im Programm der Kulisse, Licht und Dunst sind je Ecke eingerechnet.
import { BufferAttribute, BufferGeometry, Color, Vector3 } from "three/webgpu";
import { clamp, smooth, STONE } from "./plan.ts";
import { RING } from "./shapes.ts";
import { dice } from "./soil/fields.ts";

type P2 = readonly [u: number, v: number];
/** Außenmaß, Zahl der Joche, Fuß über dem Meer der Kulisse, Neigung der Mauer nach innen (m je m Höhe) */
export const ARENA = { radius: 78, bays: 48, foot: -1, lean: 0.07 } as const;
const SIDE = Math.tan(Math.PI / ARENA.bays) * ARENA.radius, TURN = Math.atan2(-STONE.at[0], -STONE.at[2]);
/** Geschoss: Unter- und Oberkante, halbe Öffnung, Kämpfer, Spitze des Bogens (1 rund, größer spitz), Tiefe */
type Storey = { low: number; high: number; half: number; spring: number; point: number; deep: number };
export const STOREYS: readonly Storey[] = [
  { low: 0, high: 9.6, half: 3.3, spring: 4.6, point: 1.3, deep: 2.4 },
  { low: 9.6, high: 17, half: 3.2, spring: 12.4, point: 1.15, deep: 2 },
  { low: 17, high: 23, half: 3.2, spring: 18.7, point: 1, deep: 1.6 },
];
/** Was noch steht: Winkel (0 zum Platz, größer nach rechts) und Geschosse. Rechts steht die Sonne, dort ist der Ring am niedrigsten. */
const PROFILE: readonly P2[] = [[-2, 3], [-1, 3], [-0.93, 2.45], [-0.8, 3], [-0.42, 3], [-0.34, 2.6], [-0.2, 2], [0.08, 2], [0.15, 1.5], [0.27, 2], [0.5, 2], [0.57, 1.35], [0.7, 1.1], [0.84, 2], [1.02, 2], [1.1, 1.6], [2, 1.7]];
/** Pfeiler zwischen den Jochen: halbe Breite, wie weit er unten vorspringt */
const PIER = { half: 0.85, jut: 2.4 } as const;
/** Tor in Jochen ab der Mitte, halbe Öffnung, Höhe, Schaft des Turms, freie Joche ringsum */
const GATE = { at: -4.72, half: 4.6, tall: 15.6, tower: 23.5, clear: 1.6 } as const;
/** Anteil der Bögen, die später zugemauert wurden */
const SHUT = 0.16;
/** Dunst am Fuß und oben, ganz frei ab dieser Höhe (m), dazu der Schein aus dem Inneren auf den Laibungen */
const MIST = { low: 0.4, high: 0.01, free: 11 } as const, HEAT = 0.16;

/** Wie viele Geschosse an diesem Winkel noch stehen, als Zahl mit Bruch. Zwischen den Stellen läuft die Kante gerade. */
export function standing(a: number): number {
  const all = PROFILE, n = Math.max(1, all.findIndex(([at]) => at > a)), [x0, s0] = all[n - 1]!, [x1, s1] = all[n]!;
  return s0 + (s1 - s0) * clamp((a - x0) / (x1 - x0));
}
/** Joche mit einem Feuer auf der Mauerkrone und einer Wache daneben */
export const POSTS: readonly number[] = [-9, -1, 3, 7];

const base = new Color("#271618"), warm = new Color("#ff9a4a"), coal = new Color("#ff5a1c");
function mason() {
  const spots: number[] = [], colors: number[] = [], looks: number[] = [], fires: { at: Vector3; size: number }[] = [];
  const u1 = new Vector3(), u2 = new Vector3(), n = new Vector3(), sun = new Vector3(-0.127, 0.1, -0.987).normalize(), c = new Color();
  const put = (p: Vector3, tone: number, heat: number) => {
    const v = p.y - ARENA.foot, side = clamp(n.dot(sun) * 0.5 + 0.5), up = clamp(n.y);
    const lit = 0.55 + 2.1 * side ** 2 + 0.4 * up - 0.25 * clamp(-n.y);
    c.copy(base).multiplyScalar(lit * tone);
    // Schein aus dem Inneren auf Laibungen, Schein der Feuer auf der Mauer
    c.r += coal.r * heat; c.g += coal.g * heat; c.b += coal.b * heat;
    for (const f of fires) { const d = f.at.distanceTo(p), k = 0.34 * f.size * Math.exp(-d / 2.6); if (k > 0.004) { c.r += warm.r * k; c.g += warm.g * k; c.b += warm.b * k; } }
    spots.push(p.x, p.y, p.z); colors.push(c.r, c.g, c.b); looks.push(RING, MIST.low + (MIST.high - MIST.low) * smooth(2, MIST.free, v), 0, 0);
  };
  /** Viereck, dessen Vorderseite in Richtung `out` zeigt */
  const quad = (a: Vector3, b: Vector3, d: Vector3, e: Vector3, out: Vector3, tone = 1, heat: number | readonly number[] = 0) => {
    n.crossVectors(u1.subVectors(b, a), u2.subVectors(d, a));
    if (n.lengthSq() < 1e-9) n.crossVectors(u1.subVectors(d, a), u2.subVectors(e, a));
    const flip = n.dot(out) < 0, all = [a, b, d, e], h = (i: number) => (typeof heat === "number" ? heat : heat[i]!);
    n.normalize(); if (flip) n.negate();
    for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) put(all[i]!, tone, h(i));
  };
  const flame = (at: Vector3, size: number) => fires.push({ at, size });
  /** Leuchtendes Vieleck, zum Platz gewandt */
  const glow = (at: Vector3, wide: number, tall: number, strength: number) => {
    const c2 = new Color("#ffb055").multiplyScalar(strength), hot = new Color("#ffe0a0").multiplyScalar(strength * 1.3);
    const rim: P2[] = [[-0.5, 0], [0.5, 0], [0.42, 0.45], [0.12, 1], [-0.12, 0.75], [-0.42, 0.4]];
    rim.forEach((p, i) => { const q = rim[(i + 1) % rim.length]!; for (const [u, v, k] of [[0, 0.3, hot], [p[0], p[1], c2], [q[0], q[1], c2]] as const) { spots.push(at.x + u * wide, at.y + v * tall, at.z); colors.push(k.r, k.g, k.b); looks.push(RING, 0, 0, 0); } });
  };
  return { quad, flame, glow, fires, done() { const g = new BufferGeometry(); for (const [name, list, size] of [["position", spots, 3], ["color", colors, 3], ["look", looks, 4]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(list), size)); g.computeVertexNormals(); return g; } };
}
type Mason = ReturnType<typeof mason>;

/** Rahmen am Ring: `u` nach rechts entlang der Mauer, `v` über dem Fuß, `w` nach außen. Die Mauer neigt sich nach innen. */
type Frame = { at(u: number, v: number, w: number): Vector3; way(u: number, v: number, w: number): Vector3 };
function frame(a: number, radius: number = ARENA.radius, lean: number = ARENA.lean): Frame {
  const t = TURN + a, sin = Math.sin(t), cos = Math.cos(t);
  return {
    at: (u, v, w) => { const r = radius + w - lean * v; return new Vector3(STONE.at[0] + sin * r + cos * u, ARENA.foot + v, STONE.at[2] + cos * r - sin * u); },
    way: (u, v, w) => new Vector3(sin * w + cos * u, v, cos * w - sin * u),
  };
}
/** Bogenlinie vom linken zum rechten Kämpfer. `point` über 1 zieht die Mitte zur Spitze. */
function arch(half: number, spring: number, point: number, steps = 10): P2[] {
  return Array.from({ length: steps + 1 }, (_, i) => { const t = Math.PI * (1 - i / steps), x = Math.cos(t), y = Math.sin(t); return [half * x, spring + half * (y + (point - 1) * (1 - Math.abs(x)) * 1.15)] as const; });
}
/** Mauerstück mit Bogen. `top`: Oberkante über die Breite, `from`, `to`: erhaltener Teil der Breite */
function bay(m: Mason, f: Frame, s: Storey, side: number, top: (u: number) => number, tone: number): void {
  const { half, spring, low, deep } = s, line = arch(half, spring, s.point), out = f.way(0, 0, 1);
  const wall = (u0: number, v0: number, u1: number, v1: number, w0: number, w1: number) => m.quad(f.at(u0, v0, 0), f.at(u1, v1, 0), f.at(u1, w1, 0), f.at(u0, w0, 0), out, tone);
  for (const [a, b] of [[-side, -half], [half, side]] as const) { const cut = Math.min(spring, top(a), top(b)); for (let k = 0; k < 3; k++) wall(a, low + ((cut - low) * k) / 3, b, low + ((cut - low) * k) / 3, low + ((cut - low) * (k + 1)) / 3, low + ((cut - low) * (k + 1)) / 3); if (top(a) > cut || top(b) > cut) wall(a, cut, b, cut, Math.max(cut, top(a)), Math.max(cut, top(b))); }
  const h = Math.min(spring, top(-half)), h2 = Math.min(spring, top(half));
  // Laibungen: unten glimmt der Schein aus dem Inneren
  for (const [u, high, d] of [[-half, h, 1], [half, h2, -1]] as const) m.quad(f.at(u, low, 0), f.at(u, high, 0), f.at(u, high, -deep), f.at(u, low, -deep), f.way(d, 0, 0), tone * 1.1, [0, 0, HEAT, HEAT * 1.4]);
  for (let i = 1; i < line.length; i++) {
    const [u0, v0] = line[i - 1]!, [u1, v1] = line[i]!, t0 = top(u0), t1 = top(u1);
    if (t0 <= v0 + 0.25 || t1 <= v1 + 0.25) continue;
    m.quad(f.at(u0, v0, 0), f.at(u1, v1, 0), f.at(u1, t1, 0), f.at(u0, t0, 0), out, tone);
    m.quad(f.at(u0, v0, 0), f.at(u1, v1, 0), f.at(u1, v1, -deep), f.at(u0, v0, -deep), f.way(-(u0 + u1) / 2, s.spring - (v0 + v1) / 2 - 0.01, 0), tone * 0.8, [0, 0, HEAT * 0.6, HEAT * 0.6]);
  }
}
/** Quader am Rahmen: Vorderseite, beide Flanken, Unterseite oder schräge Haube. `slope`: um so viel springt er oben zurück */
function slab(m: Mason, f: Frame, [u0, u1]: P2, [v0, v1]: P2, [w0, w1]: P2, tone = 1, slope = 0, cap = 0): void {
  const x = w1 - slope, a = f.at(u0, v0, w1), b = f.at(u1, v0, w1), c = f.at(u1, v1, x), d = f.at(u0, v1, x), e = f.at(u0, v0, w0), g = f.at(u1, v0, w0), h = f.at(u1, v1, w0), i = f.at(u0, v1, w0);
  // In Höhen geteilt, denn Licht und Dunst stehen je Ecke
  const parts = Math.max(1, Math.ceil((v1 - v0) / 2.5)), on = (from: Vector3, to: Vector3, k: number) => from.clone().lerp(to, k / parts);
  for (let k = 0; k < parts; k++) {
    const [a0, a1, b0, b1, e0, e1, g0, g1] = [on(a, d, k), on(a, d, k + 1), on(b, c, k), on(b, c, k + 1), on(e, i, k), on(e, i, k + 1), on(g, h, k), on(g, h, k + 1)] as const;
    m.quad(a0, b0, b1, a1, f.way(0, 0, 1), tone); m.quad(a0, a1, e1, e0, f.way(-1, 0, 0), tone); m.quad(b0, b1, g1, g0, f.way(1, 0, 0), tone);
  }
  m.quad(a, b, g, e, f.way(0, -1, 0), tone * 0.6);
  if (cap) { const mid = (u0 + u1) / 2, tip = f.at(mid, v1 + cap, (x + w0) / 2); m.quad(d, c, tip, tip, f.way(0, 0.5, 1), tone * 1.1); m.quad(d, i, tip, tip, f.way(-1, 0.5, 0), tone * 1.1); m.quad(c, h, tip, tip, f.way(1, 0.5, 0), tone * 1.1); }
}
/** Wache: eine winzige Gestalt mit Spieß neben ihrem Feuer */
function guard(m: Mason, f: Frame, u: number, v: number, w: number): void {
  slab(m, f, [u - 0.42, u + 0.42], [v, v + 1.9], [w - 0.3, w + 0.3], 0.35, 0.1, 0.55);
  slab(m, f, [u + 0.62, u + 0.84], [v, v + 3.3], [w - 0.1, w + 0.1], 0.35);
}

/** Turm der Wache: ein schwerer Schaft, oben offen, darin das größte Feuer */
function tower(m: Mason, f: Frame, u: number, tall: number): void {
  const r = 4.4, top: Storey = { low: tall + 0.8, high: tall + 7.6, half: 2.7, spring: tall + 3.6, point: 1.15, deep: 1.5 }, moved: Frame = { at: (x, v, w) => f.at(x + u, v, w + 2), way: f.way }, back: Frame = { at: (x, v, w) => f.at(u - x, v, -6 - w), way: (x, v, w) => f.way(-x, v, -w) };
  slab(m, f, [u - r - 0.9, u + r + 0.9], [-5, tall * 0.45], [-8, 3.4], 0.9, 0.5); slab(m, f, [u - r - 0.2, u + r + 0.2], [tall * 0.45, tall], [-7, 2.5], 1, 0.4);
  slab(m, f, [u - r - 1.1, u + r + 1.1], [tall - 0.3, tall + 0.8], [-7.6, 3.2], 1.25);
  bay(m, moved, top, r, () => top.high, 1); bay(m, back, top, r, () => top.high, 1);
  for (const x of [-1, 1]) m.quad(f.at(u + x * r, top.low, 2), f.at(u + x * r, top.high, 2), f.at(u + x * r, top.high, -6), f.at(u + x * r, top.low, -6), f.way(x, 0, 0));
  slab(m, f, [u - r - 0.8, u + r + 0.8], [top.high, top.high + 1.1], [-7, 2.9], 1.2);
  slab(m, f, [u - r + 0.4, u + 0.6], [top.high + 1.1, top.high + 2.7], [-6, 2], 0.9, 0.3); // was von der Haube übrig ist
  m.glow(f.at(u, tall + 0.8, 0.4), 2.3, 3.5, 3.6);
  m.glow(f.at(u, tall * 0.68, 2.6), 0.95, 2.4, 0.9);
}
/** Tor: ein hoher Spitzbogen über zwei Geschosse, daneben der Turm */
function gate(m: Mason, a: number): void {
  const f = frame(a, ARENA.radius + 2.5), { half, tall } = GATE, front: Storey = { low: -5, high: tall, half, spring: tall * 0.5, point: 1.4, deep: 5 };
  bay(m, f, front, half + 3.4, (u) => tall + (u > half ? -2.2 : u > 0 ? -0.6 : 0.4), 0.95);
  slab(m, f, [half + 2.4, half + 5], [-5, tall - 1], [-4, 2.2], 0.95, 1.3);
  slab(m, f, [-half - 3, half + 0.6], [tall - 0.6, tall + 0.6], [-1, 0.9], 1.3);
  tower(m, frame(a, ARENA.radius + 1.5, 0.03), -half - 7, GATE.tower);
  m.glow(f.at(half + 1.4, 0.4, 2.6), 1.5, 2.6, 3);
}

/** Das ganze Bauwerk, soweit man es vom Platz aus sieht */
export function arena(): BufferGeometry {
  const m = mason(), roll = dice(77), step = (2 * Math.PI) / ARENA.bays, half = Math.floor(ARENA.bays * 0.29), gateAt = GATE.at * step, clear = GATE.clear * step;
  const crown = (a: number) => STOREYS[Math.floor(standing(a) + 0.03) - 1]!.high + 0.45;
  for (const i of POSTS) m.flame(frame(i * step).at(0, crown(i * step) + 1.2, -0.5), 1);
  for (let i = -half; i <= half; i++) {
    const a = i * step, f = frame(a), up = standing(a), next = standing(a + step), prior = standing(a - step);
    STOREYS.forEach((s, k) => {
      const left = clamp(up - k), tone = 0.8 + 0.4 * roll(), rag = [roll(), roll(), roll(), roll()], shut = roll(), tall = s.high - s.low;
      if (Math.abs(a - gateAt) < clear || left <= 0.03) return;
      // Bruchkante: fällt zur niedrigeren Seite ab, mit groben Zähnen
      const high = (at: number) => clamp(at - k) * tall, whole = left > 0.97, l = whole ? tall : Math.min(left * tall + 2, (high(prior) + left * tall) / 2), r = whole ? tall : Math.min(left * tall + 2, (high(next) + left * tall) / 2);
      const top = (u: number) => { if (whole) return s.high; const t = (u / SIDE + 1) / 2; return s.low + clamp(l + (r - l) * t - 1.8 * rag[clamp(Math.floor(t * 4), 0, 3)]!, 0.4, tall); };
      bay(m, f, s, SIDE + 0.02, top, tone);
      if (whole) slab(m, f, [-SIDE, SIDE], [s.high - 0.6, s.high + 0.45], [-0.6, 0.8], 1.25 * tone);
      // Einige Bögen sind später zugemauert, mit einer Luke darin.
      if (whole && k < 2 && shut < SHUT) { const v = s.spring + s.half * 0.55; m.quad(f.at(-s.half, s.low, -0.9), f.at(s.half, s.low, -0.9), f.at(s.half, v, -0.9), f.at(-s.half, v, -0.9), f.way(0, 0, 1), 1.25 * tone); }
    });
    // Sockel: gleicht den Hang aus, unten breiter
    if (Math.abs(a - gateAt) >= clear) slab(m, f, [-SIDE - 0.2, SIDE + 0.2], [-6, 0.35], [-1, 3], 0.95, 1.6);
    // Strebepfeiler zwischen den Jochen. Wo die Mauer fehlt, stehen sie manchmal allein.
    const stand = Math.min(up, next), k = Math.min(STOREYS.length - 1, Math.floor(stand)), broke = roll(), tone = 0.85 + 0.35 * roll(), crest = Math.max(up, next);
    if (Math.abs(a + step / 2 - gateAt) < clear) continue;
    const s = STOREYS[k]!, reach = stand >= STOREYS.length - 0.03 ? s.high - 0.6 : s.low + (s.high - s.low) * clamp(broke < 0.4 && crest - stand > 0.3 ? crest - k - 0.2 : stand - k);
    slab(m, frame(a + step / 2), [-PIER.half, PIER.half], [0, reach], [-0.4, PIER.jut], tone, PIER.jut * 0.6);
  }
  gate(m, gateAt);
  for (const i of POSTS) { const a = i * step, f = frame(a), v = crown(a); m.glow(f.at(0, v, 0.2), 1.6, 2.6, 3.4); guard(m, f, i > 0 ? -2.4 : 1.9, v, 0); }
  return m.done();
}
