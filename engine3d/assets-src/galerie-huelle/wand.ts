// Wandaufbau: Lambris, Stoffbespannung mit Damast als flachem Relief, Leisten mit Goldfaden, kannelierte Pilaster.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2 } from "../kit/solid.ts";
import { strip } from "../buehne-huelle/leiste.ts";
import { clamp, collar, bent, leaf as flat, long, own, polished } from "./bau.ts";
import { ARCH, D, DADO, DOOR, PICTURE, PILASTER, RAIL, X0, X1 } from "./masse.ts";
import { against, field, moulding, type Side } from "./relief.ts";

/** Holzsockel von a bis b: Sockelleiste, Felder, Abdeckleiste mit Goldfaden. */
export function dado(kit: Kit, side: Side, a: number, b: number, seed: string): { wood: BufferGeometry[]; gold: BufferGeometry } {
  const random = kit.rng(`lambris-${seed}`), n = Math.max(1, Math.round((b - a) / 0.76)), w = (b - a) / n, h = DADO.high - DADO.low, mid = (a + b) / 2, length = b - a;
  const panels = Array.from({ length: n }, (_, i) => {
    const g = field(w, h, [[0, 0.028], [0.066, 0.028], [0.07, 0.034], [0.082, 0.034], [0.096, 0.012], [0.122, 0.012], [0.165, 0.026]]);
    kit.paint(g, { tone: (random() - 0.5) * 0.5 });
    kit.paint(g, { wear: 0.65, where: ([x, y, z]) => (z > 0.033 ? 0.55 + 0.45 * kit.noise(x * 5 + i, y * 5, 0) : 0) });
    return against(kit, side, own(g), a + w * (i + 0.5), (DADO.low + DADO.high) / 2);
  });
  const plinth = kit.paint(moulding(length, [[-0.08, 0.05], [DADO.plinth - 0.03, 0.05], [DADO.plinth - 0.012, 0.042], [DADO.plinth, 0.03], [DADO.low, 0.028]]), { dirt: 0.6, where: ([, y]) => clamp(1 - y / 0.12) });
  const cap = kit.paint(moulding(length, [[DADO.high, 0.028], [DADO.high + 0.012, 0.036], [DADO.high + 0.03, 0.04], [DADO.high + 0.055, 0.062], [DADO.top - 0.012, 0.066], [DADO.top, 0.058], [DADO.top, 0]]), { wear: 0.7, where: ([x, y]) => (y > DADO.high + 0.05 ? 0.4 + 0.6 * kit.noise(x * 2.3, 1, 0) : 0) });
  return { wood: [...panels, against(kit, side, own(long(kit, plinth)), mid), against(kit, side, own(long(kit, cap)), mid)], gold: against(kit, side, kit.place(long(kit, moulding(length, [[-0.005, 0.0], [-0.003, 0.005], [0.003, 0.005], [0.005, 0.0]], 9)), { at: [0, DADO.high + 0.021, 0.037] }), mid) };
}

const BASE: V2[] = [[0, 0.03], [0.07, 0.03], [0.078, 0.022], [0.088, 0.028], [0.102, 0.028], [0.112, 0.016], [0.13, 0.008], [0.14, 0]];
const CAPITAL: V2[] = [[-0.29, 0], [-0.285, 0.011], [-0.268, 0.011], [-0.262, 0], [-0.17, 0], [-0.165, 0.007], [-0.15, 0.009], [-0.105, 0.03], [-0.09, 0.032], [-0.085, 0.026], [-0.08, 0.034], [-0.012, 0.034], [0, 0.026]];

/** Dorischer Pilaster von der Abdeckleiste bis zur Bilderleiste, drei Kanneluren, Hals mit Knospe. */
export function pilaster(kit: Kit, side: Side, at: number, tone = -0.55): { stone: BufferGeometry[]; gold: BufferGeometry[] } {
  const { width: w, out } = PILASTER, y0 = DADO.top, y1 = RAIL, put = (g: BufferGeometry, y = 0) => against(kit, side, g, at, y), top = y1 - 0.262;
  // Schaft: Querschnitt mit drei Kehlen, oben und unten laufen sie flach aus
  const across: V2[] = [[-w / 2, 0], [-w / 2, 1], ...[-0.076, 0, 0.076].flatMap((c): V2[] => [[c - 0.027, 1], [c - 0.013, 0], [c + 0.013, 0], [c + 0.027, 1]]), [w / 2, 1], [w / 2, 0]];
  const rows: V2[] = [[y0 + 0.14, 0], [y0 + 0.22, 1], [top - 0.08, 1], [top, 0]], n = across.length;
  const points = rows.flatMap(([y, deep]) => across.flatMap(([x, k], i) => [x, y, i === 0 || i === n - 1 ? 0 : out - (k ? 0 : 0.014 * deep)])), index: number[] = [];
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n - 1; i++) { const a = r * n + i; index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); }
  const shaft = shaftOf(points, index), wear = (g: BufferGeometry) => { polished(kit, g, tone); kit.paint(g, { wear: 0.55, where: ([, y]) => 0.7 * clamp(1 - Math.abs(y - y0 - 0.35) / 0.5) }); return own(g); };
  const bud = [0, 72, 144, 216, 288].map((turn) => kit.place(flat([[0, 0.006], [0, 0.026], [0, 0.044]], [0.004, 0.014, 0], 0.007), { rotate: [0, 0, turn + 90] }));
  return {
    stone: [put(wear(shaft)), put(wear(kit.place(collar(w, out, BASE), { at: [0, y0, 0] }))), put(wear(kit.place(collar(w, out, CAPITAL), { at: [0, y1, 0] })))],
    gold: [put(own(kit.place(kit.merge(...bud), { at: [0, y1 - 0.216, out] })))],
  };
}
const shaftOf = (points: number[], index: number[]) => finish({ points, index }, { crease: 38 });

