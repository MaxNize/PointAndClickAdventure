// Zerbrochenes Geschirr, wieder geklebt: Die Wand eines Gefäßes besteht aus einzelnen Scherben, dazwischen sitzt Leim. Einzelne dürfen
// fehlen oder von einem anderen Geschirr stammen. Fuß bei y = 0, Achse Y, der Henkel zeigt nach +X.
// Einbinden: import { crock } from "../kit/crocks.ts" (kein Teil von `kit`, wie stores.ts).
import type { BufferGeometry } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { middleOf, shatter } from "./mend.ts";
import { finish, type V2, type V3 } from "./solid.ts";
import { type Goods, stack } from "./stores.ts";
import type { Kit } from "./types.ts";

export type Crock = {
  /** Außenprofil [r, y] von unten nach oben, Punkte dicht genug für die Rundung */ line: readonly V2[];
  /** Zahl der Scherben */ count: number;
  seed: string; clay?: MaterialName; tone?: number;
  /** Diese Scherben fehlen, von oben gezählt */ gone?: number;
  /** Scherben aus fremdem Geschirr */ odd?: { material: MaterialName; count: number; tone?: number };
  /** Henkel: Höhe unten und oben am Gefäß, wie weit er absteht. Ohne Angabe keiner. */ handle?: { low: number; high: number; out: number; thick?: number };
  /** Halbe Breite der Naht */ seam?: number;
  /** Teile je Kante einer Scherbe */ fine?: number;
  /** Steht weit weg: Leim aus längeren, kantigeren Stücken, spart daran ein Drittel der Dreiecke */ far?: boolean;
};
const WALL = 0.0042;
type Skin = { wide: number; high: number; on: (p: V2, deep?: number) => V3 };

