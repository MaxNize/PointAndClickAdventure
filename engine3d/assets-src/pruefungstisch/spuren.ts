// Was Generationen von Prüflingen auf der Platte hinterlassen haben: Ringe, Brände, Säure, Kerben, Zeichen. Jede Spur kennt
// ihren Kasten und verändert dort Höhe und Farbe des Holzes. Maße in Metern, Winkel in Grad.
import { noise } from "../kit/paint.ts";
import type { V2 } from "../kit/index.ts";
import type { Spot } from "./netz.ts";

export type Mark = { box: readonly [number, number, number, number]; at: (x: number, z: number, s: Spot) => void };
const clamp = (v: number) => Math.min(1, Math.max(0, v)), RAD = Math.PI / 180;
export const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const around = ([x, z]: V2, r: number): Mark["box"] => [x - r, z - r, x + r, z + r];
/** Übergang mit Gewicht: zieht die Farbe zu einem Ziel, statt sie zu addieren. */
const tint = (s: Spot, k: number, to: Partial<Omit<Spot, "h">>): void => {
  for (const key of ["wear", "dirt", "tone"] as const) if (to[key] !== undefined) s[key] += (to[key] - s[key]) * k;
};

/** Abdruck eines Glases oder Tiegels: `heat` 0 ist ein Wasserrand, 1 ein eingebrannter Ring. `gap` lässt ein Stück offen. */
export function ring(at: V2, r: number, { heat = 0, wide = 0.003, gap = 60, turn = 0, seed = 0 } = {}): Mark {
  return { box: around(at, r + wide * 3), at(x, z, s) {
    const a = Math.atan2(z - at[1], x - at[0]), far = Math.hypot(x - at[0], z - at[1]) - r * (1 + 0.012 * noise(Math.cos(a) * 2, Math.sin(a) * 2, seed));
    const off = Math.abs(((a / RAD - turn + 540) % 360) - 180), patch = 0.45 + 0.75 * noise(Math.cos(a) * 4 + seed, Math.sin(a) * 4, seed + 3);
    const line = 1 - smooth(wide * 0.35, wide, Math.abs(far)), k = clamp(line * patch) * smooth(gap * 0.4, gap * 0.6, off);
    if (heat && far < 0) tint(s, 0.3 * heat * smooth(-r, 0, far), { tone: -0.7, dirt: 0.5 });
    if (k <= 0) return;
    s.h -= k * (0.00015 + 0.0011 * heat);
    tint(s, k * (0.65 + 0.35 * heat), { tone: -0.55 - 0.45 * heat, dirt: 0.55 + 0.4 * heat, wear: 0 });
  } };
}

/** Rand eines Flecks: 0 in der Mitte, 1 am ausgefransten Rand. */
const ragged = (x: number, z: number, r: number, seed: number, fray: number): number => {
  const a = Math.atan2(z, x), c = Math.cos(a), s = Math.sin(a);
  return Math.hypot(x, z) / (r * (1 - fray + fray * 1.5 * noise(c * 1.6 + 5, s * 1.6 + 5, seed) + fray * 0.5 * noise(c * 5, s * 5, seed + 1)));
};
type BlobOptions = { seed?: number; fray?: number; /** Streckung in x */ long?: number };

/** Säure: ausgeblichen und rau, dunkler Saum, wo sie eingezogen ist. */
export function acid(at: V2, r: number, { seed = 0, fray = 0.45, long = 1 }: BlobOptions = {}): Mark {
  return { box: around(at, r * 1.6 * long), at(x, z, s) {
    const t = ragged((x - at[0]) / long, z - at[1], r, seed, fray);
    if (t > 1.25) return;
    // Mehrmals getrocknet: jeder Rand ein Stück weiter innen, die Faser steht heraus
    const inside = 1 - smooth(0.55, 0.98, t), grit = noise(x * 60, z * 420, seed) - 0.5, line = (at: number, w: number) => Math.exp(-(((t - at) / w) ** 2));
    const seam = line(1, 0.05) + 0.45 * line(0.8, 0.03) + 0.3 * line(0.57, 0.03), bleach = (1 - smooth(0.9, 0.99, t)) * (0.45 + 0.35 * inside + 0.7 * grit);
    s.h -= inside * (0.0005 + 0.0009 * grit) + seam * 0.0005;
    tint(s, clamp(bleach), { wear: 0.52, tone: 0.42, dirt: 0.1 });
    tint(s, clamp(seam * 0.9), { tone: -0.9, dirt: 0.9, wear: 0 });
    tint(s, 0.35 * line(1.12, 0.1), { tone: -0.5, dirt: 0.5 });
  } };
}

