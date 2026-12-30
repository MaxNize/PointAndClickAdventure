// Wer auf den Porträts sitzt: fünfmal dasselbe Gesicht wie an der Tafel (`anwesen-familie/head.ts`), jedes Mal in der Tracht einer anderen
// Zeit. Gebaut als flaches Relief, damit das Licht des Raums darüber läuft: warm vom Leuchter, blau aus den Ritzen der Vorhänge.
import type { BufferGeometry } from "three";
import { bare, CHIN, hair, SIZE } from "../anwesen-familie/head.ts";
import type { SculptPart } from "../kit/sculpt.ts";
import type { Shape } from "../kit/shapes.ts";
import { handParts } from "../kit/statue.ts";
import type { Kit } from "../kit/types.ts";

/** Lichtes Maß der Leinwand, Höhe der Ohren über ihrer Mitte, Tiefe des Reliefs gegenüber dem Leben */
export const CANVAS = { w: 0.344, h: 1.08 } as const;
const SMALL = 0.82, EARS = 0.3, FLAT = 0.34, CUT = 0.03;
export type Dress = "muehlstein" | "spitze" | "halstuch" | "schal" | "schulterkragen";
export type Sitter = { skin: BufferGeometry; hair: BufferGeometry; coat: BufferGeometry; linen: BufferGeometry; silver: BufferGeometry[] };

const S = EARS - CHIN * SIZE - 0.04, HALF = (CANVAS.w / 2 - 0.004) / SMALL, BOTTOM = (-CANVAS.h / 2 + 0.004) / SMALL, WRIST = -0.33;
const pair = (f: (s: number) => SculptPart[]) => [-1, 1].flatMap(f), wave = (n: number, depth: number, cy: number): Shape => (x, y) => depth * Math.sin(Math.atan2(x, y - cy) * n);

/** Rumpf bis zum unteren Rand, die Unterarme vor dem Leib */
function trunk({ sdf, sculpt }: Kit): Shape {
  return sculpt.join([
    { shape: sculpt.column([{ y: BOTTOM - 0.05, x: 0.2, front: 0.13, back: 0.1 }, { y: -0.32, x: 0.13, front: 0.11, back: 0.1 }, { y: -0.02, x: 0.146, front: 0.115, back: 0.1 }, { y: S - 0.03, x: 0.15, front: 0.095, back: 0.09 }, { y: S + 0.03, x: 0.06, front: 0.06, back: 0.06 }], 0.01) },
    ...pair((s) => [{ shape: sdf.limb([[s * 0.148, S - 0.05, -0.01], [s * 0.178, -0.12, 0], [s * 0.172, WRIST - 0.03, 0.03], [s * 0.085, WRIST, 0.105]], [0.05, 0.05, 0.043, 0.034], 0.02), k: 0.012 }]),
  ]);
}
/** Kragen und Tuch jeder Zeit: Formen aus hellem Leinen */
function linenOf({ sdf, sculpt }: Kit, dress: Dress): Shape {
  const folds = (shape: Shape, n: number, depth: number, cy = S + 0.04) => sdf.bump(shape, wave(n, depth, cy)), drop = (y: number, w: number, h: number) => sdf.egg([0, y, 0.098], [w, h, 0.028]);
  if (dress === "muehlstein") return folds(sdf.egg([0, S + 0.034, 0.03], [0.15, 0.052, 0.11], [14, 0, 0]), 40, 0.009, S + 0.12);
  if (dress === "spitze") return folds(sculpt.join([{ shape: sdf.egg([-0.066, S - 0.02, 0.07], [0.084, 0.052, 0.04], [0, 0, 24]) }, { shape: sdf.egg([0.066, S - 0.02, 0.07], [0.084, 0.052, 0.04], [0, 0, -24]), k: 0.004 }]), 30, 0.005, S + 0.1);
  if (dress === "halstuch") return folds(sculpt.join([{ shape: sdf.egg([0, S + 0.034, 0.05], [0.058, 0.03, 0.04]) }, { shape: drop(S - 0.03, 0.036, 0.055), k: 0.004 }, { shape: drop(S - 0.095, 0.045, 0.055), k: 0.002 }]), 30, 0.005, S + 0.1);
  if (dress === "schal") return folds(sculpt.join([{ shape: sdf.limb([[-0.088, S + 0.035, 0.03], [0.03, S - 0.14, 0.105]], [0.03, 0.034], 0.01) }, { shape: sdf.limb([[0.088, S + 0.035, 0.03], [-0.03, S - 0.14, 0.105]], [0.03, 0.034], 0.01), k: 0.003 }]), 40, 0.004, S + 0.2);
  return sculpt.join(pair((s) => [{ shape: sdf.limb([[s * 0.078, S + 0.075, 0.0], [s * 0.05, S + 0.02, 0.07], [s * 0.012, S - 0.03, 0.1]], [0.012, 0.016, 0.012], 0.01), k: 0.006 }]));
}
/** Silber auf dem Stoff: Knöpfe, Kette oder Spange */
function silverOf(kit: Kit, dress: Dress): BufferGeometry[] {
  const at = (x: number, y: number, r: number) => kit.place(kit.lathe([[0, 0.005], [r * 0.7, 0.004], [r, 0]], { segments: 8, bevel: 0 }), { at: [x, y, 0.118 * FLAT + 0.001], rotate: [90, 0, 0] });
  if (dress === "muehlstein" || dress === "schal") return Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return at(u * 0.1, S - 0.11 - 0.09 * (1 - u * u), 0.0058); }).concat(at(0, S - 0.22, 0.014));
  if (dress === "schulterkragen") return [at(0, S - 0.045, 0.012), ...[0, 1, 2, 3].map((i) => at(0, S - 0.13 - i * 0.05, 0.0068))];
  return [...(dress === "halstuch" ? [at(0, S + 0.006, 0.01)] : []), ...pair5((s, i) => at(s * (0.052 - i * 0.004), S - 0.14 - i * 0.055, 0.0066))];
}
const pair5 = (f: (s: number, i: number) => BufferGeometry) => [0, 1, 2, 3, 4].flatMap((i) => [f(-1, i), f(1, i)]);

