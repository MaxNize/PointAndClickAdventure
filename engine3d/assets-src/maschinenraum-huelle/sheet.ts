// Ein Wandblech: eigene Höhe über dem Kern, leicht geneigt, bauchig zwischen den Nieten, manchmal verbeult. Die UV zählt
// vom Rand her (`WALL_PLATE`), das Material malt damit Fuge, blanke Kante und Rost je Niet.
import type { BufferGeometry } from "three";
import { WALL_PLATE } from "../../src/materials/names.ts";
import type { Kit } from "../kit/types.ts";
import { colorOf, finish, type V3 } from "../kit/solid.ts";

export type Rect = [x0: number, x1: number, y0: number, y1: number];
export type Plate = {
  at: Rect;
  /** Lage: 0 liegt am Kern, jede weitere `LAYER` höher und über den Rändern der tieferen. */ layer?: number;
  /** −1 Ruß, 0 Stahl, 1 alte Mennige. Fehlt sie, würfelt das Blech. */ tone?: number;
  /** Kanten mit Nietreihe: l, r, t, b. Vorgabe alle. */ rows?: string;
  /** Beulen: Ort, Tiefe (nach innen negativ), Radius. */ dents?: [x: number, y: number, depth: number, radius: number][];
  /** Schief aufgesetzt, Grad. Nur für Flicken. */ turn?: number;
  /** Nietabstand, Vorgabe `WALL_PLATE.pitch`. */ pitch?: number;
};
export type Paint = { tone(x: number, y: number): number; /** Rost, 0 bis 1 */ rust(x: number, y: number): number };

export const LAYER = 0.0105, THICK = 0.0095, BASE = 0.007;
const BREAK = 0.003, { inset, id: STRIDE, cover: COVER, under: UNDER } = WALL_PLATE;
export const ground = (layer = 0): number => BASE + layer * LAYER;
const inside = (x: number, y: number, [x0, x1, y0, y1]: Rect, by = 0) => x > x0 - by && x < x1 + by && y > y0 - by && y < y1 + by;

/** Form eines Blechs: Höhe an jedem Ort. Bleche ragen höchstens 5 mm über ihre Lage, Beulen nach außen kommen dazu. */
export function shapeOf({ at: [x0, x1, y0, y1], layer = 0, dents = [] }: Plate, random: () => number): { z(x: number, y: number): number; lean: [number, number]; bulge: number } {
  const w = x1 - x0, h = y1 - y0, sway: [number, number] = [(random() - 0.5) * 0.0036, (random() - 0.5) * 0.0036], bulge = 0.0015 + random() * 0.003, out = random() < 0.25 ? -0.6 : 1;
  const z = (x: number, y: number) => {
    const u = (x - x0) / w, v = (y - y0) / h, belly = Math.max(0, 16 * u * (1 - u) * v * (1 - v)) ** 0.7;
    const hit = dents.reduce((sum, [dx, dy, depth, r]) => sum + depth * Math.exp(-(((x - dx) ** 2 + (y - dy) ** 2) / (r * r)) * 2), 0);
    return ground(layer) + bulge * out * belly + sway[0] * (u - 0.5) + sway[1] * (v - 0.5) + hit;
  };
  // Die Normale kippt stärker als die Form: So fängt jedes Blech das Licht anders, ohne weiter in den Raum zu ragen
  return { z, lean: [(random() - 0.5) * 0.13, (random() - 0.5) * 0.09], bulge: bulge * out };
}

const lines = (from: number, to: number, step: number, extra: number[]): number[] => {
  const n = 2 * Math.max(1, Math.round((to - from) / step / 2)), even = Array.from({ length: n - 1 }, (_, i) => from + ((i + 1) * (to - from)) / n), fixed = extra.filter((v) => v > from + 0.006 && v < to - 0.006), mid = (from + to) / 2;
  // Die Mitte bleibt immer eine Linie: Dort wechselt die UV die Seite
  return [from, from + BREAK, ...even.filter((v) => v === mid || Math.abs(v - mid) < 1e-6 || fixed.every((e) => Math.abs(e - v) > step * 0.3)), ...fixed, to - BREAK, to].sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1]! > 0.0015);
};

/** Auflage auf einem Blech. `slack`: So weit schaut sie schief über ihr Rechteck hinaus. */
export type Above = { at: Rect; slack?: number };
export type SheetOptions = { number: number; step: [number, number]; holes?: Rect[]; above?: Above[]; /** Zusätzliche senkrechte Linien, damit schmale Laufspuren Punkte treffen */ columns?: number[]; paint: Paint; fold?: number };

/** Wie weit ein anderes Bauteil über die Kante bei `edge` greift, als Zusatz zur UV. Innen liegt in Richtung `inward`. */
function covered(above: Above[], axis: 0 | 2, edge: number, inward: 1 | -1, across: number): number {
  const deep = above.reduce((most, { at }) => {
    const [near, far] = inward > 0 ? [at[axis], at[axis + 1]!] : [at[axis + 1]!, at[axis]], other = axis ? 0 : 2;
    return across > at[other] && across < at[other + 1]! && (near! - edge) * inward < 0.004 && (far - edge) * inward > -0.004 ? Math.max(most, (far - edge) * inward) : most;
  }, -1);
  return deep < 0 && deep > -1 ? COVER : deep < 0 || deep > 0.095 ? 0 : COVER * (1 + Math.round(deep / UNDER));
}