/** Unregelmäßige Scholle: Abstand zum nächsten Riss (0 am Riss) und ein Zufallswert je Scholle. */
function clod(x: number, z: number, seed: number): V2 {
  let near = 9, next = 9, own = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const cx = Math.floor(x) + i, cz = Math.floor(z) + j, jitter = (k: number) => noise(cx * 3.7 + k, cz * 5.3, seed + k), d = Math.hypot(cx + jitter(11) * 1.4 - 0.2 - x, cz + jitter(29) * 1.4 - 0.2 - z);
    if (d < near) { next = near; near = d; own = jitter(47); } else next = Math.min(next, d);
  }
  return [next - near, own];
}

/** Brandfleck: verkohlt und in Schollen gerissen, außen nur gebräunt. */
export function burn(at: V2, r: number, { seed = 0, fray = 0.35, long = 1 }: BlobOptions = {}): Mark {
  return { box: around(at, r * 2.2 * long), at(x, z, s) {
    const t = ragged((x - at[0]) / long, z - at[1], r, seed, fray);
    if (t > 2) return;
    const char = 1 - smooth(0.82, 1.02, t), scorch = 1 - smooth(0.9, 1.75, t);
    tint(s, scorch * 0.85, { tone: -0.95, dirt: 0.7, wear: 0 });
    if (char <= 0) return;
    const [crack, shade] = clod(x * 130, z * 95, seed);
    s.h -= char * (0.0012 + 0.0032 * (1 - smooth(0, 0.3, crack)) + 0.0008 * shade);
    tint(s, char, { tone: -1, dirt: 1, wear: 0 });
    // Asche liegt nur auf den höchsten Schollen
    tint(s, char * 0.7 * smooth(0.45, 0.8, crack) * smooth(0.55, 0.9, shade), { wear: 0.5, tone: -0.2, dirt: 0.4 });
  } };
}

/** Kerbe entlang eines Linienzugs, läuft an den Enden aus. `old` 0 ist frisches helles Holz, 1 voll Schmutz. */
export function cut(line: readonly V2[], { wide = 0.0016, deep = 0.001, old = 0.6, blunt = false } = {}): Mark {
  const xs = line.map(([x]) => x), zs = line.map(([, z]) => z), pad = wide * 2.5, total = line.length - 1;
  return { box: [Math.min(...xs) - pad, Math.min(...zs) - pad, Math.max(...xs) + pad, Math.max(...zs) + pad], at(x, z, s) {
    let far = Infinity, along = 0;
    for (let i = 0; i < total; i++) {
      const [ax, az] = line[i], dx = line[i + 1][0] - ax, dz = line[i + 1][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d < far) { far = d; along = (i + t) / total; }
    }
    if (far > pad) return;
    const run = blunt ? 1 : smooth(0, 0.14, along) * smooth(1, 0.8, along), w = wide * (0.35 + 0.65 * run), v = clamp(1 - far / w) * run, lip = smooth(w * 2.4, w * 1.1, far) * run;
    s.h -= v * deep - (1 - v) * lip * 0.00012;
    tint(s, lip * 0.45, { wear: 0.6, tone: 0.25 });
    tint(s, smooth(0.1, 0.7, v), { tone: 0.35 - 1.2 * old, dirt: old, wear: 0.75 * (1 - old) });
  } };
}

/** Delle von etwas Schwerem. */
export const dent = (at: V2, r: number, deep: number): Mark => ({ box: around(at, r), at(x, z, s) {
  const k = 1 - smooth(0.3, 1, Math.hypot(x - at[0], z - at[1]) / r);
  s.h -= k * deep; tint(s, k * 0.35, { wear: 0.4, dirt: 0.5 });
} });

/** Mulde, blank gerieben von Unterarmen und Ärmeln. */
export const rest = (at: V2, [rx, rz]: V2, deep: number): Mark => ({ box: [at[0] - rx * 2.4, at[1] - rz * 2.4, at[0] + rx * 2.4, at[1] + rz * 2.4], at(x, z, s) {
  const k = Math.exp(-(((x - at[0]) / rx) ** 2) - ((z - at[1]) / rz) ** 2) - 0.003;
  if (k <= 0) return;
  s.h -= k * deep; tint(s, k * 0.8, { wear: 0.62, tone: 0.5, dirt: 0.1 });
} });

/** Linienzug drehen, vergrößern, an seinen Platz schieben. Vorn auf dem Tisch ist unten. */
export function put(line: readonly V2[], [cx, cz]: V2, size: number, turn = 0): V2[] {
  const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD);
  return line.map(([x, y]) => [cx + (x * c - y * s) * size, cz - (x * s + y * c) * size]);
}
