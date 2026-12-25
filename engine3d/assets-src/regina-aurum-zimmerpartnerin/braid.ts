// Der geflochtene Kranz: drei Stränge als wirkliches Geflecht, jeder aus fünf Haarbündeln, hinten zu einem kleinen Knoten
// gelegt. Zwei Silbersterne stecken mit einer Nadel darin. Dazu die Sternbrosche, die Seidenschleife und die Plakette.
import type { Vector3 } from "three";
import { button } from "./legs.ts";
import { hairRadius } from "./hair.ts";
import { Net } from "../kit/figur/mesh.ts";
import { rng } from "../kit/figur/random.ts";
import { clamp, fold, keyed, mix, smooth, v3, type RGB } from "../kit/figur/shape.ts";

const START = 0.98, Z = -0.008;
const ringAt = (turn: number): Vector3 => { const a = Math.abs(turn), y = mix(1.549, 1.534, smooth(START, 2.6, a)), r = hairRadius(turn, y) + 0.0072 - 0.004 * smooth(START + 0.12, START, a); return v3(Math.sin(turn) * r, y, Z + Math.cos(turn) * r); };
type Frame = { at: Vector3; out: Vector3; up: Vector3 };
/** Drei Stränge um eine Mittellinie. `size` 0 bis 1: Dicke, läuft an den Enden aus */
function plait(net: Net, length: number, frame: (t: number) => Frame, size: (t: number) => number, pitch: number): void {
  const steps = Math.round(length / 0.0034);
  for (let k = 0; k < 3; k++) {
    const phase = (k / 3) * Math.PI * 2, path = (t: number) => { const { at, out, up } = frame(t), w = ((t * length) / pitch) * Math.PI * 2 + phase, s = size(t); return at.clone().addScaledVector(up, 0.0084 * s * Math.sin(w)).addScaledVector(out, 0.0042 * s * Math.sin(2 * w)); };
    net.tube(steps, 8, path, (t, a) => 0.0068 * size(t) * (1 + 0.1 * Math.cos(5 * a + t * length * 160)), { fibre: true, id: 0.2 + 0.3 * k, length });
  }
}
export function buildBraid(paint: RGB): Net {
  const net = new Net("kranz", paint), next = rng(5);
  for (const s of [-1, 1]) {
    const span = Math.PI - START - 0.03;
    plait(net, 0.205, (t) => { const turn = s * (START + t * span), at = ringAt(turn); return { at, out: v3(at.x, 0, at.z - Z).normalize(), up: v3(0, 1, 0) }; }, (t) => 0.42 + 0.58 * smooth(0, 0.2, t), 0.036);
  }
  // Knoten: das Geflecht zweimal um sich selbst gelegt
  const c = ringAt(Math.PI).add(v3(0, -0.001, -0.004));
  plait(net, 0.15, (t) => { const a = t * Math.PI * 3.7, r = mix(0.022, 0.004, t ** 0.85), out = v3(0, 0, -1); return { at: c.clone().add(v3(Math.cos(a) * r, Math.sin(a) * r, -0.004 - 0.02 * t)), out, up: v3(Math.cos(a), Math.sin(a), 0) }; }, (t) => smooth(1.05, 0.85, t), 0.036);
  // Lose Härchen, die aus dem Geflecht stehen
  for (let i = 0; i < 70; i++) { const turn = (next() < 0.5 ? -1 : 1) * mix(START + 0.1, Math.PI, next()), p = ringAt(turn), out = v3(p.x, 0, p.z - Z).normalize(), go = (next() - 0.5) * 0.09, up = (next() - 0.35) * 0.016, far = 0.003 + next() * 0.005; net.tube(5, 3, (t) => { const q = ringAt(turn + go * t); return q.addScaledVector(out, 0.0045 + far * Math.sin(Math.PI * t * 0.8)).setY(q.y + up * t + 0.003); }, (t) => 0.00035 * (1 - 0.85 * t), { fibre: true, id: next(), length: 0.02 }); }
  return net;
}