export function sheet(kit: Kit, plate: Plate, shape: ReturnType<typeof shapeOf>, { number, step, holes = [], above = [], columns = [], paint, fold = THICK }: SheetOptions): BufferGeometry {
  const [x0, x1, y0, y1] = plate.at, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2, near = (r: Rect) => r[0] < x1 + 0.004 && r[1] > x0 - 0.004 && r[2] < y1 + 0.004 && r[3] > y0 - 0.004, rows = plate.rows ?? "lrtb";
  const dent = (plate.dents ?? []), dx = dent.flatMap(([x, , , r]) => [-1.1, -0.72, -0.4, 0, 0.4, 0.72, 1.1].map((k) => x + k * r)), dy = dent.flatMap(([, y, , r]) => [-1.1, -0.72, -0.4, 0, 0.4, 0.72, 1.1].map((k) => y + k * r));
  const shade = above.filter((a) => near(a.at)), out = ({ slack = 0 }: Above) => 0.014 + slack, xs = lines(x0, x1, step[0], [...holes.flatMap((h) => [h[0], h[1]]), ...shade.flatMap((a) => [a.at[0] - out(a), a.at[1] + out(a)]), ...dx, ...columns]), ys = lines(y0, y1, step[1], [...holes.flatMap((h) => [h[2], h[3]]), ...shade.flatMap((a) => [a.at[2] - out(a), a.at[3] + out(a)]), ...dy]);
  const points: number[] = [], index: number[] = [], uv: number[] = [], n = xs.length;
  for (const y of ys) for (const x of xs) points.push(x, y, x === x0 || x === x1 || y === y0 || y === y1 ? shape.z(x, y) - fold : shape.z(x, y));
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < n - 1; i++) {
    const x = (xs[i]! + xs[i + 1]!) / 2, y = (ys[j]! + ys[j + 1]!) / 2;
    if (holes.some((h) => inside(x, y, h)) || shade.some(({ at: r, slack = 0 }) => { const e = 0.012 + slack; return xs[i]! > r[0] + e && xs[i + 1]! < r[1] - e && ys[j]! > r[2] + e && ys[j + 1]! < r[3] - e; })) continue;
    const k = j * n + i, side = y > ym ? 1 : -1, underX = x > xm ? covered(shade, 0, x1, -1, y) : covered(shade, 0, x0, 1, y), underY = y > ym ? covered(shade, 2, y1, -1, x) : covered(shade, 2, y0, 1, x);
    for (const c of [k, k + 1, k + n + 1, k, k + n + 1, k + n]) {
      const px = points[c * 3]!, py = points[c * 3 + 1]!;
      index.push(c);
      uv.push(side * (underX + Math.min(px - x0, x1 - px)), number * STRIDE + underY + Math.min(py - y0, y1 - py));
    }
  }
  const g = finish({ points, index, uv }), p = g.attributes.position!, normal = g.attributes.normal!, color = colorOf(g).array, salt = number * 7.3;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), nz = normal.getZ(i), rim = Math.min(x - x0, x1 - x, y - y0, y1 - y);
    if (nz > 0.9) {
      const m: V3 = [normal.getX(i) + shape.lean[0] + ((x - xm) / (x1 - x0)) * shape.bulge * 14, normal.getY(i) + shape.lean[1] + ((y - ym) / (y1 - y0)) * shape.bulge * 14, nz], l = Math.hypot(...m);
      normal.setXYZ(i, m[0] / l, m[1] / l, m[2] / l);
    }
    // Rost am Rand nur an Kanten mit Nieten, von Niet zu Niet verschieden stark
    const edge = Math.max(rows.includes("l") ? 1 - (x - x0) / 0.1 : 0, rows.includes("r") ? 1 - (x1 - x) / 0.1 : 0, rows.includes("b") ? 1 - (y - y0) / 0.1 : 0, rows.includes("t") ? 1 - (y1 - y) / 0.1 : 0);
    const rivets = Math.max(0, edge) * (0.09 + 0.24 * Math.max(0, kit.noise(x * 1.3 + salt, y * 1.3, salt) * 1.8 - 0.4));
    color[i * 4 + 1] = Math.round(255 * Math.min(1, rim < 0.02 ? 0.45 + 0.6 * kit.noise(x * 2.3, y * 2.3, salt) : 0.1));
    color[i * 4 + 2] = Math.round(255 * Math.min(1, Math.max(rivets, paint.rust(x, y))));
    color[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, paint.tone(x, y) * 0.5 + 0.502)));
  }
  g.userData.painted = true;
  return g;
}

/** Orte der Niete: von beiden Enden jeder Kante her im festen Abstand, die Lücke in der Mitte nimmt den Rest auf. */
export function rivetPlaces({ at: [x0, x1, y0, y1], rows = "lrtb", pitch = WALL_PLATE.pitch }: Plate): [x: number, y: number][] {
  const along = (from: number, to: number): number[] => {
    const a = from + inset, b = to - inset, half = (b - a) / 2, n = Math.floor(half / pitch + 0.2), gap = 2 * (half - n * pitch), list = Array.from({ length: n + 1 }, (_, k) => [a + k * pitch, b - k * pitch]).flat();
    if (gap > pitch * 1.35) list.push((a + b) / 2);
    return [...new Set(list.sort((p, q) => p - q))].filter((v, i, all) => !i || v - all[i - 1]! > pitch * 0.5);
  };
  const xs = along(x0, x1), ys = along(y0, y1).slice(1, -1), out: [number, number][] = [];
  for (const [key, y] of [["b", y0 + inset], ["t", y1 - inset]] as const) if (rows.includes(key)) out.push(...xs.map((x): [number, number] => [x, y]));
  for (const [key, x] of [["l", x0 + inset], ["r", x1 - inset]] as const) if (rows.includes(key)) out.push(...ys.map((y): [number, number] => [x, y]));
  return out;
}
