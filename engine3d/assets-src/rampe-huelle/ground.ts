// Boden des Ausgangs: gestampfter Lehm mit zwei Fahrspuren, darin stehendes Wasser, und die Ladebank mit ihrer Holzrampe.
import type { BufferGeometry } from "three";
import { finish } from "../kit/solid.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { BENCH, ROOM, RUTS, rutCentre } from "./plan.ts";
import { chip } from "./stones.ts";
import { block, own } from "./walls.ts";

/** Gitter über einem Viereck: `at(u, v)` nennt den Ort zu 0 bis 1 */
export function grid(nx: number, nz: number, at: (u: number, v: number) => V3): BufferGeometry {
  const points: number[] = [], index: number[] = [], uv: V2[] = [];
  for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) { const p = at(i / nx, k / nz); points.push(...p); uv.push([p[0], p[2]]); }
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const a = k * (nx + 1) + i, b = a + nx + 1; index.push(a, b, b + 1, a, b + 1, a + 1); }
  return finish({ points, index, uv: index.flatMap((i) => uv[i]!) });
}

/** Abstand zur Mitte der näheren Spur */
const beside = (x: number, z: number) => Math.abs(Math.abs(x - rutCentre(z)) - RUTS.gauge / 2);
/** 1 mitten in einer Spur, 0 daneben. Draußen laufen sie gerade weiter. */
export const inRut = (x: number, z: number): number => Math.max(0, 1 - beside(x, z) / RUTS.wide) ** 0.7;
/** Weggedrückter Lehm neben jeder Spur, 0 bis 1 */
export const heaped = (x: number, z: number): number => Math.exp(-(((beside(x, z) - RUTS.wide * 1.45) / 0.045) ** 2));
const height = (kit: Kit, x: number, z: number) => -0.008 + 0.014 * (kit.noise(x * 1.7, z * 1.7, 3) - 0.5) - RUTS.deep * inRut(x, z) * (0.75 + 0.5 * kit.noise(x * 2, z * 2, 8)) + 0.016 * heaped(x, z) * kit.noise(x * 5, z * 5, 6);

/** Spalten des Netzes quer: In den Spuren alle 3 cm, daneben alle 12. Die Spalten folgen den Spuren, so bleiben deren Kanten glatt. */
const LANES = [34, 11, 6, 11, 30] as const, COLUMNS = LANES.reduce((a, b) => a + b, 0), ROWS = { near: 36, far: 8, split: 5.6 } as const;
function across(u: number, z: number): number {
  const c = rutCentre(z), g = RUTS.gauge / 2, e = RUTS.wide + 0.08, edges = [-0.05, c - g - e, c - g + e, c + g - e, c + g + e, ROOM.w + 0.05];
  let k = u * COLUMNS, lane = 0;
  while (lane < LANES.length - 1 && k > LANES[lane]!) k -= LANES[lane++]!;
  return edges[lane]! + ((edges[lane + 1]! - edges[lane]!) * k) / LANES[lane]!;
}
/** Lehm bis in die Torlaibung, zu den Spuren hin dunkler und nasser. Aus `tafel`: matt, mit weichen Flecken und feinem
 * Korn. Die Kellenzüge von `putz` glänzten hier als helle Flecken, die Adern von `stein` standen wie Risse im Boden. */
export function loam(kit: Kit): BufferGeometry {
  const back = -ROOM.wall - 0.02, { near, far, split } = ROWS, deep = (row: number) => (row <= near ? back + ((split - back) * row) / near : split + ((ROOM.d + 0.4 - split) * (row - near)) / far);
  const g = grid(COLUMNS, near + far, (u, v) => { const z = deep(v * (near + far)), x = across(u, z); return [x, height(kit, x, z), z]; });
  kit.paint(g, { tone: 0.75, dirt: 0.6 });
  kit.paint(g, { tone: -0.2, dirt: 0.2, where: ([x, , z]) => 0.8 * kit.noise(x * 0.9 + 4, z * 0.9, 5) ** 1.5 });
  return own(kit.paint(g, { tone: -1, where: ([x, , z]) => Math.min(1, inRut(x, z) * 1.4) }));
}
/** Steinplatten an den Seitenwänden, in den Lehm getreten. Neben dem Karren liegen sie unter den Rädern, deshalb nie über 0. */
export function flags(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("platten"), out: BufferGeometry[] = [];
  for (const [from, to, end] of [[0.02, 0.5, 5.4], [ROOM.w - 0.62, ROOM.w - 0.02, 5.4]] as const) for (let z = from < 1 ? 1.02 : 0.1; z < end;) {
    const long = 0.42 + 0.4 * roll(), slip = (): number => 0.05 * (roll() - 0.5), stone = chip(kit, [[from + (from > 1 ? 2 * slip() : 0), -z - long], [to + slip(), -z - long + slip()], [to + slip(), -z - 0.02], [from + slip(), -z - 0.02 + slip() / 2]], { out: -0.004 * roll(), bevel: 0.018, tone: -0.75 + 0.35 * roll(), dirt: 0.1, broken: [Math.floor(roll() * 7), 0.05] });
    out.push(own(kit.place(stone, { rotate: [-90, 0, 0] }))); z += long;
  }
  return out;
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
