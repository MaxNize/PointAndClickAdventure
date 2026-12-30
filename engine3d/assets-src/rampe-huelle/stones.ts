// Billige Steine und Leisten für große Flächen am Ausgang. Ein Quader aus `slab` hat 34 Dreiecke, einer von hier 10: Der Rücken und die
// Flächen in der Fuge fehlen, dahinter steht immer ein dunkler Kern.
import type { BufferGeometry } from "three";
import { finish, orient, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { own } from "./walls.ts";

export type Chip = { /** Wie weit er vorsteht */ out: number; bevel?: number; /** Tiefe des Rückens */ back?: number; /** Abgebrochene Ecke: Nummer im Umriss und Größe */ broken?: readonly [corner: number, size: number]; tone?: number; dirt?: number };
/** Stein mit schrägen Kanten über einem gewölbten Umriss gegen den Uhrzeigersinn, vorn ist +Z. Ohne Rücken. */
export function chip(kit: Kit, outline: readonly V2[], { out, bevel = 0.022, back = -0.04, broken, tone = -0.7, dirt = 0.3 }: Chip): BufferGeometry {
  const n = outline.length, cx = outline.reduce((s, [x]) => s + x, 0) / n, cy = outline.reduce((s, [, y]) => s + y, 0) / n;
  const face = outline.map(([x, y], i): V3 => { const long = Math.hypot(cx - x, cy - y) || 1, hit = broken?.[0] === i ? broken[1] : 0, k = Math.min(0.8, (bevel * 1.41 + hit) / long); return [x + (cx - x) * k, y + (cy - y) * k, out - hit * 0.25]; });
  const points = [...outline.map(([x, y]): V3 => [x, y, back]), ...face].flat(), index: number[] = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; index.push(i, j, n + j, i, n + j, n + i); }
  for (let i = 1; i < n - 1; i++) index.push(n, n + i, n + i + 1);
  return own(kit.paint(finish({ points, index }, { crease: 18 }), { tone, dirt }));
}
export const quad = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];

/** Leiste oder Pfeiler entlang X mit dem Querschnitt [vor, hoch]. Gesimse, Sohlbänke, Abdachungen. */
export function prism(kit: Kit, profile: readonly V2[], from: number, to: number, tone = -0.6, dirt = 0.4): BufferGeometry {
  const n = profile.length, index: number[] = [], points = [from, to].flatMap((x) => profile.flatMap(([out, y]) => [x, y, out]));
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; index.push(i, j, n + j, i, n + j, n + i); }
  for (let i = 1; i < n - 1; i++) index.push(0, i + 1, i, n, n + i, n + i + 1);
  return own(kit.paint(finish(orient({ points, index }), { crease: 18, along: "x" }), { tone, dirt }));
}
/** Dieselbe Leiste aus einzelnen Stücken mit offenen Stößen, jedes sitzt ein wenig anders */
export function lengths(kit: Kit, profile: readonly V2[], from: number, to: number, { seed, long = 1.5, tone = -0.6 }: { seed: string; long?: number; tone?: number }): BufferGeometry[] {
  const roll = kit.rng(seed), out: BufferGeometry[] = [];
  for (let x = from; x < to - 0.05;) { const end = Math.min(to, x + long * (0.7 + 0.6 * roll())), dy = 0.016 * (roll() - 0.5), dz = 0.02 * (roll() - 0.5); out.push(prism(kit, profile.map(([z, y]): V2 => [z <= 0 ? z : z + dz, y + dy]), x, end - 0.014, tone + 0.25 * (roll() - 0.5))); x = end; }
  return out;
}
