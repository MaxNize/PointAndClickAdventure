// Was an der Hakenleiste über der Bank hängt: Mützen im Herbst, ein tropfender Umhang bei Regen, Schals im Winter. Haken bei z = 0, Schauseite +Z.
import type { BufferGeometry } from "three";
import { type Cloth, cloth } from "../kit/cloth.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const both = ({ outer, inner }: Cloth): BufferGeometry[] => [outer, inner], loose = () => ({}), TAU = Math.PI * 2;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Schirmmütze, am Futter aufgehängt: flacher Teller aus acht Keilen, Bund, Schirm nach unten */
export function cap(kit: Kit, at: V3, turn: number, tone: number, i: number): BufferGeometry[] {
  const put = (g: BufferGeometry) => kit.place(g, { at, rotate: [0, 0, turn] });
  const crown = kit.deform(kit.place(kit.lathe([[0.075, 0.012], [0.112, 0.022], [0.132, 0.042], [0.128, 0.058], [0.1, 0.07], [0.05, 0.078], [0, 0.08]], { segments: 32, bevel: 0 }), { rotate: [90, 0, 0] }), (p) => {
    const a = Math.atan2(p.y, p.x), r = Math.hypot(p.x, p.y), seam = Math.max(0, Math.cos(a * 4 + i)) ** 8;
    p.z -= 0.004 * seam * Math.min(1, r / 0.05); p.y -= 0.045 * Math.max(0, p.z - 0.02) / 0.05 + 0.006 * kit.noise(p.x * 14, p.y * 14, i);
  });
  const button = kit.place(kit.lathe([[0, 0], [0.011, 0], [0.008, 0.007], [0, 0.009]], { segments: 8, bevel: 0 }), { at: [0, -0.03, 0.078], rotate: [90, 0, 0] });
  const band = kit.place(kit.lathe([[0.07, 0], [0.09, 0], [0.093, 0.014], [0.088, 0.026], [0.07, 0.026]], { segments: 28, bevel: 0 }), { rotate: [90, 0, 0] });
  const peak = kit.place(kit.extrude(Array.from({ length: 15 }, (_, k): [number, number] => { const a = Math.PI * (1.12 + (0.76 * k) / 14); return [Math.cos(a) * 0.09, Math.sin(a) * 0.185]; }), { depth: 0.006, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, -0.02, 0.022], rotate: [-16, 0, 0] });
  return [crown, button, band, peak].map((g, k) => own(kit.paint(put(g), { tone: tone - [0, -0.3, 0.55, 0.25][k], dirt: 0.2 })));
}
/** Schal über den Haken gelegt: zwei ungleich lange Enden mit Streifen und Fransen */
export function scarf(kit: Kit, [x, y, z]: V3, [left, right]: readonly [number, number], i: number, stripes: (t: number) => number): BufferGeometry[] {
  const wide = 0.085, out: BufferGeometry[] = [];
  for (const [side, long] of [[-1, left], [1, right]] as const) {
    const tail = cloth({
      u: 10, v: 34, thick: 0.014, skin: loose,
      at: (u, v) => { const fall = v * long, open = Math.min(1, v * 5), w = wide * (0.45 + 0.55 * open), q = u - 0.5; return [x + side * (0.008 + 0.035 * open) + q * w + 0.012 * Math.sin(v * 5 + i) * v, y - fall + 0.012 * (1 - open), z + 0.034 + 0.012 * Math.sin(u * 9 + v * 3 + i) - 0.018 * v + side * 0.006]; },
      tone: (_, v) => stripes(v * long) + 0.12 * Math.sin(v * long * 260),
    });
    out.push(...both(tail).map(own));
    for (let k = 0; k < 9; k++) { const u = (k + 0.5) / 9 - 0.5, fx = x + side * 0.043 + u * wide + 0.012 * Math.sin(5 + i), fy = y - long; out.push(own(kit.paint(kit.tube([[fx, fy + 0.006, z + 0.018], [fx + 0.004 * Math.sin(k * 3 + i), fy - 0.045, z + 0.014]], 0.0035, { radial: 5 }), { tone: stripes(0) }))); }
  }
  // Schlaufe über dem Haken
  out.push(own(kit.paint(kit.place(kit.tube(Array.from({ length: 7 }, (_, k): V3 => { const a = Math.PI * (k / 6); return [Math.cos(a) * 0.03, Math.sin(a) * 0.018 - 0.012, 0]; }), 0.022, { radial: 8 }), { at: [x, y, z + 0.026] }), { tone: stripes(0.02) })));
  return out;
}
/** Umhang mit Kapuze, schwer vom Regen: enge Falten am Haken, unten weit und dunkel */
export function cloak([x, y, z]: V3, long: number): BufferGeometry[] {
  const folds = 6, body = cloth({
    u: 72, v: [0, 0.03, 0.07, 0.12, 0.18, 0.25, 0.33, 0.42, 0.52, 0.62, 0.72, 0.82, 0.91, 0.97, 1], thick: 0.009, skin: loose,
    at: (u, v) => { const spread = 0.05 + 0.2 * Math.min(1, v * 1.5) ** 0.7, a = (u - 0.5) * Math.PI * 0.98, deep = 0.05 + 0.055 * v, wave = Math.sin(u * TAU * folds + 0.8 * Math.sin(v * 4)) * 0.022 * Math.min(1, v * 3 + 0.2); return [x + Math.sin(a) * (spread + wave * 0.6) + 0.02 * v, y - v * long + 0.02 * Math.sin(u * 11) * v, z + Math.cos(a) * (deep + wave) - 0.004]; },
    tone: (u, v) => 0.1 - 1.1 * Math.max(0, v - 0.35) - 0.35 * Math.max(0, -Math.sin(u * TAU * folds)),
  });
  const hood = cloth({
    u: 22, v: 9, thick: 0.01, skin: loose,
    at: (u, v) => { const a = (u - 0.5) * Math.PI, r = 0.06 + 0.055 * Math.sin(v * Math.PI * 0.8); return [x + Math.sin(a) * r * 1.15, y - 0.02 - v * 0.2, z + 0.045 + Math.cos(a) * r * 0.75 + 0.006 * Math.sin(u * 19 + v * 6)]; },
    tone: (_, v) => 0.2 - v * 0.5,
  });
  return [...both(body), ...both(hood)].map(own);
}
/** Pfütze: flach, ausgefranst, `r` ist der mittlere Radius */
export const puddle = (kit: Kit, at: V3, r: number, seed: number): BufferGeometry => kit.place(kit.deform(kit.lathe([[0, 0], [r, 0], [r * 0.97, 0.002], [0, 0.003]], { segments: 40, bevel: 0 }), (p) => { const a = Math.atan2(p.z, p.x), k = 0.72 + 0.6 * kit.noise(Math.cos(a) * 1.7, Math.sin(a) * 1.7, seed); p.x *= k * 1.35; p.z *= k; }), { at });
