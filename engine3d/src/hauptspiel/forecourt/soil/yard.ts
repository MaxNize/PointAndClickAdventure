// Der Platz selbst: Weg zur Akademie, Wagenspuren, Trittflächen, Steine. Was hier steht, wiederholt sich nicht. Meter, wie plan.ts.
import type { DataTexture } from "three/webgpu";
import { portions } from "../../../world/steps.ts";
import { clamp, smooth, type V3 } from "../plan.ts";
import { tiled } from "./crumb.ts";
import { addDome, addNoise, BRIGHT, dice, field, raking, relief, texel, type Field } from "./fields.ts";

/** Ausschnitt der Karte: Ecke, Größe, Punkte */
export const YARD = { x: -46, z: -12, width: 64, depth: 24, w: 2048, h: 768 } as const;
/** Mitte des Wegs: erst die Linie, auf der Gutta kommt und geht, dann im Bogen durch die Senke zum Fuß der Brücke */
export const WAY: readonly (readonly [number, number])[] = [[3.6, 4.6], [4.6, 2.4], [6.1, -0.9], [8.3, -7.2], [10.9, -14.6], [14.1, -25], [15.8, -36], [14.6, -48], [10.8, -62], [6.4, -78], [3, -98], [2, -122], [3.4, -146], [5.5, -165]];
/** Wagenspuren als Mittellinien, `deep`: wie frisch. Einer kam von links, hat vor den Stufen gewendet und ist wieder fort. Einer fuhr den Weg zur Akademie hinab, ein alter quert schräg. */
export const TRACKS: readonly { line: readonly (readonly [number, number])[]; deep: number }[] = [
  { deep: 1.05, line: [[-47, 3.5], [-38, 2.7], [-29, 3.3], [-20, 2.5], [-12, 3.1], [-5, 2.5], [1, 2.75], [5.6, 2.2], [8.9, 2.7], [10.3, 4.6], [8.6, 6.6], [4.6, 6.9], [-1, 5.7], [-8, 5.1], [-17, 5.7], [-27, 4.9], [-37, 5.6], [-47, 4.8]] },
  { deep: 0.95, line: [[-47, 0.5], [-37, -0.5], [-27, 0.3], [-17, -0.7], [-9, -0.1], [-2, -0.55], [2.6, 0.25], [5.2, -0.5], [6.6, -2.7], [8.3, -7.2], [10, -12.5]] },
  { deep: 0.6, line: [[-19, 9], [-10, 6.6], [-4, 3.4], [1.5, 1.5], [7, 0.9], [12, 1.7], [18.5, 0.7]] },
];
const GAUGE = 0.66, RUT = 0.075, STEP = 0.24;

/** Halbe Breite des Wegs, oben und unten, und wie weit er ins Gras ausläuft */
const HALF = 1.25, THINNER = 0.55, FADE = 1.35, REACH = HALF * FADE;
/** Strecken des Wegs, dazu ihr Anfang entlang des Wegs und der Kasten, außerhalb dessen kein Punkt mehr auf ihm liegt */
const LEGS = WAY.slice(1).map(([bx, bz], i) => { const [ax, az] = WAY[i]!, dx = bx - ax, dz = bz - az; return { ax, az, dx, dz, long: Math.hypot(dx, dz), left: Math.min(ax, bx) - REACH, right: Math.max(ax, bx) + REACH, back: Math.min(az, bz) - REACH, front: Math.max(az, bz) + REACH }; });
const STARTS = LEGS.reduce<number[]>((all, { long }) => [...all, all.at(-1)! + long], [0]);

/** 1 mitten auf dem Weg, 0 im Gras. Er wird nach unten schmaler. Die Karten fragen 600.000 Punkte ab: Es zählen nur Strecken in Reichweite. */
export function wayAt(x: number, z: number): number {
  let best = REACH, along = 0;
  for (let i = 0; i < LEGS.length; i++) {
    const leg = LEGS[i]!;
    if (x < leg.left || x > leg.right || z < leg.back || z > leg.front) continue;
    const { ax, az, dx, dz, long } = leg, t = clamp(((x - ax) * dx + (z - az) * dz) / (long * long)), ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.sqrt(ex * ex + ez * ez);
    if (d < best) { best = d; along = STARTS[i]! + long * t; }
  }
  if (best === REACH) return 0;
  const half = HALF - THINNER * smooth(6, 40, along);
  return 1 - smooth(half * 0.55, half * FADE, best);
}

