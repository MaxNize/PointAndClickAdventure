// Wie viel Licht das Netz der Leimnähte an einer Stelle durchlässt, gerechnet statt gemessen. Für den Test der Fundorte und zum Suchen einer Saat.
import { middleOf } from "../kit/mend.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { arch, WINDOW } from "../professorenzimmer-huelle/measures.ts";
import type { Through } from "../kit/stained.ts";
import { lightThrough } from "./glass.ts";
import { COVER, gapOf, pattern, seamWidth } from "./index.ts";

const inside = ([x, y]: V2, p: readonly V2[]) => p.reduce((odd, [ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; return ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay) ? !odd : odd; }, false);
const away = ([x, y]: V2, [[ax, ay], [bx, by]]: readonly [V2, V2]) => { const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))); return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)); };
/** Liegt der Punkt hinter dem Buchdeckel? */
const covered = ([x, y]: V2, [cx, cy]: V2) => { const a = (COVER.turn * Math.PI) / 180, u = (x - cx) * Math.cos(a) + (y - cy) * Math.sin(a), v = (y - cy) * Math.cos(a) - (x - cx) * Math.sin(a); return Math.abs(u) < COVER.w / 2 + 0.01 && Math.abs(v) < COVER.h / 2 + 0.01; };
/** Lappen von 28 cm um `at` (x, z) auf dem Boden: Anteil der beschienenen Punkte und Licht der Lampe samt Abstand, Winkel und Farbe des Glases */
export function netLight(kit: Kit, at: V2, [lx, ly, lz]: V3, { seed, tints }: { /** Saat des Bruchs */ seed?: string; /** Saat der Farben */ tints?: string } = {}): { share: number; light: Through } {
  const { shards, cracks } = pattern(kit, seed), book = middleOf(shards[gapOf(shards)]), glass = lightThrough(kit, shards, tints), frame = arch(), widths = cracks.map((_, j) => seamWidth(kit, j)), n = 13, y = 0.025, light: [number, number, number] = [0, 0, 0]; let lit = 0;
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    const x = at[0] + (i / (n - 1) - 0.5) * 0.28, z = at[1] + (k / (n - 1) - 0.5) * 0.28, t = (WINDOW.glass - lz) / (z - lz), p: V2 = [lx + (x - lx) * t, ly + (y - ly) * t];
    if (!inside(p, frame) || covered(p, book) || !cracks.every((c, j) => away(p, c) > widths[j])) continue;
    const power = (ly - y) / Math.hypot(x - lx, y - ly, z - lz) ** 3 / (n * n);
    lit++; (glass(...p) ?? [1, 1, 1]).forEach((c, q) => { light[q] += c * power; });
  }
  return { share: lit / (n * n), light };
}
