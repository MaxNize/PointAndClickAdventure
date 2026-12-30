// Ein Schalenstück: außen dieselben Bruchflächen wie am Stein, innen glatt ausgezehrt in flachen Mulden mit erkalteten Rissen dazwischen,
// ringsum die helle, kantige Bruchfläche.
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import type { P2 } from "../platz-abend-stein/plan.ts";
import { type Sheet, spread, thread } from "../platz-abend-stein/sheet.ts";
import { smooth } from "../platz-huelle/plan.ts";
import { Heap } from "../platz-mulde/body.ts";
import { along, type Cells, cells, pieces } from "../platz-stein/facets.ts";
import { outline, outside, type Piece, type Place, placed, SEEN } from "./plan.ts";

type Side = { /** Ort im Raum, `x` läuft innen rückwärts, damit die Fläche zur Mitte zeigt */ at(x: number, y: number): V3; over(x: number, y: number): number; patches: { corners: P2[]; own: number }[]; size(x: number, y: number): number };
/** Rechteck um das Stück in Kacheln, jede zerfällt in ihre Zellen */
const tiled = ([x0, y0, x1, y1]: Cells["box"], side: number, all: Cells) => {
  const out: { corners: P2[]; own: number }[] = [];
  for (let y = y0; y < y1; y += side) for (let x = x0; x < x1; x += side) for (const p of pieces([[x, y], [x + side, y], [x + side, y + side], [x, y + side]], all)) out.push({ corners: p.corners, own: p.flake.own });
  return out;
};
const cross = (a: V3, b: V3, c: V3): V3 => { const [x, y, z] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], [u, v, w] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n: V3 = [y * w - z * v, z * u - x * w, x * v - y * u], l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function sides(kit: Kit, piece: Piece, line: readonly P2[], place: Place, name: string): { out: Side; hollow: Side } {
  const roll = kit.rng(name), half = piece.wide / 2 + 0.5, box: Cells["box"] = [-half, -0.2, half, piece.tall + 0.3];
  const big = cells(roll, box, 1.25, 0.55, 0.42, along(0.34, [0.5, 1], 0.4)), chips = cells(roll, box, 0.5, 0.34, 0.07, along(0.42, [0.9, -0.4], 0.5)), scoops = cells(roll, box, 0.95, 0.2, 0.05, along(0.3, [0.3, 1], 0.6));
  const relief = (x: number, y: number) => Math.max(-0.3, 0.8 * big.at(x, y)) + 0.55 * chips.at(x, y), thick = (x: number, y: number) => piece.thick * (1.35 - 0.6 * smooth(0, piece.tall, y)) * (0.85 + 0.3 * kit.noise(x * 0.8, y * 0.8, 7));
  // Die Maschenweite darf nur allmählich wachsen: Springt sie, teilt `refine` an der Grenze ohne Ende.
  const size = (mirror: 1 | -1) => (x: number, y: number) => { const near = Math.min(0.5, 0.17 + 0.55 * Math.max(0, Math.abs(outside(line, mirror * x, y)) - 0.12)); return near + 1.1 * smooth(SEEN + 0.5, SEEN - 2.5, place(mirror * x, y, 0)[1]); };
  const fine = tiled(box, 2, big).flatMap(({ corners, own }) => pieces(corners, chips).map((p) => ({ corners: p.corners, own: 0.55 * own + 0.45 * p.flake.own })));
  return {
    out: { at: (x, y) => place(x, y, thick(x, y) / 2 + relief(x, y)), over: (x, y) => outside(line, x, y), patches: fine, size: size(1) },
    hollow: { at: (x, y) => place(-x, y, -thick(-x, y) / 2 - Math.min(0.12, scoops.at(x, y))), over: (x, y) => outside(line, -x, y), patches: tiled(box, 2, scoops), size: size(-1) },
  };
}
/** Bruchfläche zwischen außen und innen: grob und kantig, heller als die Haut */
function broken(heap: Heap, roll: () => number, line: readonly P2[], out: Side, hollow: Side): void {
  const steps = [[0, -0.05], [0, 0.004], [0.3, 0.07], [0.68, 0.07], [1, 0.004], [1, -0.05]] as const;
  const rows = line.map((p, i): V3[] => {
    const a = line[(i + line.length - 1) % line.length]!, b = line[(i + 1) % line.length]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n: P2 = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    return steps.map(([t, far], k) => { const mid = k === 2 || k === 3, by = mid ? far * (2.2 * roll() - 1) : far, [x, y] = [p[0] + n[0] * by, p[1] + n[1] * by]; return mix(out.at(x, y), hollow.at(-x, y), mid ? t + 0.18 * (roll() - 0.5) : t); });
  });
  rows.forEach((p, i) => {
    const q = rows[(i + 1) % rows.length]!, tone = -0.15 + 0.6 * roll();
    if (Math.max(p[1]![1], q[1]![1]) < SEEN - 2) return;
    for (let k = 0; k < steps.length - 1; k++) for (const t of [[p[k]!, p[k + 1]!, q[k + 1]!], [p[k]!, q[k + 1]!, q[k]!]] as [V3, V3, V3][]) { const n = cross(...t), [a, b, c] = t.map((v) => heap.corner(v, n, { tone: tone + 0.2 * roll(), dirt: 0.04, wear: 0.4 })); heap.triangle(a!, b!, c!); }
  });
}
/** Erkaltete Risse auf den Graten der Höhlung */
function veins(kit: Kit, heap: Heap, { patches, at, over }: Side): void {
  const wide = (x: number, y: number) => (over(x, y) < -0.12 ? 0.035 * smooth(0.42, 0.62, kit.noise(x * 0.7, y * 0.7, 61)) * (0.4 + kit.noise(x * 4, y * 4, 5)) : 0);
  for (const { corners } of patches) corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length]!, many = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2));
    // Jeder Grat gehört zu zwei Mulden, eine genügt. Senkrechte und waagerechte Kanten sind nur Nähte der Kacheln.
    if (a[0] > b[0] || Math.abs(a[1] - b[1]) < 1e-6 || Math.abs(a[0] - b[0]) < 1e-6 || at(...a)[1] < SEEN) return;
    thread(heap, Array.from({ length: many + 1 }, (_, k): P2 => { const [x, y] = [a[0] + ((b[0] - a[0]) * k) / many, a[1] + ((b[1] - a[1]) * k) / many]; return [x + 0.12 * (kit.noise(x * 3, y * 3, 71) - 0.5), y + 0.12 * (kit.noise(x * 3, y * 3, 72) - 0.5)]; }), wide, { at: (x, y) => { const [p, q] = [at(x, y), at(x + 0.01, y)], n = cross(p, q, at(x, y + 0.01)); return [p[0] + n[0] * 0.02, p[1] + n[1] * 0.02, p[2] + n[2] * 0.02]; }, look: () => ({ tone: -1, dirt: 1 }) });
  });
}
export function shard(kit: Kit, piece: Piece, index: number): Heap {
  const roll = kit.rng(`umriss-${index}`), line = outline(piece, roll), place = placed(piece), { out, hollow } = sides(kit, piece, line, place, `schale-${index}`), heap = new Heap();
  const laid = (side: Side, look: (own: number) => Sheet["look"]) => { for (const { corners, own } of side.patches) if (corners.some(([x, y]) => side.over(x, y) < 0.7)) spread(heap, corners, { at: side.at, size: side.size, over: side.over, look: look(own) }); };
  laid(out, (own) => (x, y) => ({ tone: -0.75 + 0.95 * own + 0.2 * smooth(-0.35, 0, out.over(x, y)), dirt: 0.1 + 0.25 * smooth(0.5, 0.75, kit.noise(x, y, 11)), wear: 0.2 * own }));
  laid(hollow, (own) => (x, y) => ({ tone: -0.85 + 0.45 * own + 0.35 * smooth(-0.4, 0, hollow.over(x, y)), dirt: 0.4 - 0.25 * own }));
  veins(kit, heap, hollow);
  broken(heap, roll, line, out, hollow);
  return heap;
}
