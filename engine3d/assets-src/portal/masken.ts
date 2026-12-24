// Die beiden Theatermasken im Oval über der Bühne: links lacht sie in Gold, rechts weint sie in Kupfer. Relief ohne
// Rückseite, Augen und Mund sind bis auf den dunklen Grund ausgeschnitten.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Shape } from "../kit/shapes.ts";
import { strip } from "../buehne-huelle/leiste.ts";
import { FACE, MIDDLE } from "./rahmen.ts";

export const OVAL = { y: 4.575, rx: 0.5, ry: 0.36 };
/** So weit steht das Oval vor dem Balken: Es überdeckt Zahnschnitt und Gesims. */
const OUT = 0.082, DEEP = 0.012;

/** Form in der Fläche x, y, bis auf den Grund ausgeschnitten. */
const through = (flat: (x: number, y: number) => number): Shape => (x, y, z) => Math.max(flat(x, y), DEEP - z);

function mask(kit: Kit, laughing: boolean): BufferGeometry {
  const { sdf, sculpt } = kit, both = (at: V3, f: (at: V3, s: number) => Shape) => [-1, 1].map((s) => f([at[0] * s, at[1], at[2]], s));
  const face = sdf.torso([{ y: -0.2, x: 0.036, front: 0.045, back: 0.02 }, { y: -0.15, x: 0.076, front: 0.062, back: 0.02 }, { y: -0.05, x: 0.122, front: 0.074, back: 0.02 }, { y: 0.06, x: 0.146, front: 0.08, back: 0.02 }, { y: 0.14, x: 0.142, front: 0.07, back: 0.02 }, { y: 0.19, x: 0.122, front: 0.05, back: 0.02 }], 0.03);
  const line = (points: readonly V3[], r: number, k = 0.006) => sdf.limb(points, points.map(() => r), k);
  const brow = laughing
    ? both([1, 0, 0], (_, s) => line([[0.022 * s, 0.088, 0.078], [0.062 * s, 0.114, 0.072], [0.108 * s, 0.096, 0.05]], 0.012))
    : both([1, 0, 0], (_, s) => line([[0.018 * s, 0.122, 0.074], [0.06 * s, 0.1, 0.072], [0.112 * s, 0.058, 0.05]], 0.012));
  // Augen: lachend ein Bogen nach oben, weinend hängt der äußere Winkel
  const arc = (x: number, y: number, w: number, up: number, thick: number) => (px: number, py: number) => { const u = (px - x) / w, top = y + up * (1 - u * u), low = top - thick * Math.max(0, 1 - u * u) - 0.001; return Math.max(py - top, low - py, (Math.abs(u) - 1) * w); };
  const eyes = [-1, 1].map((s) => laughing ? arc(0.064 * s, 0.042, 0.041, 0.034, 0.024) : (px: number, py: number) => arc(0.062 * s, 0.05, 0.04, -0.006, 0.024)(px, py + (px * s - 0.062) * 0.45));
  const mouth = laughing
    ? (x: number, y: number) => { const u = x / 0.088, v = 1 - u * u; return Math.max(y - (-0.05 - 0.012 * v), -0.05 - 0.085 * v - y, (Math.abs(u) - 1) * 0.088); }
    : (x: number, y: number) => { const u = x / 0.066, v = 1 - u * u; return Math.max(y - (-0.135 + 0.06 * v), -0.135 + 0.022 * v - y, (Math.abs(u) - 1) * 0.066); };
  const cheeks = both([0.078, laughing ? -0.02 : -0.035, 0.05], (at) => sdf.egg(at, laughing ? [0.034, 0.028, 0.028] : [0.026, 0.036, 0.022]));
  const lips = laughing ? line([[-0.094, -0.044, 0.052], [-0.06, -0.1, 0.066], [0, -0.142, 0.066], [0.06, -0.1, 0.066], [0.094, -0.044, 0.052]], 0.01) : line([[-0.072, -0.142, 0.052], [-0.04, -0.094, 0.068], [0, -0.07, 0.073], [0.04, -0.094, 0.068], [0.072, -0.142, 0.052]], 0.01);
  const shape = sculpt.join([{ shape: face }, ...brow.map((s) => ({ shape: s, k: 0.022 })), ...cheeks.map((s) => ({ shape: s, k: 0.03 })), { shape: lips, k: 0.014 }, { shape: line([[0, 0.075, 0.072], [0, 0.03, 0.09], [0, -0.012, 0.104]], 0.013), k: 0.02 }, ...both([0.014, -0.014, 0.088], (at) => sdf.ball(at, 0.011)).map((s) => ({ shape: s, k: 0.012 })), ...eyes.map((e) => ({ shape: through(e), k: 0.009, cut: true })), { shape: through(mouth), k: 0.009, cut: true }]);
  const g = sculpt.mesh(shape, { min: [-0.17, -0.22, 0.002], max: [0.17, 0.22, 0.13], triangles: 1950, cell: 0.005, weight: (x, y) => (Math.abs(x) < 0.12 && y > -0.16 && y < 0.11 ? 3 : 1) });
  // Grund der Löcher dunkel, Nase, Stirn und Wangen blank
  kit.paint(g, { dirt: 1, where: ([, , z], n) => (z < 0.03 && n[2] > 0.5 ? 1 : 0) });
  kit.paint(g, { dirt: 0.35, where: (_, n) => Math.max(0, 0.8 - n[2]) });
  g.userData.painted = true;
  return g;
}

