// Licht der Wand rechts und links neben einer Tür, unten und oben. Eine Tür steht zwischen zwei Räumen, ihr Licht wechselt mit
// dem Raum, in dem gespielt wird. Gemessen im freien Raum davor war ihr Bogen heller und violetter als die Wand, in der er sitzt.
import { createCaster, type Bvh } from "./bvh.ts";
import { WIDE } from "./gather.ts";
import type { BakeRoom } from "./scene.ts";

/** Abstand vom Rand der Tür zur Seite (m) */
const BESIDE = [0.08, 0.14, 0.2, 0.26];
/** Dort beginnt der Strahl zur Wand (m vor der Tür) */
const BEFORE = 0.15;

export type DoorSpots = { asset: string; /** Nummern der Proben */ low: number[]; high: number[] };

/** Proben auf der Wand, `BESIDE` neben der Tür, auf 10 und 90 % ihrer Höhe wie die Messpunkte in render/baked/probes.ts */
export function doorSpots({ doors, tri, lit }: Pick<BakeRoom, "doors" | "tri" | "lit">, bvh: Bvh): { spots: DoorSpots[]; point: Float32Array; normal: Float32Array } {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], ray = createCaster(bvh), point: number[] = [], normal: number[] = [];
  for (let i = 0; i < lit * 9; i++) { lo[i % 3] = Math.min(lo[i % 3]!, tri[i]!); hi[i % 3] = Math.max(hi[i % 3]!, tri[i]!); }
  const spots = doors.map(({ asset, min, max }) => {
    const mid = [0, 1, 2].map((k) => (min[k]! + max[k]!) / 2), off = [0, 1, 2].map((k) => (lo[k]! + hi[k]!) / 2 - mid[k]!);
    // Die Tür steckt in der Wand, an der sie im Verhältnis zur Größe des Raums am weitesten außen steht.
    const k = Math.abs(off[0]!) / (hi[0]! - lo[0]!) > Math.abs(off[2]!) / (hi[2]! - lo[2]!) ? 0 : 2, side = 2 - k, into = Math.sign(off[k]!), n = [0, 0, 0];
    n[k] = into;
    const at = (part: number) => [min, max].flatMap((end, e) => BESIDE.flatMap((d) => {
      const p = [0, min[1]! + part * (max[1]! - min[1]!), 0];
      p[side] = end[side]! + (e ? d : -d);
      p[k] = (into > 0 ? max : min)[k]! + into * BEFORE;
      if (!ray.nearest(p[0]!, p[1]!, p[2]!, -n[0]!, 0, -n[2]!, 1) || ray.back) return [];
      p[k]! -= into * ray.t;
      point.push(...p); normal.push(...n);
      return [point.length / 3 - 1];
    }));
    return { asset, low: at(0.1), high: at(0.9) };
  });
  return { spots, point: Float32Array.from(point), normal: Float32Array.from(normal) };
}

/** Mittel der Proben, die nicht in etwas stecken: `WIDE` Zahlen */
export function average(values: Float32Array, spots: readonly number[], inside: Float32Array): number[] {
  const out = new Array<number>(WIDE).fill(0), free = spots.filter((s) => inside[s]! <= 0.5);
  for (const s of free) for (let c = 0; c < WIDE; c++) out[c]! += values[s * WIDE + c]! / free.length;
  return out.map((v) => Number(v.toPrecision(5)));
}
