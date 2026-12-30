// Bettzeug des Krankenflügels als Höhenfeld: Matratze, Laken, Überwurf und auf Wunsch ein Schläfer darunter. Maße ab Bettmitte,
// der Kopf liegt bei −Z, Höhen über dem Boden.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { BED } from "../krankenfluegel-huelle/measures.ts";

const clamp = (t: number) => Math.min(1, Math.max(0, t)), smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const bump = (d: number, r: number) => Math.exp(-((d / r) ** 2));
export const TOP = BED.top, HALF = BED.w / 2;
/** Wie jemand liegt: `side` −1 oder 1 schaut zur Seite mit angezogenen Knien, 0 auf dem Rücken */
export type Sleeper = { side: -1 | 0 | 1; seed: number };

/** Höhe des Körpers unter der Decke */
export function bodyAt({ side, seed }: Sleeper, x: number, z: number): number {
  const curl = side * 0.17 * smooth((z + 0.1) / 0.3) * smooth((0.75 - z) / 0.35), c = x - curl - 0.03 * Math.sin(seed);
  const shoulder = 0.22 * bump(z + 0.42, 0.2) * bump(c, side ? 0.15 : 0.23), hip = (side ? 0.23 : 0.16) * bump(z - 0.02, 0.24) * bump(c, 0.19), waist = 0.13 * bump(z + 0.2, 0.3) * bump(c, 0.17);
  const legs = 0.14 * smooth((z - 0.02) / 0.2) * smooth((0.72 - z) / 0.12) * (side ? bump(c + side * 0.02, 0.15) : 0.9 * bump(c, 0.19) - 0.1 * bump(c, 0.06));
  // Zwei Fußspitzen dicht nebeneinander, das Tuch spannt sich dazwischen: einzeln und schmal wirkten sie wie Zapfen
  const feet = side ? 0.13 * bump(z - 0.67, 0.11) * bump(c, 0.13) : 0.14 * bump(z - 0.66, 0.11) * (bump(c, 0.17) - 0.09 * bump(c, 0.07));
  return Math.max(shoulder, hip, waist, legs, feet);
}

export type Cover = { from: number; to: number; hang: number; lift: number; seed: number; creased?: number; sleeper?: Sleeper; nu?: number; nv?: number };
/** Tuch quer über das Bett, beide Seiten hängen in Falten herab, ohne Rückseite: Unter den Saum sieht keine Kamera. `from` und `to` in z. */
export function cover(kit: Kit, { from, to, hang, lift, seed, creased = 1, sleeper, nu = 58, nv = 52 }: Cover): BufferGeometry {
  const { noise } = kit, r = 0.05, flat = HALF - r + 0.012, bend = (Math.PI / 2) * r, total = flat + bend + hang;
  return cloth(nu, nv, (u, v): V3 => {
    const s = (1 - u * 2) * total, d = Math.abs(s), e = Math.sign(s) || 1, z = from + (to - from) * v;
    const ridge = 1 - Math.abs(2 * noise(s * 4.2 + z * 2.3, z * 3.6 - s * 1.9, seed) - 1), nap = creased * (0.017 * ridge ** 4 + 0.008 * (noise(s * 11, z * 9, seed + 3) - 0.5));
    const y = TOP + lift, body = sleeper ? bodyAt(sleeper, Math.min(d, flat) * e, z) * smooth((flat + 0.02 - d) / 0.12 + 0.35) : 0;
    if (d < flat) return [s, y + nap + body - 0.012 * bump(d, 0.3) * bump(z, 0.6) * (sleeper ? 0 : 1), z];
    if (d < flat + bend) { const a = (d - flat) / r; return [e * (flat + Math.sin(a) * r), y - r + Math.cos(a) * r + (nap + body) * Math.cos(a), z]; }
    const low = (d - flat - bend) / hang, wave = Math.sin(z * 21 + seed + 1.6 * noise(z * 2.5, seed, 3)) * 0.6 + Math.sin(z * 47 + seed * 2) * 0.25;
    return [e * (flat + r + low * 0.012 + low * 0.026 * (wave + 0.7)), y - r - low * hang * (1 + 0.14 * (noise(z * 2.4, seed, 8) - 0.5)), z + 0.008 * low * Math.cos(z * 21)];
  }, 0);
}
/** Leinen ist Kalk auf `stein`, wie im Zimmer. `shade` macht es grauer. */
export const linen = (kit: Kit, g: BufferGeometry, shade = 0): BufferGeometry => kit.paint(g, { tone: 0.55 - shade, dirt: 1 - shade * 0.35 });

export function pillow(kit: Kit, seed: number, dented: boolean): BufferGeometry {
  const w = 0.33, d = 0.21, h = 0.075, n = 18, half = (s: number) => cloth(n, n, (u, v) => {
    const a = u * 2 - 1, b = v * 2 - 1, edge = (1 - Math.abs(a) ** 3.4) * (1 - Math.abs(b) ** 3.4), pinch = 1 - 0.08 * (Math.abs(a) ** 6 * (1 - b * b) + Math.abs(b) ** 6 * (1 - a * a));
    const dent = dented ? 0.035 * bump(a, 0.4) * bump(b - 0.1, 0.45) : 0.006 * bump(a, 0.6), wrinkle = 0.012 * (kit.noise(a * 3.2 + b, b * 3.4, seed) - 0.5) + 0.005 * (kit.noise(a * 9, b * 8, 2) - 0.5);
    return [s * a * w * pinch, s * (h * Math.max(0, edge) ** 0.42 * (s > 0 ? 1 : 0.55) - (s > 0 ? dent - wrinkle * edge : 0)), -b * d * pinch];
  }, 0);
  return linen(kit, kit.place(kit.merge(half(1), half(-1)), { at: [0.01 * Math.sin(seed), TOP + 0.075, -0.68], rotate: [11, 2 * Math.sin(seed * 2), 0] }));
}