export function medallion(kit: Kit): { wood: BufferGeometry[]; gold: BufferGeometry[]; copper: BufferGeometry[]; ground: BufferGeometry[] } {
  const oval = (k: number, n = 56): V2[] => Array.from({ length: n }, (_, i): V2 => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * (OVAL.rx + k), Math.sin(a) * (OVAL.ry + k)]; });
  const at = (g: BufferGeometry, p: V3 = [0, 0, 0], rotate: V3 = [0, 0, 0]) => kit.place(g, { at: [MIDDLE + p[0], OVAL.y + p[1], FACE + OUT + p[2]], rotate });
  const body = at(kit.extrude(oval(-0.022, 48), { depth: 0.086 + OUT, bevel: 0.006, segments: 1, rim: 0 }), [0, 0, -0.02 - OUT]);
  // Goldrahmen: außen Wulst, innen Kehle und ein feiner Stab
  const ring = strip(oval(0.012), [[-0.004, -0.006], [0, 0.014], [0.012, 0.026], [0.026, 0.026], [0.036, 0.014], [0.042, 0.006], [0.05, 0.01], [0.056, 0.002]], { closed: true, crease: 45 });
  const knob = kit.lathe([[0.026, 0], [0.028, 0.008], [0.018, 0.02], [0, 0.026]], { segments: 12, bevel: 0 }), knobs = [0, 90, 180].map((a) => { const t = (a * Math.PI) / 180; return at(kit.place(knob, { up: [0, 0, 1] }), [Math.cos(t) * (OVAL.rx - 0.012), Math.sin(t) * (OVAL.ry - 0.012), 0.088]); });
  // Bänder, an denen die Masken hängen: flach, zweimal gewellt
  const ribbon = (s: number) => kit.tube([[s * 0.25, -0.04, 0.02], [s * 0.33, -0.1, 0.04], [s * 0.36, -0.17, 0.022], [s * 0.3, -0.21, 0.035], [s * 0.26, -0.27, 0.02]], 0.01, { bend: 0.05, bendSegments: 5, profile: [[-0.017, -0.0015], [0.017, -0.0015], [0.017, 0.0015], [-0.017, 0.0015]] });
  const gold = (g: BufferGeometry) => kit.paint(kit.paintWear(g, { amount: 0.3, dirt: 0.6 }), { wear: 0.4, where: (p) => Math.max(0, kit.noise(p[0] * 9, p[1] * 9, 4) * 2 - 1) });
  return {
    wood: [body], ground: [at(kit.place(kit.extrude(oval(-0.03, 40), { depth: 0.002, bevel: 0, rim: 0 }), {}), [0, 0, 0.0675])],
    gold: [at(gold(ring), [0, 0, 0.064]), ...knobs.map(gold), at(mask(kit, true), [-0.158, 0.012, 0.074], [0, -6, 10])],
    copper: [at(mask(kit, false), [0.16, 0.004, 0.066], [0, 6, -10]), ...[-1, 1].map((s) => at(kit.paintWear(ribbon(s), { amount: 0.5 }), [0, 0, 0.066]))],
  };
}
