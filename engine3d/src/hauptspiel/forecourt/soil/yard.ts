// Der Platz selbst: Weg zur Akademie, Wagenspuren, Trittflächen, Steine. Was hier steht, wiederholt sich nicht. Meter, wie plan.ts.
import type { DataTexture } from "three/webgpu";
import { clamp, smooth, type V3 } from "../plan.ts";
import { tiled } from "./crumb.ts";
import { addDome, addNoise, BRIGHT, dice, field, raking, relief, type Field } from "./fields.ts";

/** Ausschnitt der Karte: Ecke, Größe, Punkte */
export const YARD = { x: -46, z: -12, width: 64, depth: 24, w: 2048, h: 768 } as const;
/** Mitte des Wegs: erst die Linie, auf der Gutta kommt und geht, dann im Bogen durch die Senke zum Fuß der Brücke */
export const WAY: readonly (readonly [number, number])[] = [[3.6, 4.6], [4.6, 2.4], [6.1, -0.9], [8.3, -7.2], [10.9, -14.6], [14.1, -25], [15.8, -36], [14.6, -48], [10.8, -62], [6.4, -78], [3, -98], [2, -122], [3.4, -146], [5.5, -165]];
/** Zwei Wagenspuren von links, z über x: Eine wendet nach vorn hinaus, die andere führt am Weg vorbei. */
const RUTS = [(x: number) => 2.85 + 0.26 * Math.sin(x * 0.31 + 1) + 0.09 * Math.sin(x * 1.13) + 9 * smooth(3, 19, x) ** 2, (x: number) => -0.1 + 0.3 * Math.sin(x * 0.27 + 0.4) + 0.1 * Math.sin(x * 0.97 + 2)] as const;
const GAUGE = 0.66, RUT = 0.075;

/** Abstand zu einem Streckenzug und wie weit entlang, quer dazu mit Vorzeichen */
export function beside(line: readonly (readonly [number, number])[], x: number, z: number): { off: number; along: number } {
  let best = Infinity, off = 0, along = 0, run = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1]!, [bx, bz] = line[i]!, dx = bx - ax, dz = bz - az, long = Math.hypot(dx, dz), t = clamp(((x - ax) * dx + (z - az) * dz) / (long * long)), ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.sqrt(ex * ex + ez * ez);
    if (d < best) { best = d; off = Math.sign(ex * dz - ez * dx) * d; along = run + long * t; }
    run += long;
  }
  return { off, along };
}
/** 1 mitten auf dem Weg, 0 im Gras. Er wird nach unten schmaler. */
export const wayAt = (x: number, z: number) => { const { off, along } = beside(WAY, x, z), half = 1.25 - 0.55 * smooth(6, 40, along); return 1 - smooth(half * 0.55, half * 1.35, Math.abs(off)); };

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

/** Boden einer Spalte der Karte, Höhe und wie ausgetreten */
function carve(ground: Field, worn: Float32Array, i: number): void {
  const { w, h, v } = ground, x = YARD.x + ((i + 0.5) / w) * YARD.width, near = x > 0.5 && x < 14;
  const ruts = RUTS.flatMap((line) => { const flat = 1 / Math.hypot(1, (line(x + 0.05) - line(x - 0.05)) * 10); return [-GAUGE, GAUGE].map((side) => ({ z: line(x) + side / flat, flat, fade: 1.1 * smooth(-0.35, 0.8, Math.sin(x * 0.83 + side * 3) + 0.55 * Math.sin(x * 2.3 + side * 5)) })); });
  for (let j = 0; j < h; j++) {
    const z = YARD.z + ((j + 0.5) / h) * YARD.depth, at = j * w + i, way = near ? wayAt(x, z) : 0;
    // Wo ausgestiegen, verabschiedet und gewartet wird
    let high = v[at]! * (1 - 0.6 * way) - 0.035 * way, bare = Math.max(way, 0.7 * Math.exp(-(((x - 3.6) / 3.4) ** 2) - ((z - 2.4) / 1.3) ** 2));
    for (const rut of ruts) {
      const d = Math.abs(z - rut.z) * rut.flat;
      if (d < 0.4) { high += groove(d) * rut.fade; bare = Math.max(bare, 0.75 * rut.fade * Math.exp(-((d / 0.12) ** 2))); }
    }
    v[at] = high; worn[at] = bare;
  }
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
export function yardMap(lamps: readonly V3[]): DataTexture {
  const { w, h } = YARD, ground = field(w, h, YARD.width / w, false), data = new Uint8Array(w * h * 4), worn = new Float32Array(w * h);
  for (const [nx, ny, amount] of [[23, 9, 0.02], [61, 23, 0.013], [170, 64, 0.008], [420, 160, 0.005]] as const) addNoise(ground, nx, ny, amount, nx);
  const at = (i: number): readonly [number, number] => [YARD.x + (((i % w) + 0.5) / w) * YARD.width, YARD.z + ((Math.floor(i / w) + 0.5) / h) * YARD.depth];
  for (let i = 0; i < w; i++) carve(ground, worn, i);
  shoes(ground);
  for (const { x, z, r } of pebbles()) { const [i, j] = cellAt(x, z), cells = r / (YARD.width / w); addDome(ground, i, j, Math.max(cells, 0.8), r * 1.1); }
  const light = raking(ground, 0.006), low = relief(ground, 5, 0.05);
  for (let i = 0; i < w * h; i++) {
    const [x, z] = at(i), glow = lamps.reduce((sum, [lx, , lz]) => sum + 0.16 / (0.16 + (x - lx) ** 2 + (z - lz) ** 2), 0);
    data.set([(light[i]! / BRIGHT) * 255, worn[i]! * 255, low[i]! * 255, Math.min(1, glow) * 255], i * 4);
  }
  return tiled(data, w, h, false);
}
