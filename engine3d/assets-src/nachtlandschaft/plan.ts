// Maße der Nacht hinter dem Großen Tor. Alles örtlich zum Tor: x = 0 Tormitte, z = 0 Wandfläche, −z geht hinaus.
// Gebaut wie ein Bühnenprospekt: Höhen sind so gewählt, dass das Bild aus der Halle stimmt, nach hinten wird alles kleiner.
// Fernebene der Spielkamera: 60 m. Die Standardkamera steht 13,5 m vor dem Tor, tiefer als 42 m darf hier nichts liegen.
import type { V2, V3 } from "../kit/index.ts";

/** Auge der Standardkamera, örtlich zum Tor, und die Ebene der Toröffnung. */
export const EYE: V3 = [0, 2.2, 13.5];
const GATE = 0.45;
/** Ort in der Tiefe `d`, der aus der Halle an der Stelle (u, v) der Toröffnung erscheint (Meter, v ab Boden). */
export const seen = (u: number, v: number, d: number): V3 => { const k = (EYE[2] + d) / (EYE[2] + GATE); return [u * k, EYE[1] + (v - EYE[1]) * k, -d]; };

export const SKY = 41, LAKE = { y: -2.4, near: 14.2, far: 25.6 };
export const MOON = { at: seen(0.56, 2.16, 39.6), radius: 0.86 };
/** Richtung zum Mond, wie die Landschaft gemalt ist: höher, als er steht, sonst läge alles im Schatten. */
export const MOONLIGHT: V3 = [0.33, 0.68, -0.655];
export const TERRACE = { back: -0.47, front: -3.3, half: 4.7, stairs: 1.3, steps: 5, tread: 0.3, riser: 0.17 };
export const MILL = { x: -2.05, d: 26.6, height: 1.15, hub: 0.98 };

const clamp = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Weicher Zug durch Stützstellen. */
const along = (stops: readonly V2[], v: number): number => {
  const i = stops.findIndex((s) => s[0] > v);
  if (i === 0) return stops[0][1];
  if (i < 0) return stops[stops.length - 1][1];
  const [a, b] = [stops[i - 1], stops[i]];
  return a[1] + (b[1] - a[1]) * smooth(a[0], b[0], v);
};

/** Kammhöhen über dem Winkel (Grad, rechts positiv): erster Hügel, Dorfufer, Berge. */
const FIRST: V2[] = [[-80, -0.6], [-40, -0.1], [-21, 0.05], [-13, -0.3], [-8.5, -0.52], [-4, -0.86], [0, -1.3], [3, -1.55], [6.5, -1.5], [9.5, -1.02], [14, -0.45], [26, -0.05], [45, -0.3], [80, -0.6]];
const SHORE: V2[] = [[-80, 0.6], [-30, 0.35], [-16, -0.35], [-9, -0.8], [-5, -1.25], [-1, -1.72], [1, -1.78], [3, -1.5], [5.5, -1.08], [8, -0.8], [12, -0.95], [20, -0.2], [40, 0.35], [80, 0.6]];
const PEAKS: V2[] = [[-80, 1.6], [-50, 0.9], [-34, 2.1], [-22, 0.7], [-15, 1.5], [-11, 0.2], [-7.4, 0.72], [-5.2, -0.1], [-3.3, 0.28], [-1, -0.62], [1.6, -0.34], [4, -0.86], [6.6, -0.42], [9.5, 0.35], [13, -0.2], [19, 1.2], [27, 0.5], [40, 1.9], [60, 0.8], [80, 1.6]];
const GROUND: V2[] = [[3, -1.05], [4.8, -0.93], [6, -1.15], [8, -1.72], [9.6, -1.95], [14.6, -2.5], [17, -2.75], [23.4, -2.75], [25.4, -2.36], [27, -2.2], [36, -2.1]];

/** Höhe des Geländes. */
export function ground(x: number, z: number): number {
  const r = Math.hypot(x, z), angle = (Math.atan2(x, -z) * 180) / Math.PI, base = along(GROUND, r);
  const hump = (crest: number, at: number, wide: number) => Math.max(0, crest - base) * Math.exp(-(((r - at) / wide) ** 2));
  const rough = (Math.sin(x * 1.7 + z * 0.9) * 0.05 + Math.sin(x * 0.6 - z * 1.3 + 2) * 0.09 + Math.sin(x * 3.1 + z * 2.3 + 1) * 0.025) * smooth(5, 11, r) * (1 - smooth(13.5, 15, r) * (1 - smooth(26, 29, r)));
  const jag = (Math.sin(angle * 2.9) * 0.13 + Math.sin(angle * 5.3 + 1) * 0.08) * smooth(34.5, 37, r);
  return base + hump(along(FIRST, angle), 12.2, 2.5) + Math.max(hump(along(SHORE, angle), 31, r < 31 ? 4 : 2.4), hump(along(PEAKS, angle), 37.6, 1.9)) + rough + jag;
}
export const onGround = (x: number, d: number, lift = 0): V3 => [x, ground(x, -d) + lift, -d];
