// Iuvares Halstuch: weicher, dünner Stoff, zweimal locker um den Hals geschlungen. Vorn fallen zwei ungleich lange Enden, auf dem längeren sitzt
// das kleine leuchtende Dreieck.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";
import { panel, TAU } from "./cloth.ts";

type Keys = readonly (readonly [number, number])[];
/** Eine Windung: Höhe und Abstand ihrer Mitte, halbe Dicke und halbe Höhe je Winkel von vorn. `tilt` hebt sie auf der +x-Seite */
type Loop = { high: Keys; far: Keys; thick: Keys; tall: Keys; tilt: number; seed: number };
const LOOPS: readonly Loop[] = [
  { high: [[0, 1.4185], [0.8, 1.428], [1.6, 1.4385], [2.4, 1.4445], [Math.PI, 1.4475]], far: [[0, 0.055], [0.8, 0.053], [1.6, 0.0515], [2.4, 0.0475], [Math.PI, 0.0455]], thick: [[0, 0.0125], [1, 0.0115], [2, 0.0095], [Math.PI, 0.0085]], tall: [[0, 0.0155], [1, 0.0145], [2, 0.0125], [Math.PI, 0.012]], tilt: 0, seed: 2 },
  { high: [[0, 1.3905], [0.8, 1.4035], [1.6, 1.424], [2.4, 1.432], [Math.PI, 1.436]], far: [[0, 0.0675], [0.6, 0.0645], [1, 0.057], [1.6, 0.049], [2.4, 0.042], [Math.PI, 0.0385]], thick: [[0, 0.0125], [1, 0.0115], [2, 0.008], [Math.PI, 0.006]], tall: [[0, 0.0175], [1, 0.016], [2, 0.012], [Math.PI, 0.01]], tilt: 0.0025, seed: 7 },
];
/** Die Falten laufen mit der Windung und wandern dabei langsam um sie herum: Das Tuch ist gerafft, nicht gedreht wie ein Seil */
function loopAt({ high, far, thick, tall, tilt, seed }: Loop): (u: number, v: number) => Vector3 {
  const [h, f, w, t] = [high, far, thick, tall].map((k) => keyed(k)) as [(a: number) => number, (a: number) => number, (a: number) => number, (a: number) => number];
  return (u, v) => {
    const turn = u * TAU, side = Math.min(turn, TAU - turn), a = -v * TAU, s = Math.sin(turn), c = Math.cos(turn), wild = noise3(s * 2 + seed, Math.sin(a) * 0.9, c * 2), drift = 0.9 * Math.sin(turn + seed) + 0.5 * Math.sin(turn * 2 + seed * 2);
    const pleat = 1 + 0.42 * fold(a * 2.5 + drift + 0.9 * wild) + 0.16 * fold(a * 4.5 - drift * 1.6 + 2 * wild + seed) + 0.1 * wild, r = f(side) + Math.cos(a) * w(side) * pleat;
    return v3(r * s, h(side) + tilt * s + Math.sin(a) * t(side) * pleat + 0.0016 * Math.sin(turn * 3 + seed), r * c + 0.004 * smooth(1.2, 0, side));
  };
}
/** Ein Ende: oben gerafft, nach unten breiter, mit Längsfalten, die unten aufgehen. `drop` schrägt den Saum an */
type End = { x: Keys; z: Keys; half: Keys; top: number; low: number; drop: number; seed: number };
const LONG: End = { x: [[1.2, 0.021], [1.28, 0.019], [1.36, 0.0125], [1.42, 0.009]], z: [[1.2, 0.0855], [1.28, 0.0885], [1.33, 0.0905], [1.366, 0.0925], [1.392, 0.0895], [1.412, 0.0765], [1.425, 0.062]], half: [[1.2, 0.0225], [1.3, 0.0195], [1.36, 0.0155], [1.395, 0.0125], [1.425, 0.012]], top: 1.424, low: 1.236, drop: 0.012, seed: 3 };
const SHORT: End = { x: [[1.28, -0.0265], [1.34, -0.0205], [1.4, -0.014]], z: [[1.28, 0.0845], [1.33, 0.083], [1.365, 0.0795], [1.4, 0.068]], half: [[1.28, 0.0175], [1.34, 0.0145], [1.4, 0.011]], top: 1.4, low: 1.302, drop: -0.009, seed: 8 };
function endAt({ x, z, half, top, low, drop, seed }: End): (w: number, t: number, lift?: number) => Vector3 {
  const [fx, fz, fw] = [x, z, half].map((k) => keyed(k)) as [(y: number) => number, (y: number) => number, (y: number) => number];
  return (w, t, lift = 0) => {
    const y = mix(top, low, t) + drop * w * smooth(0.55, 1, t) + 0.002 * Math.sin(w * 4 + seed) * smooth(0.8, 1, t), wild = noise3(w * 1.2 + seed, y * 16, 3), open = smooth(0.1, 1, t);
    // Oben zwei tiefe Längsfalten, dazwischen feinere. Unter dem Dreieck gehen sie in drei runde, steile auf: Nur ihre Flanken fangen vor der dunklen Weste Licht. Die Ränder rollen nach hinten ein
    const wave = Math.sin(t * 4 + seed), steep = smooth(0.36, 0.56, t), pleat = mix(mix(0.0062, 0.0085, open) * fold(w * mix(2.5, 2.1, open) + 0.5 + 0.35 * wave + 0.3 * wild) + 0.0021 * fold(w * 5.4 + t * 2 + wild), fw(y) * 0.42 * (0.24 - fold(w * mix(4.7, 4.2, t) + 0.3 * wave + 0.4 * wild + 0.5)), steep) + 0.0016 * wild * open, curl = -0.0058 * Math.abs(w) ** 3.2 * mix(1, 0.5, open);
    return v3(fx(y) + w * fw(y) * (1 - 0.05 * wild), y, fz(y) + pleat + curl + 0.0018 * Math.sin(t * 9 + seed) * open + lift);
  };
}
export function buildScarf(source: Source, paint: { cloth: RGB; glow: RGB }): FreshPart[] {
  const net = new Net("schal", paint.cloth), pin = new Net("salzkristall", paint.glow), bone = (name: string) => source.bones.findIndex((b) => b.name === name), [chest, neck] = [bone("chest"), bone("neck")];
  for (const loop of LOOPS) net.grid(110, 30, loopAt(loop), { closed: true });
  for (const end of [LONG, SHORT]) { const at = endAt(end); panel(net, [28, end === LONG ? 64 : 40], (u, v) => at(u * 2 - 1, v), { thick: 0.0024, open: "us", anchor: 14 }); }
  // Dreieck mit gebrochenen Kanten, liegt flach auf dem längeren Ende
  const long = endAt(LONG), at = (t: number) => (LONG.top - t) / (LONG.top - LONG.low), c = long(-0.05, at(1.3635), 0.0052), up = long(-0.05, at(1.3735)).sub(long(-0.05, at(1.3535))).normalize(), across = up.clone().cross(v3(0, 0, 1)).normalize(), out = across.clone().cross(up);
  const spot = (k: number, r: number, h: number) => { const a = (k / 3) * TAU; return c.clone().addScaledVector(across, Math.sin(a) * r).addScaledVector(up, Math.cos(a) * r).addScaledVector(out, h); };
  const RINGS = [[0, 0.0034], [0.0072, 0.0034], [0.0108, 0.0014], [0.0108, -0.0024]] as const;
  RINGS.slice(1).forEach(([r, h], i) => { const [q, g] = RINGS[i]!; for (let k = 0; k < 3; k++) {
    const p = [spot(k, q, g), spot(k + 1, q, g), spot(k + 1, r, h), spot(k, r, h)] as const, n = p[2].clone().sub(p[0]).cross(p[3].clone().sub(p[0])).normalize(), face = n.dot(spot(k + 0.5, r, h).sub(c).addScaledVector(out, 0.004)) < 0 ? -1 : 1, id = p.map((s) => pin.point(s, n.clone().multiplyScalar(face), [0, 0]));
    pin.index.push(...(face > 0 ? [id[0]!, id[2]!, id[3]!, id[0]!, id[1]!, id[2]!] : [id[0]!, id[3]!, id[2]!, id[0]!, id[2]!, id[1]!]));
  } });
  const hold = (p: Vector3) => { const up = 0.55 * smooth(1.4, 1.45, p.y); return [[chest, 1 - up], [neck, up]] as const; };
  return [net.part([], hold), pin.part([], () => [[chest, 1]])];
}
