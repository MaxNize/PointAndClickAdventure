// Die Front: schwarze Mauer mit zwanzig Öffnungen, Bossen im Erdgeschoss, Lisenen, Gesimse, Dach, Portal mit dem Wappen und Freitreppe
import type { BufferGeometry } from "three";
import { crest } from "../kit/crest.ts";
import type { Kit } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { between, DOOR, FRONT, PANE, STAIR, WINDOWS } from "./plan.ts";
import { pillow } from "./snow.ts";

const { half: W, face: Z, top: TOP } = FRONT;
/** Stein, Schnee, Eisen und Silber, noch ohne Licht */
export type Parts = { stone: BufferGeometry[]; snow: BufferGeometry[]; iron: BufferGeometry[]; silver: BufferGeometry[] };
const box = (kit: Kit, a: V3, b: V3, bevel = 0.015): BufferGeometry => { const { size, at } = between(a, b); return kit.place(kit.bevelBox(...size, { bevel, rim: 0 }), { at }); };
const rect = (x0: number, x1: number, y0: number, y1: number): V2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

function wall(kit: Kit): BufferGeometry {
  const holes = [...WINDOWS.map(([x, y]) => rect(x - PANE.half, x + PANE.half, y - PANE.tall, y + PANE.tall)), rect(-DOOR.half, DOOR.half, DOOR.low, DOOR.high)];
  return kit.refine(kit.extrude({ outline: rect(-W, W, 0, TOP), holes }, { depth: Z, bevel: 0 }), 2.6);
}
/** Bossen zwischen den Fenstern des Erdgeschosses und der Sockel */
function rustic(kit: Kit): BufferGeometry[] {
  const runs: V2[] = [[1.35, 3.24], [4.76, 6.24], [7.76, 9.24], [10.76, 12.06]], out = [box(kit, [-W - 0.1, 0, 0], [W + 0.1, 0.72, Z + 0.12], 0.03)];
  for (let row = 0; row < 7; row++) for (const [a, b] of runs) for (const s of [-1, 1]) out.push(box(kit, [Math.min(s * a, s * b), 0.75 + row * 0.37, Z - 0.02], [Math.max(s * a, s * b), 0.75 + row * 0.37 + 0.345, Z + 0.07], 0.022));
  return out;
}
function bands(kit: Kit, out: Parts): void {
  const band = (y0: number, y1: number, deep: number, over: number, snow: number) => {
    out.stone.push(box(kit, [-W - over, y0, Z - 0.05], [W + over, y1, Z + deep]));
    if (snow) out.snow.push(pillow(kit, [-W - over, W + over], y1, [Z - 0.02, Z + deep + 0.03], snow, 0.3));
  };
  band(3.38, 3.58, 0.24, 0.15, 0.06); band(6.24, 6.38, 0.18, 0.12, 0.05); band(8.86, 9.05, 0.2, 0.15, 0); band(9.05, 9.22, 0.42, 0.3, 0); band(9.22, TOP, 0.66, 0.5, 0.2);
  for (let i = -30; i <= 30; i++) out.stone.push(box(kit, [i * 0.4 - 0.09, 8.93, Z], [i * 0.4 + 0.09, 9.05, Z + 0.34], 0));
  for (const x of [11.72, 8.5, 5.5, 2]) for (const s of [-1, 1]) out.stone.push(box(kit, [s * x - 0.26, 3.58, Z - 0.02], [s * x + 0.26, 8.62, Z + 0.1], 0.02), box(kit, [s * x - 0.33, 8.62, Z - 0.02], [s * x + 0.33, 8.86, Z + 0.17], 0.02));
}
/** Dach unter Schnee, von vorn eine Schräge, dazu vier gleiche Schornsteine */
function roof(kit: Kit, out: Parts): void {
  const slope = kit.refine(kit.extrude({ outline: [[-W - 0.45, 0], [W + 0.45, 0], [W - 2.4, 1], [-W + 2.4, 1]], holes: [] }, { depth: 0.1, bevel: 0 }), 0.8);
  out.snow.push(kit.deform(slope, (p) => { const { x, y, z } = p; p.set(x, TOP + 0.02 + y * 1.95 + 0.07 * kit.noise(x * 0.8, y * 3, 1, 8), 0.75 - y * 3.4 + z); }), pillow(kit, [-W + 2.3, W - 2.3], TOP + 1.92, [-3, -2.4], 0.16, 0.3));
  for (const x of [9, 5.5]) for (const s of [-1, 1]) {
    out.stone.push(box(kit, [s * x - 0.42, TOP, -2.4], [s * x + 0.42, 12.15, -1.6]), box(kit, [s * x - 0.52, 12.15, -2.5], [s * x + 0.52, 12.32, -1.5]));
    out.snow.push(pillow(kit, [s * x - 0.54, s * x + 0.54], 12.32, [-2.5, -1.46], 0.2));
  }
}
/** Schild mit dem Wappen über der Tür */
function arms(kit: Kit, out: Parts): void {
  const y = 3.56, half = 0.42, shape: V2[] = [[-half, 0.46], [-half, -0.12], ...Array.from({ length: 9 }, (_, i): V2 => { const a = Math.PI * (1 + (i + 0.5) / 9); return [half * Math.cos(a) * 0.98, -0.12 + 0.36 * Math.sin(a)]; }), [half, -0.12], [half, 0.46]];
  out.iron.push(kit.place(kit.extrude({ outline: shape, holes: [] }, { depth: 0.1, bevel: 0.02, segments: 2, rim: 0 }), { at: [0, y, Z + 0.24] }));
  out.silver.push(...crest(kit, { high: 0.74, deep: 0.03 }).map((g) => kit.place(g, { at: [0, y + 0.03, Z + 0.345] })));
  out.snow.push(pillow(kit, [-half - 0.03, half + 0.03], y + 0.46, [Z + 0.02, Z + 0.37], 0.07, 0.06));
}
function portal(kit: Kit, out: Parts): void {
  const { half, low, high } = DOOR;
  for (const s of [-1, 1]) {
    out.stone.push(box(kit, [s * 1.12 - 0.2, low, Z - 0.02], [s * 1.12 + 0.2, high, Z + 0.24], 0.025));
    out.iron.push(box(kit, [s > 0 ? 0 : -half, low, 0.05], [s > 0 ? half : 0, high, 0.12], 0));
    for (const [a, b] of [[0.12, 0.7], [0.82, 1.98]] as const) out.iron.push(box(kit, [s * 0.43 - 0.29, low + a, 0.1], [s * 0.43 + 0.29, low + b, 0.17], 0.035));
  }
  out.stone.push(box(kit, [-1.45, high, Z - 0.02], [1.45, high + 0.2, Z + 0.34], 0.025));
  for (const s of [-1, 1]) out.snow.push(pillow(kit, s > 0 ? [0.44, 1.48] : [-1.48, -0.44], high + 0.2, [Z, Z + 0.37], 0.08, 0.08));
  arms(kit, out);
}
function stairs(kit: Kit, out: Parts): void {
  const { steps, rise, tread, landing, half, cheek } = STAIR, foot = Z + landing + (steps - 1) * tread;
  for (let k = 0; k < steps; k++) {
    const y = (steps - k) * rise, front = Z + landing + k * tread, back = k ? front - tread : Z;
    out.stone.push(box(kit, [-half, 0, back], [half, y, front], 0.01)); out.snow.push(pillow(kit, [-half, half], y, [back - 0.01, front + 0.015], k ? 0.045 : 0.06));
  }
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? half : -half - cheek;
    out.stone.push(box(kit, [x0, 0, Z], [x0 + cheek, 0.92, foot + 0.12], 0.03), box(kit, [x0 - 0.05, 0.92, Z], [x0 + cheek + 0.05, 1, foot + 0.17], 0.02));
    out.snow.push(pillow(kit, [x0 - 0.04, x0 + cheek + 0.04], 1, [Z, foot + 0.17], 0.13, 0.06));
  }
}
export function front(kit: Kit): Parts {
  const out: Parts = { stone: [wall(kit), ...rustic(kit)], snow: [], iron: [], silver: [] };
  bands(kit, out); roof(kit, out); portal(kit, out); stairs(kit, out);
  return out;
}