/** Vierzackiger Stern mit Grat auf jeder Zacke, `long` Zackenlänge oben und unten, `wide` seitlich */
function star(net: Net, at: Vector3, out: Vector3, turn: number, [long, wide, waist, high]: readonly [number, number, number, number]): void {
  const x0 = v3(0, 1, 0).cross(out).normalize(), y0 = out.clone().cross(x0), x = x0.clone().multiplyScalar(Math.cos(turn)).addScaledVector(y0, Math.sin(turn)), y = y0.clone().multiplyScalar(Math.cos(turn)).addScaledVector(x0, -Math.sin(turn));
  const spot = (i: number) => { const a = (i / 8) * Math.PI * 2, r = i % 2 ? waist : i % 4 ? wide : long; return at.clone().addScaledVector(x, Math.sin(a) * r).addScaledVector(y, Math.cos(a) * r); }, top = at.clone().addScaledVector(out, high), low = at.clone().addScaledVector(out, -high * 0.5);
  for (let i = 0; i < 8; i++) for (const [peak, face] of [[top, 1], [low, -1]] as const) { const a = spot(i), b = spot(i + 1), n = b.clone().sub(peak).cross(a.clone().sub(peak)).normalize().multiplyScalar(-1); if (n.dot(out) * face < 0) n.negate(); const ids = [peak, face > 0 ? b : a, face > 0 ? a : b].map((p) => net.point(p, n, [p.x, p.y], [0.6, 0.5])); net.index.push(...ids); }
}
export type Jewels = { glow: Net; silver: Net };
/** `spots`: Orte und Größen der Sterne der Vorlage. Die am Kopf stecken im Kranz, die übrige ist die Brosche. */
export function buildJewels(paint: { glow: RGB; silver: RGB }, spots: readonly { at: Vector3; size: number }[]): Jewels {
  const glow = new Net("sternsilber", paint.glow), silver = new Net("silber", paint.silver);
  for (const { at: old, size } of spots.filter((o) => o.at.y > 1.4)) {
    const turn = Math.atan2(old.x, old.z - Z), s = Math.sign(turn), k = clamp(size / 0.026, 0.55, 1), p = ringAt(s * Math.max(START + 0.02, Math.abs(turn))), out = v3(p.x, 0.012, p.z - Z).normalize(), at = p.clone().addScaledVector(out, 0.0085), side = v3(0, 1, 0).cross(out).normalize();
    star(silver, at, out, s * 0.22, [0.0152 * k, 0.0122 * k, 0.0043 * k, 0.0026]); star(glow, at.clone().addScaledVector(out, 0.0012), out, s * 0.22, [0.0118 * k, 0.0092 * k, 0.0028 * k, 0.0034]);
    // Die Nadel geht hinter dem Stern schräg durch das Geflecht, ihr Kopf schaut heraus
    const a = at.clone().addScaledVector(side, s * -0.004).addScaledVector(out, -0.001), b = p.clone().addScaledVector(side, s * 0.026).add(v3(0, -0.006, 0)).addScaledVector(out, 0.0035);
    silver.tube(4, 7, (t) => a.clone().lerp(b, t).addScaledVector(out, -0.004 * Math.sin(Math.PI * t)), (t) => 0.0007 * (t > 0.9 ? 0.5 : 1), {}); button(silver, b, out, 0.0014, 0.0014);
  }
  const at = v3(0, 1.2605, 0.0795), out = v3(0, 0.12, 1).normalize();
  star(silver, at, out, 0, [0.0172, 0.0138, 0.005, 0.003]); star(glow, at.clone().addScaledVector(out, 0.0014), out, 0, [0.0134, 0.0104, 0.0033, 0.004]);
  silver.tube(48, 8, (t) => { const a = t * Math.PI * 2; return at.clone().add(v3(Math.sin(a) * 0.0088, Math.cos(a) * 0.0088, -0.0006 - 0.001 * Math.cos(a))); }, () => 0.00085, { up: out });
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * (Math.PI / 2); button(silver, at.clone().add(v3(Math.sin(a) * 0.0088, Math.cos(a) * 0.0088, 0)), out, 0.0015, 0.0016); }
  return { glow, silver };
}