/** Etwas kleiner als das Leben, vor den Grund gesetzt */
const onCanvas = (kit: Kit, g: BufferGeometry): BufferGeometry => kit.place(g, { at: [0, 0, 0.007], scale: SMALL });
/** Kopf und Hände, auf jedem Bild dieselben */
export function heads(kit: Kit): Pick<Sitter, "skin" | "hair"> {
  const { sculpt } = kit, put = { at: [0, EARS, 0] as [number, number, number], scale: [SIZE, SIZE, SIZE * FLAT] as [number, number, number] };
  const skin = sculpt.mesh(bare(kit, 0.2), { min: [-0.13, -0.2, -CUT], max: [0.13, 0.17, 0.16], cell: 0.0066, triangles: 1470, weight: (_, y, z) => (z > 0.05 && y > -0.13 && y < 0.05 ? 5 : 0.5) });
  const cap = sculpt.mesh(hair(kit), { min: [-0.12, -0.13, -CUT], max: [0.12, 0.19, 0.12], cell: 0.0066, triangles: 700 });
  // Zwei Hände voreinander, Rücken nach vorn, Finger zur Mitte
  const palm = sculpt.join(handParts(kit, 1, 0.25)), one: Shape = (x, y, z) => palm((z - 0.13) / 0.82, (x - 0.082) / 0.82, (y - WRIST) / 0.82) * 0.82, other: Shape = (x, y, z) => one(-x, y + 0.022, z + 0.02);
  const hands = [one, other].map((shape) => kit.place(sculpt.mesh(shape, { min: [-0.13, WRIST - 0.09, 0.06], max: [0.13, WRIST + 0.08, 0.2], cell: 0.0066, triangles: 240 }), { scale: [1, 1, FLAT] }));
  return { skin: onCanvas(kit, kit.merge(kit.place(skin, put), ...hands)), hair: onCanvas(kit, kit.place(cap, put)) };
}
/** Tracht unter dem Kopf, am Rand der Leinwand beschnitten */
export function dressed(kit: Kit, dress: Dress): Omit<Sitter, "skin" | "hair"> {
  const { sculpt } = kit, put = { scale: [1, 1, FLAT] as [number, number, number] };
  const coat = sculpt.mesh(trunk(kit), { min: [-HALF, BOTTOM, -CUT], max: [HALF, S + 0.05, 0.17], cell: 0.013, triangles: 520 });
  const linen = sculpt.mesh(linenOf(kit, dress), { min: [-0.18, S - 0.19, -CUT], max: [0.18, S + 0.11, 0.17], cell: 0.007, triangles: 530 });
  return { coat: onCanvas(kit, kit.place(coat, put)), linen: onCanvas(kit, kit.place(linen, put)), silver: silverOf(kit, dress).map((g) => onCanvas(kit, g)) };
}
