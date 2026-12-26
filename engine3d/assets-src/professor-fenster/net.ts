// Wie viel Licht das Netz der Leimnähte an einer Stelle durchlässt, gerechnet statt gemessen. Für den Test der Fundorte und zum Suchen einer Saat.
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { arch, WINDOW } from "../professorenzimmer-huelle/measures.ts";
import { pattern, seamWidth } from "./index.ts";

const inside = ([x, y]: V2, p: readonly V2[]) => p.reduce((odd, [ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; return ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay) ? !odd : odd; }, false);
const away = ([x, y]: V2, [[ax, ay], [bx, by]]: readonly [V2, V2]) => { const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))); return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)); };
/** Anteil der beschienenen Punkte auf einem Quadrat von 30 cm um `at` (x, z), 10 cm über dem Boden */
export function litShare(kit: Kit, at: V2, [lx, ly, lz]: V3, seed?: string): number {
  const { cracks } = pattern(kit, seed), frame = arch(), n = 13; let lit = 0;
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    const x = at[0] + (i / (n - 1) - 0.5) * 0.3, z = at[1] + (k / (n - 1) - 0.5) * 0.3, t = (WINDOW.glass - lz) / (z - lz), p: V2 = [lx + (x - lx) * t, ly + (0.1 - ly) * t];
    if (inside(p, frame) && cracks.every((c, j) => away(p, c) > seamWidth(kit, j))) lit++;
  }
  return lit / (n * n);
}
