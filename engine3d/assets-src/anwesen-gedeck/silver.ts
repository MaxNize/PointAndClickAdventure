// Das große Silber auf der Mittelachse: zwei Hauben auf Platten, zwei Leuchter mit je drei Kerzen. Fuß bei y = 0.
import type { BufferGeometry, Mesh } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { candle, candles, FLAME } from "./candle.ts";
import { silver } from "./place.ts";
import { CANDLES } from "./plan.ts";

/** Runde Platte, darauf eine Halbkugel mit zwei Reifen und einem Knauf */
export function cloche(kit: Kit): BufferGeometry[] {
  const dome = Array.from({ length: 11 }, (_, i): V2 => { const a = (i / 11) * (Math.PI / 2); return [0.128 * Math.cos(a) ** 0.86, 0.034 + 0.098 * Math.sin(a)]; });
  const tray = kit.lathe([[0, 0], [0.118, 0], [0.152, 0.006], [0.16, 0.0085], [0.16, 0.0115], [0.155, 0.013], [0.148, 0.0105], [0.136, 0.0095], [0, 0.0095]], { segments: 48, bevel: 0, crease: 40 });
  const hood = kit.lathe([[0, 0.0096], [0.135, 0.0096], [0.1375, 0.012], [0.1375, 0.0165], [0.132, 0.019], [0.1295, 0.0225], [0.1295, 0.0265], [0.1315, 0.0285], [0.1315, 0.031], [0.1285, 0.0325], ...dome, [0.02, 0.1325], [0.021, 0.1355], [0.0085, 0.138], [0.0062, 0.1435], [0.0125, 0.15], [0.0145, 0.1575], [0.0105, 0.165], [0.004, 0.169], [0, 0.17]], { segments: 48, bevel: 0, crease: 36 });
  return [silver(kit, tray), silver(kit, hood, 0.03, 0.35)];
}
/** Kerzen in einer Reihe längs der Tafel, alle gleich hoch */
export function candelabra(kit: Kit, centers: readonly number[]): { silver: BufferGeometry[]; lights: Mesh[] } {
  const turn = (line: V2[], segments = 22) => kit.lathe(line, { segments, bevel: 0, crease: 44 }), h = 0.092, foot = CANDLES.flame - FLAME - h;
  const stem = turn([[0, 0], [0.05, 0], [0.0505, 0.003], [0.046, 0.007], [0.034, 0.01], [0.031, 0.015], [0.014, 0.021], [0.0085, 0.034], [0.0115, 0.046], [0.0155, 0.056], [0.0115, 0.067], [0.0072, 0.076], [0.0072, 0.092], [0.0118, 0.098], [0.0118, 0.108], [0.0068, 0.114], [0.0068, foot - 0.012], [0, foot - 0.012]], 26);
  const cup = turn([[0, foot - 0.022], [0.007, foot - 0.02], [0.0085, foot - 0.013], [0.021, foot - 0.0085], [0.0245, foot - 0.0045], [0.0235, foot - 0.0035], [0.0135, foot - 0.006], [0.0128, foot + 0.009], [0.0142, foot + 0.0105], [0.0142, foot + 0.0125], [0.0098, foot + 0.0125], [0.0098, foot], [0, foot]], 18);
  const arm = (s: number) => kit.tube([[s * 0.006, 0.103, 0], [s * 0.05, 0.092, 0], [s * 0.1, 0.1, 0], [s * CANDLES.step, 0.118, 0], [s * CANDLES.step, foot - 0.018, 0]], 0.0046, { radial: 8, bend: 0.035, bendSegments: 5 });
  const steps = [-1, 0, 1].map((k) => k * CANDLES.step), one = kit.merge(stem, arm(-1), arm(1), ...steps.map((x) => kit.place(cup, { at: [x, 0, 0] })));
  const at = centers.flatMap((c) => steps.map((x): V3 => [c + x, foot, 0]));
  return { silver: centers.map((x) => silver(kit, kit.place(one, { at: [x, 0, 0] }), 0.1, 0.15)), lights: candles(kit, candle(kit, { r: 0.0094, h, around: 14 }), h, at, 2.2) };
}
