// Kalkfahnen auf den Wänden des Kellerflügels: Läufer aus Sinter, dicht vor der Wand. Die Wand weicht bis 10 mm zurück (`hollow` in der Hülle),
// deshalb liegt der Rand der Läufer hinter der Wandfläche. Dazu der dicke Sinter mit Rinne für die rechte Wand.
import type { BufferGeometry } from "three";
import { film, layer } from "../kellerraum-becken/block.ts";
import { type Run, running } from "../kellerraum-becken/mud.ts";
import { FRONT, ROOM, type Side, STAND } from "../kellerfluegel-huelle/measures.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
/** Aus der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum. Der Kalk braucht die UV der Wand. */
export function onWall(kit: Kit, g: BufferGeometry, side: Side): BufferGeometry {
  return Object.assign(kit.place(g, STAND[side]), { userData: { ...g.userData } });
}
export type Streaks = { side: Side; /** Oberkante */ from: number; runs: readonly Run[]; high?: number; tone?: number; cell?: V2 };
/** Läufer: `at` ist die Stelle in der Ansicht der Wand */
export function streaks(kit: Kit, { side, from, runs, high = 0.005, tone = 0.9, cell = [0.012, 0.03] }: Streaks): BufferGeometry {
  const xs = runs.flatMap(([at, wide]) => [at - wide * 2.6, at + wide * 2.6]), long = Math.max(...runs.map((r) => r[2])) + 0.03;
  const g = layer({ u: [Math.min(...xs), Math.max(...xs)], v: [0, long], cell: [...cell], thick: (u, v) => running(runs, u, v, high) - 0.0006, at: (u, v, t) => [u, from - v, t], flip: true });
  kit.paint(g, { tone, dirt: 0.05 });
  kit.paint(g, { tone: tone - 0.7, dirt: 0.35, where: ([x, y]) => kit.noise(x * 20, y * 3, 5) * 1.5 - 0.5 });
  Object.assign(g.userData, { painted: true, uv: "wall" });
  return onWall(kit, g, side);
}
/** Vorhang aus Sinter an der rechten Wand: Falten, die nach unten dicker werden und in Nasen enden. `u` ist hier die Tiefe z im Raum. */
const FOLDS = [[2.1, 0.05, 0.75], [2.24, 0.06, 1.28], [2.4, 0.07, 1.62], [2.55, 0.05, 1.1], [2.7, 0.075, 1.72], [2.88, 0.06, 1.34], [3.03, 0.055, 1.58], [3.17, 0.045, 0.9]] as const;
const TOP = 2.32;
function depth(kit: Kit, u: number, v: number): number {
  const folds = FOLDS.map(([at, wide, long]) => { const t = v / long, w = wide * (1.15 - 0.45 * t), across = 1 - ((u - at - 0.02 * Math.sin(v * 5 + at * 9)) / w) ** 2; return Math.min(across, (long - v) / 0.05, 1) * (0.03 + 0.11 * t ** 1.5); });
  return Math.max(...folds) + 0.012 * clamp(1.4 - v) * clamp((u - 1.98) * 6) * clamp((3.32 - u) * 6) + 0.006 * (kit.noise(u * 9, v * 14, 3) - 0.6);
}
export function curtain(kit: Kit): BufferGeometry {
  const g = layer({ u: [2, 3.3], v: [0, 1.8], cell: [0.02, 0.042], thick: (u, v) => depth(kit, u, v) - 0.004, at: (u, v, t) => [u, TOP - v, t], flip: true });
  kit.paint(g, { tone: 0.75, dirt: 0.04 });
  // In den Kehlen dunkel und nass, auf den Nasen hell
  kit.paint(g, { tone: -0.7, dirt: 0.5, where: ([, , z]) => clamp(1 - z / 0.03) });
  kit.paint(g, { tone: 1, wear: 0.5, where: ([, , z]) => clamp((z - 0.05) / 0.05) });
  Object.assign(g.userData, { painted: true, uv: "wall" });
  return onWall(kit, g, "right");
}
/** Wasser, das als dünner Film über die Falten läuft: dieselbe Form, 2 mm davor */
export function sheen(kit: Kit): BufferGeometry {
  const lanes = [2.42, 2.71, 3.02] as const, near = (u: number, v: number) => Math.max(...lanes.map((at) => 1 - Math.abs(u - at - 0.02 * Math.sin(v * 5 + at * 9)) / 0.045));
  const g = layer({ u: [2.34, 3.1], v: [0.1, 1.62], cell: [0.02, 0.042], thick: (u, v) => Math.min(0.0025, near(u, v) * 0.004), at: (u, v, t) => [u, TOP - v, Math.max(0, depth(kit, u, v) - 0.004) + t], flip: true });
  return onWall(kit, g, "right");
}
/** Sinter auf dem Boden vor der Wand und das Wasser in der Rinne. `CURB` ist die Innenkante der Bordsteine. */
export const CURB = 8.76;
export const crust = (kit: Kit): BufferGeometry => {
  const g = film([CURB, 9.02], [2, 3.32], 0.03, () => 0, (x, z) => 0.05 * clamp((x - CURB - 0.12) / 0.1) * (0.4 + 0.6 * kit.noise(x * 8, 1, z * 7)) + 0.004);
  kit.paint(g, { tone: 0.3, dirt: 0.35 });
  Object.assign(g.userData, { painted: true, uv: "wall" });
  return g;
};
export const puddle = (kit: Kit): BufferGeometry => kit.place(kit.bevelBox(ROOM.w - CURB - 0.03, 0.004, 1.3, { bevel: 0 }), { at: [(ROOM.w + CURB) / 2 - 0.01, 0.022, 2.66] });
/** Stelle auf der linken Wand in ihrer Ansicht, aus der Tiefe im Raum */
export const leftAt = (z: number): number => FRONT - z;