export type Pebble = { x: number; z: number; r: number };
/** Lose Steine, größer als Kies. Auf der Spur des Gefährts, auf dem Weg und wo Figuren stehen, liegen nur kleine. */
export function pebbles(): Pebble[] {
  const roll = dice(97), out: Pebble[] = [];
  for (let i = 0; i < 2600; i++) {
    const x = -44 + 60 * roll(), z = -6 + 14 * roll(), r = 0.014 + 0.085 * roll() ** 5, trodden = (z > 0 && z < 2.4) || (x > 1 && x < 8.2 && z > 0.6) || wayAt(x, z) > 0.1;
    if (r < (trodden ? 0.03 : 1)) out.push({ x, z, r });
  }
  return out;
}

const cellAt = (x: number, z: number) => [((x - YARD.x) / YARD.width) * YARD.w, ((z - YARD.z) / YARD.depth) * YARD.h] as const;
/** Rinne mit aufgeworfenem Rand */
const groove = (d: number) => -0.038 * Math.exp(-((d / RUT) ** 2)) + 0.017 * Math.exp(-(((d - 0.17) / 0.055) ** 2));

type Path = readonly (readonly [number, number])[];
type Rolled = { x: number; z: number; /** Fahrtrichtung */ tx: number; tz: number; /** Weg bis hierher (m) */ run: number };
/** Glatte Kurve durch die Stützpunkte (Catmull-Rom), etwa alle `step` Meter ein Punkt. `side`: so weit daneben läuft das Rad */
export function wheel(line: Path, side: number, step: number): Rolled[] {
  const out: Rolled[] = [];
  let run = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b, c, d] = [line[Math.max(0, i - 1)]!, line[i]!, line[i + 1]!, line[Math.min(line.length - 1, i + 2)]!], count = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step);
    for (let n = 0; n < count; n++) {
      const k = n / count, at = (m: 0 | 1) => b[m] + 0.5 * k * (c[m] - a[m] + k * (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m] + k * (3 * b[m] - a[m] - 3 * c[m] + d[m]))), along = (m: 0 | 1) => 0.5 * (c[m] - a[m] + 2 * k * (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) + 3 * k * k * (3 * b[m] - a[m] - 3 * c[m] + d[m]));
      const dx = along(0), dz = along(1), long = Math.hypot(dx, dz), off = side + 0.03 * Math.sin(run * 1.7 + side * 4);
      out.push({ x: at(0) - (dz / long) * off, z: at(1) + (dx / long) * off, tx: dx / long, tz: dz / long, run });
      run += step;
    }
  }
  return out;
}
/** Drückt ein Rad in den Boden. Je Punkt zählt nur die nächste Stelle der Spur, quer zur Fahrt gemessen, deshalb erst messen, dann graben. Auf hartem Grund verliert sich die Rinne. */
function roll({ w, h, v }: Field, worn: Float32Array, line: Path, side: number, deep: number): void {
  const cell = YARD.width / w, reach = Math.ceil(0.4 / cell), best = new Float32Array(w * h).fill(0.4), where = new Float32Array(w * h);
  for (const { x, z, tx, tz, run } of wheel(line, side, STEP)) {
    const [ci, cj] = cellAt(x, z);
    for (let j = Math.max(0, Math.ceil(cj - reach)); j <= Math.min(h - 1, cj + reach); j++) for (let i = Math.max(0, Math.ceil(ci - reach)); i <= Math.min(w - 1, ci + reach); i++) {
      const dx = (i - ci) * cell, dz = (j - cj) * cell, d = Math.abs(dz * tx - dx * tz), at = j * w + i;
      if (d < best[at]! && Math.abs(dx * tx + dz * tz) < STEP) { best[at] = d; where[at] = run; }
    }
  }
  for (let at = 0; at < w * h; at++) {
    const d = best[at]!, run = where[at]!;
    if (d >= 0.4) continue;
    const fade = deep * smooth(-0.75, 0.75, Math.sin(run * 0.47 + side * 3) + 0.6 * Math.sin(run * 1.31 + side * 5) + 0.3 * Math.sin(run * 3.7));
    v[at] = v[at]! + groove(d) * fade; worn[at] = Math.max(worn[at]!, 0.75 * fade * Math.exp(-((d / 0.12) ** 2)));
  }
}

