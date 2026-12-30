// Verlauf der Risse: dieselben zwei großen wie auf dem Vorplatz (src/hauptspiel/forecourt/incendium.ts), dazu kleinere und feine Äste.
// `Cracks.near` sagt für jede Stelle, wie weit der nächste Riss weg ist. Der Querschnitt steht in `CUT` und `profile`.
import type { Kit } from "../kit/types.ts";
import { cells } from "./facets.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";

export type P = readonly [x: number, y: number];
/** Linie ab der Mitte des Raums (m), halbe Breite unten und oben */
export type Crack = { line: P[]; low: number; high: number; /** läuft auch am Anfang aus */ tip?: true };
const CRACKS: readonly Crack[] = [
  { line: [[-7.5, -5], [-9, 1], [-6, 8], [-13, 18], [-3.5, 30], [-14, 38], [-10, 50]], low: 1.15, high: 0.8 },
  { line: [[13, 5], [19, 12], [22, 18], [14, 28], [25, 36], [19, 47]], low: 0.42, high: 0.75, tip: true },
  { line: [[-31, -4], [-35, 6], [-28, 15], [-38, 25]], low: 0.55, high: 0.3 },
  { line: [[-7.2, 5], [-1, 3.5], [3.5, 5.5], [6, 4]], low: 0.3, high: 0.08 },
  { line: [[-9.5, 13], [-17, 12], [-20, 16]], low: 0.26, high: 0.08 },
  { line: [[-6, 26], [2, 23], [5, 17], [9, 16]], low: 0.32, high: 0.08 },
  { line: [[21, 16], [28, 12], [27, 5]], low: 0.24, high: 0.1 },
];

/** Teilt jede Strecke mehrmals und schiebt die Mitte zur Seite: So bricht Stein. */
function shatter(line: readonly P[], roll: () => number, times: number): P[] {
  let points = [...line];
  for (let n = 0; n < times; n++) points = points.flatMap((b, i) => { const a = points[i - 1]; if (!a) return [b]; const [dx, dy] = [b[0] - a[0], b[1] - a[1]], off = (roll() - 0.5) * 0.72; return [[(a[0] + b[0]) / 2 - dy * off, (a[1] + b[1]) / 2 + dx * off] as const, b]; });
  return points;
}

export type Spot = { /** Abstand zur Mitte in halben Breiten, am Rand 1 */ n: number; /** halbe Breite (m) */ w: number; /** Abstand zum Rand (m) */ d: number; /** Richtung zum Riss */ dx: number; dy: number; /** Maschenweite hier (m). Wächst stetig mit dem Abstand, sonst zerfällt das Netz in endlos dünne Dreiecke. */ mesh: number };
type Node = { x: number; y: number; w: number };
/** Grenzen im Querschnitt, in halben Breiten: Kern der Glut, Fuß der Wand, Rand, gebrochene Kante */
export const CUT = { core: 0.06, foot: 0.5, rim: 1, chip: 1.55 } as const;
/** Wie tief die Stelle unter der Oberfläche liegt (m). Die Wand ist steil, die Glut wölbt sich zur Mitte leicht auf. */
export function profile(n: number, w: number): number {
  const chip = Math.min(0.32, 0.3 * w), deep = 0.35 + 1.5 * w;
  if (n >= CUT.chip) return 0;
  if (n >= CUT.rim) return (chip * (CUT.chip - n)) / (CUT.chip - CUT.rim);
  if (n >= CUT.foot) return chip + ((deep - chip) * (CUT.rim - n)) / (CUT.rim - CUT.foot);
  return deep - 0.25 * w * smooth(CUT.foot, 0, n);
}

const REACH = 7, MESH = 0.75, TILE = 2;
/** Alle Risse als Linien mit Breite. Zieht aus `roll` in fester Reihenfolge, daran hängt auch die Form des Steins. `courses`: eigener Verlauf für ein anderes Stück Fels */
export function cracks(kit: Kit, roll: () => number, courses: readonly Crack[] = CRACKS): { lines: Node[][]; near(x: number, y: number): Spot } {
  const lines = courses.map(({ line, low, high, tip }) => { const points = shatter(line, roll, 4), last = points.length - 1; return points.map(([x, y], i) => ({ x, y, w: (low + (high - low) * (i / last)) * (0.4 + 0.95 * roll()) * Math.min(1, (last - i) / 3 + 0.12, tip ? i / 5 + 0.12 : 1) })); });
  const parts = lines.flatMap((points) => points.slice(1).map((b, i) => [points[i], b] as const));
  /** Der Rand bricht in eckigen Stücken aus, nicht in weichen Wellen. */
  const chips = cells(kit.rng("kanten"), [-58, -9, 58, 62], 0.8, 0.45, 0.25, [0.4, 0, 0.4]), ragged = (x: number, y: number) => 0.9 * (Math.min(0.55, chips.gap(x, y)) - 0.24);
  /** Strecken in Reichweite eines Felds von zwei Metern */
  const tiles = new Map<string, typeof parts>(), around = (i: number, j: number) => {
    const key = `${i} ${j}`, old = tiles.get(key), [x, y, r] = [(i + 0.5) * TILE, (j + 0.5) * TILE, REACH + TILE];
    if (old) return old;
    const found = parts.filter(([a, b]) => x > Math.min(a.x, b.x) - r && x < Math.max(a.x, b.x) + r && y > Math.min(a.y, b.y) - r && y < Math.max(a.y, b.y) + r);
    tiles.set(key, found);
    return found;
  };
  const near = (x: number, y: number): Spot => {
    const best: Spot = { n: 99, w: 0.1, d: REACH, dx: 0, dy: 0, mesh: MESH };
    for (const [a, b] of around(Math.floor(x / TILE), Math.floor(y / TILE))) {
      const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)), px = a.x + dx * t - x, py = a.y + dy * t - y, w = Math.max(0.09, a.w + (b.w - a.w) * t), far = Math.hypot(px, py);
      best.mesh = Math.min(best.mesh, Math.max(0.09, 0.3 * w) + 0.35 * Math.max(0, far - CUT.chip * w));
      if (far / w < best.n) Object.assign(best, { n: far / w, w });
      if (far - w < best.d) Object.assign(best, { d: far - w, dx: px / (far || 1), dy: py / (far || 1) });
    }
    if (best.n < 4) best.n = Math.max(0, best.n + ragged(x, y) * smooth(0.12, 0.5, best.w) * smooth(-0.4, 0.6, best.n));
    return best;
  };
  return { lines, near };
}