/** Bespanntes Feld: von a bis b entlang der Wand, `y0` bis `y1`. `cols` Rapporte breit, `skip` lässt Stellen hinter Bildern frei. */
export type Bay = { side: Side; a: number; b: number; y0?: number; y1?: number; cols: number; rows?: number; /** Öffnung der Tür: Der Rahmen setzt dort aus. */ door?: readonly [number, number]; skip?: (at: number, y: number) => boolean; /** nah an der Standardkamera: gebogene Blätter */ near?: boolean; /** Höhe des Musters (m) */ relief?: number };
const LIST: V2[] = [[0, 0], [0.004, 0.02], [0.016, 0.028], [0.03, 0.028], [0.042, 0.012], [0.056, 0.007], [0.06, 0]], BEAD: V2[] = [[0.043, 0.01], [0.046, 0.018], [0.052, 0.018], [0.055, 0.007]];
/** Läuft die Wand entgegen der lokalen x-Achse? Dann steht `at` gespiegelt. */
const mirrored = (side: Side) => side === "links" || side === "vorn";

/** Holzleiste mit Goldfaden rund um ein Feld. */
export function bayFrame(kit: Kit, { side, a, b, y0 = DADO.top + 0.07, y1 = RAIL - 0.06, door }: Bay): { wood: BufferGeometry; gold: BufferGeometry } {
  const mid = (a + b) / 2, half = (b - a) / 2, s = mirrored(side) ? -1 : 1, local = (at: number) => (at - mid) * s;
  const ring: V2[] = [[-half, y0], [half, y0], [half, y1], [-half, y1]], open = door && [local(door[0]), local(door[1])].sort((p, q) => p - q);
  const path: V2[] = open ? [[open[1], y0], [half, y0], [half, y1], [-half, y1], [-half, y0], [open[0], y0]] : ring, closed = !open;
  const wood = kit.paint(kit.uv(strip(path, LIST, { closed, step: 0.9, caps: !closed }), "grain", { along: "y" }), { wear: 0.5, where: (p) => 0.5 * kit.noise(p[0] * 4, p[1] * 4, 2) });
  return { wood: against(kit, side, own(long(kit, wood)), mid), gold: against(kit, side, own(kit.paint(long(kit, strip(path, BEAD, { closed })), { dirt: 0.75 })), mid) };
}

const shape = (near: boolean) => (spine: V2[], half: number[], height: number) => (near ? flat(...bent(spine, half), height) : flat(spine, half, height));
/** Granatapfel: Frucht, zwei umarmende Blätter, Krone. `w` und `h` sind der Rapport, `k` die Höhe des Reliefs. */
function pomegranate(kit: Kit, w: number, h: number, k: number, near: boolean): BufferGeometry {
  const leaf = shape(near), crown = [-38, 0, 38].map((turn) => kit.place(flat([[0, 0], [0, 0.075 * h], [0, (turn ? 0.13 : 0.15) * h]], [0, 0.036 * w, 0], k), { at: [0, 0.16 * h, 0], rotate: [0, 0, turn] }));
  const arms = [-1, 1].map((s) => leaf([[0, -0.31 * h], [s * 0.13 * w, -0.23 * h], [s * 0.235 * w, -0.08 * h], [s * 0.225 * w, 0.06 * h], [s * 0.29 * w, 0.17 * h]], [0, 0.034 * w, 0.056 * w, 0.036 * w, 0], k));
  return kit.merge(leaf([[0, -0.21 * h], [0, -0.15 * h], [0, -0.06 * h], [0, 0.06 * h], [0, 0.17 * h]], [0, 0.08 * w, 0.125 * w, 0.09 * w, 0], k * 1.3), ...crown, ...arms);
}

