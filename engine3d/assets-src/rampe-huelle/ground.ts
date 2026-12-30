// Boden des Ausgangs: gestampfter Lehm mit zwei Fahrspuren, darin stehendes Wasser, und die Ladebank mit ihrer Holzrampe.
import type { BufferGeometry } from "three";
import { finish } from "../kit/solid.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { BENCH, ROOM, RUTS, rutCentre } from "./plan.ts";
import { block, own } from "./walls.ts";

/** Gitter über einem Viereck: `at(u, v)` nennt den Ort zu 0 bis 1 */
export function grid(nx: number, nz: number, at: (u: number, v: number) => V3): BufferGeometry {
  const points: number[] = [], index: number[] = [], uv: V2[] = [];
  for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) { const p = at(i / nx, k / nz); points.push(...p); uv.push([p[0], p[2]]); }
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const a = k * (nx + 1) + i, b = a + nx + 1; index.push(a, b, b + 1, a, b + 1, a + 1); }
  return finish({ points, index, uv: index.flatMap((i) => uv[i]!) });
}

/** 1 mitten in einer Spur, 0 daneben. Draußen laufen sie gerade weiter. */
export function inRut(x: number, z: number): number {
  const side = Math.abs(Math.abs(x - rutCentre(z)) - RUTS.gauge / 2);
  return Math.max(0, 1 - side / RUTS.wide) ** 0.7;
}
const height = (kit: Kit, x: number, z: number) => -0.008 + 0.014 * (kit.noise(x * 1.7, z * 1.7, 3) - 0.5) - RUTS.deep * inRut(x, z) * (0.75 + 0.5 * kit.noise(x * 2, z * 2, 8));

/** Lehm bis in die Torlaibung, zu den Spuren hin dunkler und nasser */
export function loam(kit: Kit): BufferGeometry {
  const back = -ROOM.wall - 0.02, g = grid(130, 45, (u, v) => { const x = -0.05 + (ROOM.w + 0.1) * u, z = back + (ROOM.d + 0.4 - back) * v; return [x, height(kit, x, z), z]; });
  kit.paint(g, { tone: -0.8, dirt: 0.6 });
  return own(kit.paint(g, { tone: -1, dirt: 1, where: ([x, , z]) => Math.min(1, inRut(x, z) * 1.3 + 0.35 * kit.noise(x * 1.1, z * 1.1, 5)) }));
}
/** Wasser in den Spuren: schmale Streifen knapp unter dem Lehm daneben, mit Lücken */
export function puddles(kit: Kit): BufferGeometry {
  const strip = (side: number, z0: number, z1: number) => grid(4, 24, (u, v) => { const z = z0 + (z1 - z0) * v, half = RUTS.wide * 0.55 * Math.sqrt(Math.max(0, Math.sin(Math.PI * v))); return [rutCentre(z) + (side * RUTS.gauge) / 2 + half * (2 * u - 1), -0.027, z]; });
  return kit.merge(...[-1, 1].flatMap((side) => [[0.35, 1.7], [2.2 + 0.3 * side, 3.9], [4.5, 6.4 + 0.4 * side]].map(([a, b]) => strip(side, a!, b!))));
}

/** Steinerne Ladebank an der Torwand, davor rechts eine kurze Rampe aus Bohlen */
export function bench(kit: Kit): { stone: BufferGeometry[]; wood: BufferGeometry[] } {
  const { from, to, high, deep } = BENCH, n = 4, wide = (to - from) / n, stone: BufferGeometry[] = [], roll = kit.rng("bank");
  for (let i = 0; i < n; i++) {
    stone.push(block(kit, [wide - 0.012, 0.12, deep + 0.04], [from + (i + 0.5) * wide, high - 0.06, (deep + 0.04) / 2], -0.55 + 0.25 * roll()));
    stone.push(block(kit, [wide - 0.05, high - 0.12, deep], [from + (i + 0.5) * wide + 0.06 * (roll() - 0.5), (high - 0.12) / 2, deep / 2], -0.9 + 0.2 * roll()));
  }
  const run = 0.62, wood = [0, 1, 2].map((i) => own(kit.paint(kit.place(kit.board(Math.hypot(run, high), 0.035, 0.27, { bevel: 0.006, segments: 1 }), { at: [to + run / 2 - 0.02, high / 2 - 0.005, 0.2 + 0.285 * i], rotate: [0, 0, (-Math.atan2(high, run) * 180) / Math.PI] }), { tone: -0.3 + 0.3 * roll(), dirt: 0.4, wear: 0.3 })));
  return { stone, wood };
}
