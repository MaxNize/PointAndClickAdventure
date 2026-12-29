// Fabulas Schultercape: dicker Strick, der breit über der Schulter liegt. Zöpfe laufen vom Hals zum Saum, dort fasst eine gehäkelte Kante
// aus Pergamentgarn das Tuch ein. Über bewegten Armen legt es der Baustein kit/figur/wrap.ts.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, smooth, v3, type RGB, type Surface } from "../kit/figur/shape.ts";
import type { Wrap } from "../kit/figur/wrap.ts";

const high = keyed([[0, 1.211], [0.14, 1.205], [0.3, 1.191], [0.44, 1.166], [0.58, 1.14], [0.8, 1.103], [1, 1.069]]), wide = keyed([[0, 0.05], [0.14, 0.088], [0.3, 0.138], [0.44, 0.1725], [0.58, 0.1885], [0.8, 0.1985], [1, 0.206]]);
const fore = keyed([[0, 0.047], [0.14, 0.068], [0.3, 0.092], [0.44, 0.109], [0.58, 0.121], [0.8, 0.129], [1, 0.133]]), aft = keyed([[0, 0.046], [0.14, 0.066], [0.3, 0.08], [0.44, 0.091], [0.58, 0.097], [0.8, 0.103], [1, 0.108]]);
/** Halbe Öffnung vorn, als Winkel je Höhe */
const gap = (v: number) => mix(0.66, 0.6, smooth(0, 1, v));

/** Fläche des Tuchs. `turn` von vorn nach rechts, `v` 0 am Hals, 1 am Saum */
export function capeAt(turn: number, v: number, lift = 0): Vector3 {
  const s = Math.sin(turn), c = Math.cos(turn), power = 2.3, r = (Math.abs(s / wide(v)) ** power + Math.abs(c / (c > 0 ? fore(v) : aft(v))) ** power) ** (-1 / power);
  const hang = smooth(0.4, 1, v), waves = fold(turn * 3.5 + 0.6 * Math.sin(turn * 2 + 0.5) + 0.3 * v), soft = noise3(s * 5, v * 3, c * 5);
  const out = r + hang * mix(0.013, 0.006, s ** 4) * waves + 0.003 * smooth(0.15, 0.5, v) * soft + lift;
  return v3(out * s, high(v) - hang * (0.006 * waves + 0.003 * soft) - 0.004 * c * c * v, out * c);
}
export const capeSurface: Surface = (u, v) => capeAt(mix(gap(v), 2 * Math.PI - gap(v), u), v);
/** Bahnen vorn, über dem Arm und hinten. Am Kragen ruht das Tuch. */
export const CAPE: Wrap = { chain: "umhang", surface: capeSurface, lanes: [52, 104, 152, 208, 256, 308], z: 0, falls: [1.216, 1.1], front: { keep: 0.1, from: 34, to: 66 }, sleeve: "aermel", trunk: ["aermel", "oberteil"] };

/** Ort auf dem Tuch mit Richtungen: `du` quer, `n` nach außen, beide Länge 1 */
function spot(u: number, v: number): { p: Vector3; n: Vector3; du: Vector3; dv: Vector3 } {
  const p = capeSurface(u, v), du = capeSurface(Math.min(1, u + 2e-3), v).sub(capeSurface(Math.max(0, u - 2e-3), v)).normalize(), dv = capeSurface(u, Math.min(1, v + 0.01)).sub(capeSurface(u, Math.max(0, v - 0.01))).normalize();
  return { p, n: dv.clone().cross(du).normalize(), du, dv };
}
const CABLES = 13;
export function buildCape(paint: { wool: RGB; lining: RGB; yarn: RGB }): Record<"cloth" | "lining" | "cables" | "edge", Net> {
  const cloth = new Net("cape", paint.wool), lining = new Net("futter", paint.lining), cables = new Net("zopf", paint.wool), edge = new Net("capesaum", paint.yarn);
  // Zwischen den Zöpfen liegen je zwei rechte Rippen
  const rib = (u: number) => 0.0011 * Math.cos(u * CABLES * Math.PI * 2 * 3);
  cloth.cloth(156, 24, (u, v) => { const { p, n } = spot(u, v); return p.addScaledVector(n, rib(u) * smooth(0.12, 0.35, v)); }, { thick: 0.0042, inside: lining, open: "ous" });
  for (let k = 0; k < CABLES; k++) for (const half of [0, Math.PI]) {
    const u = (k + 0.5) / CABLES, turns = 7, grown = (t: number) => 0.45 + 0.55 * smooth(0, 0.45, t);
    cables.tube(42, 6, (t) => { const v = mix(0.1, 0.965, t), w = t * turns * Math.PI + half, { p, n, du } = spot(u, v); return p.addScaledVector(du, 0.0045 * grown(t) * Math.sin(w)).addScaledVector(n, 0.0016 + 0.0021 * Math.cos(w)); }, (t, a) => 0.0049 * grown(t) * (1 - 0.14 * Math.sin(a) ** 2), { length: 0.16 });
  }
  crochet(edge);
  return { cloth, lining, cables, edge };
}
/** Gehäkelte Kante: eine Kordel am Saum, darunter Bögen, an den offenen Seiten nur die Kordel */
function crochet(net: Net): void {
  const N = 300, line = Array.from({ length: N + 1 }, (_, i) => capeSurface(i / N, 1)), run = [0];
  for (let i = 1; i <= N; i++) run.push(run[i - 1]! + line[i]!.distanceTo(line[i - 1]!));
  const total = run[N]!, uAt = (s: number) => { const i = Math.max(1, run.findIndex((r) => r >= s)); return s >= total ? 1 : (i - 1 + (s - run[i - 1]!) / (run[i]! - run[i - 1]!)) / N; };
  const cord = (steps: number, at: (t: number) => { p: Vector3; n: Vector3 }) => net.tube(steps, 5, (t) => { const { p, n } = at(t); return p.addScaledVector(n, -0.0016); }, (t, a) => 0.0031 * (1 + 0.16 * Math.cos(2 * a + t * steps * 1.9)), { length: 0.9 });
  cord(210, (t) => spot(uAt(t * total), 1));
  for (const u of [0, 1]) cord(34, (t) => spot(u, t));
  const COUNT = Math.round(total / 0.0125), pitch = total / COUNT;
  for (let i = 0; i < COUNT; i++) net.tube(7, 4, (t) => { const s = (i + 0.5 + 0.47 * Math.sin((t - 0.5) * Math.PI)) * pitch, { p, n, dv } = spot(uAt(Math.min(total, Math.max(0, s))), 1); return p.addScaledVector(dv, 0.0015 + 0.0062 * Math.cos((t - 0.5) * Math.PI)).addScaledVector(n, -0.0012); }, () => 0.0013, { up: v3(0.1, 0.2, 1), length: 0.02 });
}