/** Gräbt Weg und Spuren in den Boden und gibt zurück, wie ausgetreten er ist. Zeile für Zeile, wie die Karte im Speicher liegt. */
function* carve({ w, h, v }: Field): Generator<string, Float32Array> {
  const worn = new Float32Array(w * h), columns = Array.from({ length: w }, (_, i) => { const x = YARD.x + ((i + 0.5) / w) * YARD.width; return { x, near: x > 0.5 && x < 14, aside: -(((x - 3.6) / 3.4) ** 2) }; });
  yield* portions("Weg", h, 64, (j) => {
    const z = YARD.z + ((j + 0.5) / h) * YARD.depth, deep = ((z - 2.4) / 1.3) ** 2;
    for (let i = 0, at = j * w; i < w; i++, at++) {
      const { x, near, aside } = columns[i]!, way = near ? wayAt(x, z) : 0;
      // Wo ausgestiegen, verabschiedet und gewartet wird
      v[at] = v[at]! * (1 - 0.6 * way) - 0.035 * way; worn[at] = Math.max(way, 0.7 * Math.exp(aside - deep));
    }
  });
  for (const { line, deep } of TRACKS) for (const side of [-GAUGE, GAUGE]) { roll({ w, h, v, cell: YARD.width / w, wrap: false }, worn, line, side, deep); yield "Weg"; }
  return worn;
}

/** Abdrücke von Sohle und Absatz entlang des Wegs: Hier geht das halbe Jahr über jemand. */
function shoes(ground: Field): void {
  const roll = dice(53), print = (x: number, z: number, way: number) => { for (const [ahead, r, squash] of [[0.075, 2.6, 0.72], [-0.09, 1.7, 0.85]] as const) { const [i, j] = cellAt(x + Math.sin(way) * ahead, z - Math.cos(way) * ahead); addDome(ground, i, j, r, -0.017, squash); } };
  for (let walk = 0; walk < 16; walk++) {
    let x = 3 + 2.6 * roll(), z = 4.4 - roll(), way = 0.34 + 0.24 * (roll() - 0.5);
    for (let n = 0; n < 22; n++) { x += Math.sin(way) * 0.66; z -= Math.cos(way) * 0.66; way += 0.1 * (roll() - 0.5); const side = n % 2 ? 0.1 : -0.1; print(x + side * Math.cos(way), z + side * Math.sin(way), way); }
  }
}

/** Rot Licht (durch BRIGHT), Grün ausgetreten, Blau Lage, Alpha warmer Schein der Laternen am Weg */
export function* yardMap(lamps: readonly V3[]): Generator<string, DataTexture> {
  const { w, h } = YARD, ground = field(w, h, YARD.width / w, false), data = new Uint8Array(w * h * 4);
  for (const [nx, ny, amount] of [[23, 9, 0.02], [61, 23, 0.013], [170, 64, 0.008], [420, 160, 0.005]] as const) { addNoise(ground, nx, ny, amount, nx); yield "Weg"; }
  const worn = yield* carve(ground);
  shoes(ground);
  for (const { x, z, r } of pebbles()) { const [i, j] = cellAt(x, z), cells = r / (YARD.width / w); addDome(ground, i, j, Math.max(cells, 0.8), r * 1.1); }
  yield "Weg";
  const light = yield* raking(ground, 0.006), low = yield* relief(ground, 5, 0.05);
  yield* portions("Weg", h, 128, (j) => { for (let k = 0, i = j * w; k < w; k++, i++) {
    const x = YARD.x + ((k + 0.5) / w) * YARD.width, z = YARD.z + ((j + 0.5) / h) * YARD.depth;
    let glow = 0;
    for (const lamp of lamps) { const dx = x - lamp[0], dz = z - lamp[2]; glow += 0.16 / (0.16 + dx * dx + dz * dz); }
    texel(data, i, (light[i]! / BRIGHT) * 255, worn[i]! * 255, low[i]! * 255, Math.min(1, glow) * 255);
  } });
  return tiled(data, w, h, false);
}