/** Die Wand als abgerollte Fläche: U rundum, V am Profil hoch, beides in Metern */
function skinOf(line: readonly V2[]): Skin {
  const run = [0];
  for (let i = 1; i < line.length; i++) run.push(run[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  const high = run.at(-1)!, round = Math.max(...line.map(([r]) => r));
  const at = (v: number): V2 => { const i = Math.min(line.length - 1, Math.max(1, run.findIndex((s) => s >= v - 1e-9))), t = Math.min(1, Math.max(0, (v - run[i - 1]!) / (run[i]! - run[i - 1]!))), [a, b] = [line[i - 1]!, line[i]!]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  return { wide: 2 * Math.PI * round, high, on: ([u, v], deep = 0) => { const [r, y] = at(v), a = -u / round; return [Math.cos(a) * (r - deep), y, Math.sin(a) * (r - deep)]; } };
}
/** Eine Scherbe mit Außenseite, Innenseite und Bruchkante. `lift` steht sie vor. */
function shard({ on }: Skin, p: readonly V2[], n: number, lift: number): BufferGeometry {
  const points: number[] = [], index: number[] = [], [mx, my] = middleOf(p);
  for (const deep of [-lift, WALL - lift]) p.forEach((a, i) => {
    const b = p[(i + 1) % p.length]!, start = points.length / 3, at = (row: number, col: number) => start + (row * (row + 1)) / 2 + col;
    for (let row = 0; row <= n; row++) for (let col = 0; col <= row; col++) { const s = (row - col) / n, t = col / n; points.push(...on([mx + (a[0] - mx) * s + (b[0] - mx) * t, my + (a[1] - my) * s + (b[1] - my) * t], deep)); }
    for (let row = 0; row < n; row++) for (let col = 0; col <= row; col++) for (const t of [[at(row, col), at(row + 1, col), at(row + 1, col + 1)], ...(col < row ? [[at(row, col), at(row + 1, col + 1), at(row, col + 1)]] : [])]) index.push(...(deep < WALL / 2 ? t : [t[0]!, t[2]!, t[1]!]));
  });
  const half = points.length / 6, tri = ((n + 1) * (n + 2)) / 2;
  for (let i = 0; i < p.length; i++) for (let col = 0; col < n; col++) { const a = i * tri + (n * (n + 1)) / 2 + col; index.push(a, a + half, a + half + 1, a, a + half + 1, a + 1); }
  return finish({ points, index }, { crease: 48 });
}
/** Leim auf einer Naht: folgt der Rundung, mal dick, mal dünn */
function seam(kit: Kit, { on }: Skin, [a, b]: readonly [V2, V2], { r, seed, far }: { r: number; seed: number; far: boolean }): BufferGeometry {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (far ? 0.016 : 0.009))), line = Array.from({ length: n + 1 }, (_, i): V3 => on([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n], r * 0.35));
  return kit.tube(line, r, { radial: far ? 4 : 6, taper: (t) => 0.62 + 0.75 * kit.noise(t * n * (far ? 0.98 : 0.55) + seed * 3.1, seed, 2) });
}
/** Henkel mit einem Kragen aus Leim an beiden Ansätzen */
function ear(kit: Kit, line: readonly V2[], { low, high, out, thick = 0.0052 }: NonNullable<Crock["handle"]>, coarse: boolean): { bow: BufferGeometry; glue: BufferGeometry[] } {
  const near = (y: number) => line.reduce((best, p) => (Math.abs(p[1] - y) < Math.abs(best[1] - y) ? p : best))[0] - WALL * 0.6, r0 = near(low), r1 = near(high), far = Math.max(r0, r1) + out, tall = high - low, around = coarse ? 8 : 11;
  const bow = kit.tube(kit.curve([[r0, low], [r0 + out * 0.45, low + tall * 0.02], [far, low + tall * 0.45], [far - out * 0.08, high + tall * 0.02], [r1 + out * 0.4, high + tall * 0.12], [r1, high]], coarse ? 3 : 4).map(([x, y]): V3 => [x, y, 0]), thick, { radial: coarse ? 6 : 9, taper: (t) => 1.12 - 0.28 * Math.sin(t * Math.PI) });
  const collar = (x: number, y: number, k: number) => kit.tube(Array.from({ length: around }, (_, i): V3 => { const a = (i / around) * Math.PI * 2; return [x, y + Math.cos(a) * thick * 1.25, Math.sin(a) * thick * 1.25]; }), thick * 0.42, { closed: true, radial: coarse ? 4 : 5, taper: (t) => 0.8 + 0.7 * kit.noise(t * 6, k, y * 40) });
  return { bow, glue: [collar(r0 + WALL * 0.9, low, 1), collar(r1 + WALL * 0.9, high, 2)] };
}
type Bits = { skin: Skin; shards: readonly V2[][]; random: () => number };
/** Schmutz ist bei `stein` heller Kalk: So sieht er wie Porzellan aus */
const glaze = (clay?: MaterialName): number => (clay === "stein" ? 0.55 : 0.08);
/** Alle Scherben, die eigenen und die fremden getrennt. Die fehlenden sitzen oben: Dort sieht man hinein. */
function pieces(kit: Kit, { skin, shards, random }: Bits, { clay, tone, gone, odd, fine }: Required<Pick<Crock, "clay" | "tone" | "gone" | "fine">> & Pick<Crock, "odd">): { own: BufferGeometry[]; other: BufferGeometry[] } {
  const order = shards.map((_, i) => i).sort((a, b) => middleOf(shards[b]!)[1] - middleOf(shards[a]!)[1]).slice(gone), foreign = new Set(order.filter((_, i) => i % 3 === 1).slice(0, odd?.count ?? 0)), own: BufferGeometry[] = [], other: BufferGeometry[] = [];
  for (const i of order) {
    const strange = foreign.has(i), g = shard(skin, shards[i]!, fine, (random() - 0.5) * 0.0014), base = strange ? odd?.tone ?? 0 : tone;
    (strange ? other : own).push(kit.paint(kit.paint(g, { tone: base + (random() - 0.5) * 0.3, dirt: glaze(strange ? odd?.material : clay) }), { dirt: 0.5, tone: -0.35, where: ([x, y, z]) => Math.max(0, kit.noise(x * 60, y * 60, z * 60) - 0.6) * 2 }));
  }
  return { own, other };
}
const REST = { clay: "papier" as MaterialName, tone: 0.5, gone: 0, seam: 0.0023, fine: 4, far: false };
export function crock(kit: Kit, options: Crock): Goods {
  const { line, count, seed, clay, tone, odd, handle, seam: r, far, ...rest } = { ...REST, ...options }, random = kit.rng(`scherben-${seed}`), skin = skinOf(line);
  const { shards, cracks } = shatter([[0, 0], [skin.wide, 0], [skin.wide, skin.high], [0, skin.high]], { random, count, hit: [skin.wide * (0.42 + random() * 0.2), skin.high * (0.35 + random() * 0.3)], rays: 2 });
  const { own, other } = pieces(kit, { skin, shards, random }, { ...rest, clay, tone, ...(odd && { odd }) });
  const [r0, y0] = line[0]!, [r1, y1] = line[1]!, foot = kit.paint(kit.lathe([[0, y0], [r0, y0], [r1 - WALL * 0.5, y1], [0, y0 + 0.005]], { segments: 22, bevel: 0 }), { tone: tone - 0.2, dirt: 0.2 });
  const grip = handle && ear(kit, line, handle, far), around: [V2, V2] = [[0, 0], [0, skin.high]];
  const glue = [...cracks, around].map((c, i) => seam(kit, skin, c, { r, seed: i + 1, far })).concat(grip?.glue ?? []).map((g) => kit.paint(g, { tone: -0.75, wear: 0.25, dirt: 0.1 }));
  const goods: Goods = { [clay]: [...own, foot, ...(grip ? [kit.paint(grip.bow, { tone: tone - 0.1, dirt: 0.12 })] : [])] };
  return stack(goods, odd && other.length ? { [odd.material]: other } : {}, { papier: glue });
}
/** Becher und Krüge, `r` größter Radius, `h` Höhe */
export const SHAPES = {
  tasse: (r: number, h: number): V2[] => [[0.62, 0], [0.7, 0.03], [0.86, 0.16], [0.96, 0.36], [1, 0.62], [0.99, 0.86], [1.02, 1]].map(([a, b]): V2 => [a! * r, b! * h]),
  becher: (r: number, h: number): V2[] => [[0.88, 0], [0.92, 0.03], [0.93, 0.3], [0.95, 0.6], [0.98, 0.85], [1, 1]].map(([a, b]): V2 => [a! * r, b! * h]),
  krug: (r: number, h: number): V2[] => [[0.68, 0], [0.76, 0.03], [0.94, 0.18], [1, 0.36], [0.95, 0.54], [0.76, 0.72], [0.66, 0.82], [0.7, 0.92], [0.78, 1]].map(([a, b]): V2 => [a! * r, b! * h]),
  schale: (r: number, h: number): V2[] => [[0.42, 0], [0.48, 0.06], [0.72, 0.26], [0.88, 0.52], [0.97, 0.78], [1, 1]].map(([a, b]): V2 => [a! * r, b! * h]),
} as const;
