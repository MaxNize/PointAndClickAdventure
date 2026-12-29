// Was unter der Jacke hervorschaut: das weite Hemd, das nur auf einer Seite im Gürtel steckt, das Halstuch mit Knoten und zwei Zipfeln
// und der kleine Stern.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, smooth, v3, type RGB } from "../kit/figur/shape.ts";

const TAU = Math.PI * 2, bell = (x: number, at: number, w: number) => Math.exp(-(((x - at) / w) ** 2));
const wide = keyed([[0.92, 0.083], [0.958, 0.079], [0.985, 0.0745], [1.03, 0.07], [1.08, 0.066], [1.14, 0.076], [1.185, 0.09], [1.22, 0.08], [1.25, 0.046]]), deep = keyed([[0.92, 0.0675], [0.958, 0.0625], [0.985, 0.0665], [1.03, 0.0585], [1.08, 0.0555], [1.14, 0.057], [1.185, 0.056], [1.22, 0.05], [1.25, 0.041]]);
/** Hier hängt das Hemd über dem Gürtel */
const loose = (turn: number) => smooth(0.16, 0.42, turn) * smooth(1.9, 1.4, turn);
export function buildShirt(paint: RGB): Net {
  const net = new Net("hemd", paint);
  net.cloth(110, 62, (u, v) => {
    const turn = u < 0.5 ? Math.PI + u * TAU : u * TAU - Math.PI, a = Math.atan2(Math.sin(turn), Math.cos(turn)), out = loose(a), y = mix(1.25, mix(0.9665, 0.9245 + 0.006 * Math.sin(a * 5), out), v), s = Math.sin(a), c = Math.cos(a), wild = noise3(s * 4, y * 22, c * 4 + 1);
    // Es bauscht sich über dem Gürtel und zieht vom Halstuch schräg zur losen Seite
    const tuck = (1 - out) * (0.0052 * bell(y, 0.984, 0.012) - 0.009 * smooth(0.975, 0.966, y)) * (1 + 0.5 * fold(a * 11 + wild)), pull = 0.0034 * smooth(1.2, 1.1, y) * fold(a * 5 + (1.2 - y) * 17 + wild * 1.6), slack = 0.0036 * bell(y, 1.005, 0.035) * fold(y * 150 + a * 1.6 + wild * 2);
    const placket = 0.0013 * smooth(0.13, 0.11, Math.abs(a)) - 0.0011 * bell(Math.abs(a), 0.12, 0.012), r = 1 / Math.hypot(s / wide(y), c / deep(y)) + tuck + pull + slack + placket * smooth(1.24, 1.2, y) + out * 0.0055 * smooth(0.99, 0.95, y) * (1 + fold(a * 9)) + 0.0012 * wild;
    return v3(r * s, y, r * c);
  }, { thick: 0.0018, closed: true, open: "u" });
  return net;
}

/** Halstuch: zur Rolle gedreht um den Hals gelegt, vorn geknotet. Die Kanten sind mit dickem Faden umstochen */
export function buildScarf(paint: RGB, thread: RGB): Net[] {
  const net = new Net("tuch", paint), hem = new Net("tuchkante", thread), knot = v3(0.007, 1.229, 0.0625);
  net.tube(90, 14, (t) => { const a = t * TAU, c = Math.cos(a); return v3(0.0455 * Math.sin(a) + 0.007 * bell(Math.abs(Math.atan2(Math.sin(a), c)), 0, 0.5), 1.25 - 0.0155 * c + 0.002 * Math.sin(a * 3), 0.0475 * c + 0.004 + 0.006 * Math.max(0, c) ** 4); }, (t, a) => (0.0112 + 0.0016 * Math.sin(t * TAU * 2 + 1)) * (1 + 0.2 * fold(a * 1.5 + t * 26) + 0.1 * Math.cos(a * 2 - t * 40)), { length: 0.3 });
  net.grid(16, 10, (u, v) => { const a = u * TAU, p = (v - 0.5) * Math.PI, r = 0.0112 * (1 + 0.16 * fold(a * 2 + v * 5)); return knot.clone().add(v3(Math.sin(a) * Math.cos(p) * r * 1.12, -Math.sin(p) * r * 1.05, Math.cos(a) * Math.cos(p) * r * 0.86)); }, { closed: true });
  // Zipfel: aus dem Knoten gerafft, zur Spitze breiter, vom Atem der Jacke etwas zur Seite gelegt
  for (const [aside, long, wideAt, turn] of [[0.026, 0.092, 0.0215, 0.25], [-0.02, 0.056, 0.0165, -0.4]] as const) {
    const at = (u: number, v: number): Vector3 => { const w = (u - 0.5) * 2, spread = mix(0.0045, wideAt, smooth(0, 0.75, v)) * (1 - 0.18 * smooth(0.7, 1, v)), y = -0.004 - long * v * (1 + 0.13 * w * smooth(0.4, 1, v)); return knot.clone().add(v3(aside * v ** 0.8 + w * spread * Math.cos(turn * v), y, 0.0035 + 0.0085 * Math.sin(v * 2.6) - 0.007 * v + w * spread * Math.sin(turn * v) * 0.6 + 0.0042 * smooth(0, 0.2, v) * fold(w * 2.3 + v * 1.4 + aside * 60) + 0.002 * Math.sin(v * 9 + w))); };
    net.cloth(16, 22, at, { thick: 0.0018, open: "us" });
    for (const [a, b] of [[[0.03, 0.12], [0.03, 0.985]], [[0.03, 0.985], [0.97, 0.985]], [[0.97, 0.985], [0.97, 0.12]]] as const) hem.tube(24, 5, (t) => at(mix(a[0], b[0], t), mix(a[1], b[1], t)).add(v3(0, 0, 0.0006)), () => 0.00125, { length: 0.08 });
  }
  return [net, hem];
}
/** Fünfzackiger Stern mit Mittelgrat, leicht schief angesteckt */
export function buildStar(paint: RGB): Net {
  const net = new Net("spassstern", paint), at = v3(-0.0475, 1.178, 0.0685), n = v3(-0.42, 0.06, 0.9).normalize(), x = v3(0, 1, 0).cross(n).normalize(), y = n.clone().cross(x);
  const corner = (k: number) => { const a = (k / 10) * TAU + 0.2, r = k % 2 ? 0.0064 : 0.0148; return at.clone().addScaledVector(x, Math.sin(a) * r).addScaledVector(y, Math.cos(a) * r); }, top = at.clone().addScaledVector(n, 0.0052);
  for (let k = 0; k < 10; k++) { const a = corner(k), b = corner(k + 1), m = b.clone().sub(top).cross(a.clone().sub(top)).normalize(), ids = [top, b, a].map((p) => net.point(p, m, [p.x, p.y])); net.index.push(...ids); }
  return net;
}
