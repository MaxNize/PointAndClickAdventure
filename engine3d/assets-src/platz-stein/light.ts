// Licht auf dem Stein, beim Bau gerechnet: Ein Raster der Höhen sagt, welcher Teil des Himmels jede Stelle sieht. Grate werfen so weiche
// Schatten in die Mulden. Am hellsten ist der Himmel links oben über dem Ring. Am Tag und in der Nacht gilt dieselbe Rechnung.
import { clamp } from "../platz-huelle/plan.ts";

type Slope = readonly [x: number, y: number, z: number];
const STEP = 0.3, WAYS = 14, FAR = [0.35, 0.7, 1.2, 2, 3.2, 5, 7.5, 11] as const;
/** Richtung zum hellsten Teil des Himmels, von der Waagerechten nach rechts gegen den Uhrzeiger */
const BRIGHT = (128 * Math.PI) / 180;

export type Sky = { /** Himmelslicht an der Stelle, 0 bis rund 1 */ at(x: number, y: number, normal: Slope): number };

export function skyOver(height: (x: number, y: number) => number, [x0, y0, x1, y1]: readonly [number, number, number, number]): Sky {
  const wide = Math.ceil((x1 - x0) / STEP) + 1, tall = Math.ceil((y1 - y0) / STEP) + 1, grid = new Float32Array(wide * tall);
  for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) grid[j * wide + i] = height(x0 + i * STEP, y0 + j * STEP);
  const read = (x: number, y: number) => {
    const u = clamp((x - x0) / STEP, 0, wide - 1.001), v = clamp((y - y0) / STEP, 0, tall - 1.001), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * wide + i;
    return (grid[k] * (1 - s) + grid[k + 1] * s) * (1 - t) + (grid[k + wide] * (1 - s) + grid[k + wide + 1] * s) * t;
  };
  const ways = Array.from({ length: WAYS }, (_, i) => { const a = (i / WAYS) * 2 * Math.PI, bright = Math.max(0, Math.cos(a - BRIGHT)); return { c: Math.cos(a), s: Math.sin(a), power: 0.1 + 0.9 * bright ** 1.5 }; }), all = ways.reduce((sum, w) => sum + w.power, 0);
  const at: Sky["at"] = (x, y, [nx, ny, nz]) => {
    const own = read(x, y);
    let sum = 0;
    for (const { c, s, power } of ways) {
      let steep = 0;
      for (const far of FAR) steep = Math.max(steep, (read(x + c * far, y + s * far) - own) / far);
      // Nur der offene Teil über dem Horizont leuchtet, im Mittel aus der Mitte dieses Teils.
      const low = Math.atan(steep), mid = (low + Math.PI * 0.36) / 2, open = 1 - Math.sin(low);
      sum += power * open * Math.max(0, (nx * c + ny * s) * Math.cos(mid) + nz * Math.sin(mid));
    }
    return sum / all;
  };
  return { at };
}