/** Damast: Spitzovalnetz aus geschwungenen Bändern, darin Granatäpfel. Zwischen den Rapporten versetzt, alles innerhalb des Rahmens. */
export function damask(kit: Kit, { side, a, b, y0 = DADO.top + 0.07, y1 = RAIL - 0.06, cols, rows = 3, skip = () => false, near = false, relief: k = 0.0065 }: Bay): BufferGeometry[] {
  const edge = 0.075, w = (b - a - 2 * edge) / cols, h = (y1 - y0 - 2 * edge) / rows, leaf = shape(near), fruit = pomegranate(kit, w, h, k, near), out: BufferGeometry[] = [];
  const put = (g: BufferGeometry, i: number, j: number) => { const at = a + edge + i * w, y = y0 + edge + j * h; if (!skip(at, y)) out.push(against(kit, side, g, at, y)); };
  // Band von einem Knoten zum nächsten: S-Schwung, in der Mitte ein Blatt
  const band = [-1, 1].map((s) => leaf([[0, 0], [s * 0.05 * w, 0.17 * h], [s * 0.25 * w, 0.25 * h], [s * 0.45 * w, 0.33 * h], [s * 0.5 * w, 0.5 * h]], [0, 0.022 * w, 0.045 * w, 0.022 * w, 0], k));
  for (let i = 0; i < 2 * cols + 1; i++) for (let j = 0; j < 2 * rows + 1; j++) {
    if ((i + j) % 2) { // Mitte einer Masche: Frucht, wenn sie ganz im Feld liegt
      if (i > 0 && i < 2 * cols && j > 0 && j < 2 * rows) put(fruit, i / 2, j / 2);
      continue;
    }
    // Knoten: Bänder nach oben links und rechts
    if (j < 2 * rows) for (const s of [0, 1]) if (s ? i < 2 * cols : i > 0) put(band[mirrored(side) ? 1 - s : s], i / 2, j / 2);
  }
  return out;
}

/** Der Grund ist abgetretener Flor und bleibt matt, nur das Muster schimmert im Streiflicht. Von vorn kehrt sich das um. */
export const ground = (kit: Kit, g: BufferGeometry): BufferGeometry => own(kit.paint(g, { tone: -1, wear: 1 }));
/** Bei ±18° streift der Blick die vordersten Felder, ihre Blätter stehen dort lang gezogen am Bildrand. Deshalb verblasst das Muster zur Vorderwand hin. */
export const pattern = (kit: Kit, g: BufferGeometry): BufferGeometry => {
  kit.paint(g, { tone: -0.35, wear: 0 });
  return own(kit.paint(g, { tone: -0.72, wear: 0.45, where: ([x, , z]) => (x < X0 + 0.1 || x > X1 - 0.1 ? clamp((z - 10.4) / 0.3) : 0) }));
};

/** Felder zwischen den Pilastern. Hinten gehört die Mitte dem Gemälde, links vorn sitzt die Tür mit dem Porträt darüber. */
export const BAYS: readonly Bay[] = [
  { side: "hinten", a: X0 + 0.38, b: PICTURE.frame[0] - 0.05, cols: 2 }, { side: "hinten", a: PICTURE.frame[1] + 0.05, b: X1 - 0.38, cols: 2 },
  ...(["links", "rechts"] as const).flatMap((side): Bay[] => [{ side, a: 0.38, b: 2.01, cols: 3 }, { side, a: 2.39, b: 4.15, cols: 3 }, { side, a: 4.53, b: 6.13, cols: 3 }, { side, a: 10.59, b: 14.63, cols: 5, near: true, relief: 0.003, skip: (z) => z > 13.2 }]),
  { side: "links", a: ARCH.front + 0.09, b: 10.21, cols: 5, near: true, door: [DOOR.from - DOOR.trim, DOOR.to + DOOR.trim], skip: (z, y) => z < DOOR.to + 0.42 && (y < 3.0 || z < 7.95) },
  { side: "rechts", a: ARCH.front + 0.09, b: 10.21, cols: 5, near: true },
];
/** Lambris: überall, wo keine Tür und kein Rahmen steht. */
export const DADOS: readonly (readonly [Side, number, number])[] = [
  ["hinten", X0 + 0.05, PICTURE.frame[0]], ["hinten", PICTURE.frame[1], X1 - 0.05], ["links", 0.05, ARCH.back], ["rechts", 0.05, ARCH.back],
  ["links", ARCH.front, DOOR.from - DOOR.trim], ["links", DOOR.to + DOOR.trim, D - 0.05], ["rechts", ARCH.front, D - 0.05],
];
