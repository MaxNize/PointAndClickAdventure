// Wasser: drei Strahlen auf einer echten Wurfbahn, Spiegel im Becken und in der Schale. Schaum ist B (dirt).
import { type BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import { finish, type V3 } from "../kit/solid.ts";
import { WATER } from "./basin.ts";

const G = 9.81, RAD = Math.PI / 180;
/** Düse in der Schale: Abstand zur Achse, Höhe, Scheitel darüber und Weite des Aufschlags. */
export const JET = { from: 0.188, y: 0.968, high: 0.2, reach: 0.665 };
/** Winkel um Y, 0 zeigt zur Halle. Zwei Strahlen links und rechts, einer nach hinten. */
export const BOWS = [68, 188, 308];
const up = Math.sqrt(2 * G * JET.high), fall = (y: number) => (up + Math.sqrt(up * up + 2 * G * (JET.y - y))) / G;
const FLIGHT = fall(WATER.pool), SPEED = (JET.reach - JET.from) / FLIGHT;
/** Ort auf der Bahn, `t` = 1 ist der Aufschlag. Ursprung ist die Düse, +Z zeigt nach außen. */
export const onBow = (t: number): V3 => { const s = t * FLIGHT; return [0, up * s - (G * s * s) / 2, SPEED * s]; };
/** Flugrichtung am Aufschlag, für die Spritzer. */
export const landing: V3 = [0, up - G * FLIGHT, SPEED];

/** Ein Strahl: Kern und zwei dünne Strähnen, die sich im Fallen lösen. */
export function bow(kit: Kit, seed: string): BufferGeometry[] {
  const random = kit.rng(seed), end = fall(WATER.pool - 0.03) / FLIGHT;
  const strand = (n: number, radius: number, wide: number, drift: number, lag: number, phase: number, sides = 5) => {
    const path = Array.from({ length: n + 1 }, (_, i): V3 => { const t = ((i / n) * 0.72 + (i / n) ** 2 * 0.28) * end, [, y, z] = onBow(t); return [drift * t * t + Math.sin(t * 9 + phase) * 0.004 * t, y, z - lag * t * t]; });
    // Oben ein runder Strahl, im Fallen breit und dünn, unten franst er aus
    const g = kit.tube(path, radius, { normal: [0, 1, 0], profile: kit.circle(1, sides).map(([p, q]) => [p * radius * wide, q * radius] as [number, number]), taper: (t) => 0.8 + 0.5 * t + 0.16 * Math.sin(t * 23 + phase) * t });
    return kit.paint(g, { dirt: 1, where: ([, y]) => Math.max(0.22 * Math.max(0, -y), 1 - (y - (WATER.pool - JET.y)) * 9) });
  };
  return [strand(19, 0.0115, 1.55, 0, 0, random() * 6, 8), strand(12, 0.0055, 1.2, 0.034 + random() * 0.012, 0.03, random() * 6), strand(12, 0.0046, 1.2, -0.03 - random() * 0.014, 0.052, random() * 6)];
}

/** Wasserspiegel als Ringe, dicht an den Aufschlägen, mit Schaum dort und am Rand. */
export function surface(kit: Kit, radius: number, y: number, rings: readonly number[], hits: readonly { angle: number; r: number; size: number }[], around: number, foam: number): BufferGeometry {
  const points: number[] = [0, y, 0], index: number[] = [], n = around;
  // Die Winkel rücken an die Aufschläge heran
  const angles = Array.from({ length: n }, (_, i) => { const a = (i / n) * 360; return (a + hits.reduce((s, h) => { const d = ((h.angle - a + 540) % 360) - 180; return s + d * 0.55 * Math.exp(-((d / 26) ** 2)); }, 0)) * RAD; });
  for (const r of rings) for (const a of angles) points.push(Math.sin(a) * r * radius, y, Math.cos(a) * r * radius);
  for (let j = 0; j < n; j++) { const k = (j + 1) % n; index.push(0, 1 + j, 1 + k); for (let i = 0; i < rings.length - 1; i++) { const p = 1 + i * n; index.push(p + j, p + n + j, p + n + k, p + j, p + n + k, p + k); } }
  const g = finish({ points, index });
  return kit.paint(g, { dirt: 1, where: ([x, , z]) => { const r = Math.hypot(x, z); return Math.max(foam * (1 - (radius - r) * 16), ...hits.map((h) => { const d = Math.hypot(x - Math.sin(h.angle * RAD) * h.r, z - Math.cos(h.angle * RAD) * h.r); return 1.05 - d / h.size + 0.25 * Math.max(0, Math.sin(d * 60)) * Math.exp(-d * 9); })); } });
}