/** Schleife aus Seide: zwei gefaltete Schlaufen, ein Steg, zwei fallende Enden mit Schwalbenschwanz */
export function buildBow(paint: RGB): Net {
  const net = new Net("schleife", paint), c = v3(0, 1.2585, 0.0705);
  for (const s of [-1, 1]) {
    const loop = keyed([[0, 0], [0.22, 0.019], [0.42, 0.0335], [0.5, 0.0355], [0.58, 0.0335], [0.8, 0.018], [1, 0]]), depth = keyed([[0, 0.003], [0.25, 0.0095], [0.5, 0.004], [0.75, -0.0035], [1, 0]]), tall = keyed([[0, 0.0042], [0.25, 0.0125], [0.5, 0.0155], [0.75, 0.0125], [1, 0.0042]]);
    net.cloth(32, 10, (u, v) => { const t = s > 0 ? u : 1 - u, h = (0.5 - v) * 2, pinch = Math.exp(-Math.min(t, 1 - t) / 0.16), x = loop(t); return c.clone().add(v3(s * x, h * tall(t) - 0.0042 * (x / 0.035) ** 2, depth(t) + 0.0022 * pinch * fold(v * 9 + s) + 0.0016 * Math.cos(h * 2.4) * (1 - pinch) + 0.0008 * fold(v * 6 + t * 9))); }, { thick: 0.0011, open: "ou" });
    net.cloth(10, 24, (u, v) => { const h = (u - 0.5) * 2, w = mix(0.0036, 0.0098, smooth(0, 0.75, v)), tail = 0.007 * smooth(0.7, 1, v) * (Math.abs(h) - 0.5); return c.clone().add(v3(s * (0.0035 + 0.0135 * v + 0.0025 * Math.sin(v * 4.5)) + h * w, -0.003 - 0.056 * v - tail, 0.003 + 0.0022 * Math.sin(v * 7 + s) - 0.0045 * v + 0.0024 * Math.cos(h * 2.2 + s * 0.5) * (1 - 0.4 * v))); }, { thick: 0.0011, open: "us" });
  }
  net.cloth(20, 10, (u, v) => { const a = (u - 0.5) * Math.PI * 1.25; return c.clone().add(v3(Math.sin(a) * 0.0068, (0.5 - v) * 0.013, Math.cos(a) * 0.0062 + 0.002 + 0.0008 * fold(v * 9))); }, { thick: 0.0012, open: "ou" });
  return net;
}

/** Plakette: gefasster Schild mit zwei erhabenen Feldern, wie in der Vorlage */
export function buildBadge(silver: Net, gold: Net): void {
  const c = v3(0.032, 1.186, 0.0665), tilt = 0.3;
  const slab = (net: Net, y: number, hw: number, hh: number, z: number, high: number, edge: number) => net.grid(32, 7, (u, v) => { const a = u * Math.PI * 2 + 0.785, sq = (k: number) => clamp(k * 1.5, -1, 1), shrink = v < 0.5 ? 1 : 1 - (v < 0.75 ? edge * 0.5 : v < 0.9 ? edge : 1) , up = v < 0.3 ? 0 : v < 0.75 ? high * smooth(0.25, 0.6, v) : high, x = sq(Math.sin(a)) * hw * shrink; return c.clone().add(v3(x * Math.cos(tilt), y + sq(Math.cos(a)) * hh * shrink, z + up - x * Math.sin(tilt))); }, { closed: true, wear: (_, v) => 0.7 * smooth(0.3, 0.1, Math.abs(v - 0.65)) });
  slab(silver, 0, 0.0072, 0.0112, -0.001, 0.0024, 0.16);
  slab(silver, 0.0046, 0.005, 0.0036, 0.0012, 0.0013, 0.3); slab(gold, -0.0046, 0.005, 0.0036, 0.0012, 0.0016, 0.3);
}
