// Gelände aus einem Guss: Höhen aus plan.ts, feine Spalten dort, wo die Halle hinausschaut. Dazu der See.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/index.ts";
import { hex, ink, mix, night, quads, sheet } from "./ink.ts";
import { ground, LAKE, MOON, smooth } from "./plan.ts";

const RAD = Math.PI / 180;
const mirror = (list: number[]) => [...list.slice().reverse().map((v) => -v), 0, ...list];
const COLUMNS = mirror([1.4, 2.8, 4.2, 5.6, 7, 8.6, 10.8, 14, 19, 26, 35, 47, 63, 82]);
const polar = (r: number, a: number): V3 => { const x = Math.sin(a * RAD) * r, z = -Math.cos(a * RAD) * r; return [x, ground(x, z), z]; };
const land = (rows: number[]) => ink(sheet(rows.map((r) => COLUMNS.map((a) => polar(r, a)))), (p, n) => night(p, n));

export const terrain = (): BufferGeometry[] => [land([3, 4.6, 6, 7.5, 9, 10.3, 11.3, 12, 12.6, 13.4, 14.6, 16.4]), land([24.2, 25.2, 26.4, 28, 29.5, 30.6, 31.3, 32.4, 34, 35.4, 36.4, 37.1, 37.7, 38.4])];

/** Ort der Mondspiegelung: vom Tor aus auf der Linie zum Mond. */
export const gladeAt = (d: number): number => (MOON.at[0] * (12 + d)) / (12 - MOON.at[2]);
export function lake(): BufferGeometry {
  const rows = [LAKE.near, 15.4, 17, 18.6, 20.2, 21.8, 23.4, 24.6, LAKE.far + 0.6], columns = [-42, -28, -18, -11, -6, -3, -1, 0, 0.8, 1.5, 2.1, 2.7, 3.3, 3.9, 4.5, 5.2, 6, 7.5, 10, 14, 20, 29, 42];
  return ink(sheet(rows.map((r) => columns.map((a): V3 => [Math.sin(a * RAD) * r, LAKE.y, -Math.cos(a * RAD) * r]))), ([x, , z]) => {
    const t = smooth(15, 23, -z), water = mix(mix(hex("#1d1640"), hex("#5a4072"), t), hex("#2b2050"), 0.75 * smooth(22.6, 25, -z));
    return mix(water, hex("#d9c9e0"), 0.55 * Math.exp(-(((x - gladeAt(-z)) / (0.34 + 0.02 * (-z - 14))) ** 2)));
  });
}
/** Glitzern auf der Spiegelung: flache Schuppen, in der Mitte dicht. */
export function glitter(random: () => number): BufferGeometry {
  return quads(Array.from({ length: 46 }, (): [V3, V3, V3, V3] => {
    const d = 15.2 + random() * 9.6, x = gladeAt(d) + (random() + random() + random() - 1.5) * 0.62, w = 0.07 + random() * 0.17, h = 0.035 + random() * 0.03, y = LAKE.y + 0.014;
    return [[x - w, y, -d], [x, y, -d + h], [x + w, y, -d], [x, y, -d - h]];
  }));
}
