// Was am Rock der Tischgesellschaft hell steht: hoher offener Kragen mit silberner Kante, Halstuch, Saum, Knöpfe und Manschetten.
import type { BufferGeometry } from "three";
import { finish, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { CAPE, heights, TABLE } from "./body.ts";

const RAD = Math.PI / 180, OPEN = 34, TURN = 26, THICK = 0.0055;
/** Punkt am Kragen: `a` in Grad ab vorn, `t` von unten 0 bis oben 1. Hinten steht er höher und weiter ab. */
function collarAt(S: number, a: number, t: number, grow = 0): V3 {
  const back = (1 - Math.cos(a * RAD)) / 2, high = 0.044 + 0.052 * back, flare = t * t * (0.02 + 0.012 * back);
  return [Math.sin(a * RAD) * (0.066 + flare + grow), S + 0.018 + high * t, -0.021 + Math.cos(a * RAD) * (0.068 + flare + grow)];
}
export function collar(kit: Kit, S: number): { cloth: BufferGeometry; trim: BufferGeometry } {
  const rows: [number, number][] = [[0, 0], [0.5, 0], [0.85, 0], [1, -THICK * 0.2], [1, -THICK * 0.8], [0.85, -THICK], [0.4, -THICK], [0, -THICK]], n = rows.length, points: number[] = [], index: number[] = [], at = (i: number) => OPEN + ((360 - 2 * OPEN) * i) / TURN;
  for (let i = 0; i <= TURN; i++) for (const [t, grow] of rows) points.push(...collarAt(S, at(i), t, grow));
  for (let i = 0; i < TURN; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + ((j + 1) % n); index.push(a, a + n, b + n, a, b + n, b); }
  for (let j = 1; j < n - 1; j++) index.push(0, j, j + 1, TURN * n, TURN * n + j + 1, TURN * n + j);
  const rim = [0.1, 0.55, 0.9].map((t) => collarAt(S, OPEN, t, -THICK / 2)), end = [0.9, 0.55, 0.1].map((t) => collarAt(S, 360 - OPEN, t, -THICK / 2)), top = Array.from({ length: TURN + 1 }, (_, i) => collarAt(S, at(i), 1.02, -THICK / 2));
  return { cloth: finish({ points, index }, { crease: 60 }), trim: kit.tube([...rim, ...top, ...end], 0.0034, { radial: 5 }) };
}
/** Halstuch: drei Lagen in weichen Falten, nach unten schmaler */
export function jabot(kit: Kit, S: number): BufferGeometry {
  const layer = (y: number, w: number, h: number, z: number, seed: number) => {
    const nx = 10, points: number[] = [], index: number[] = [];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= 2; j++) { const u = i / nx - 0.5, v = j / 2, wide = w * (0.55 + 0.45 * v); points.push(u * wide, y - h * v * (1 - 0.5 * u * u * 4 * 0.5), z + 0.012 * v + 0.0055 * v * Math.cos((i + seed) * Math.PI) - 0.06 * u * u); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; index.push(a, a + 4, a + 1, a, a + 3, a + 4); }
    return finish({ points, index }, { crease: 70 });
  };
  return kit.merge(layer(S + 0.034, 0.08, 0.05, 0.066, 0), layer(S + 0.002, 0.086, 0.055, 0.098, 1), layer(S - 0.036, 0.072, 0.058, 0.12, 0));
}
/** Silberkante am Saum des Schulterkragens, Knopfreihe darunter, Spange am Halstuch */
export function silver(kit: Kit, S: number): BufferGeometry[] {
  const n = 40, hem = Array.from({ length: n }, (_, i): V3 => {
    const a = (i / n) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), e = 2 / CAPE.power, deep = c >= 0 ? CAPE.front : CAPE.back, grow = 1.012 + 0.012 * Math.sin(Math.atan2(s * CAPE.x, c * deep * 1.6) * 15);
    return [Math.sign(s) * Math.abs(s) ** e * CAPE.x * grow, S - CAPE.low + 0.004, CAPE.at + Math.sign(c) * Math.abs(c) ** e * deep * grow];
  });
  const button = kit.lathe([[0, 0.006], [0.005, 0.0045], [0.0072, 0]], { segments: 7, bevel: 0 });
  return [
    kit.tube(hem, 0.0028, { radial: 4, closed: true }), kit.place(kit.lathe([[0, 0.008], [0.007, 0.006], [0.0115, 0.001], [0.0115, 0]], { segments: 12, bevel: 0 }), { at: [0, S + 0.006, 0.11], rotate: [80, 0, 0], scale: [1, 1, 1.25] }),
    ...[0, 1, 2].map((i) => kit.place(button, { at: [0, S - CAPE.low - 0.02 - i * 0.034, 0.108 - i * 0.006], rotate: [90, 0, 0] })),
  ];
}
/** Manschette aus Leinen, sie schaut unter dem Ärmel hervor */
export const cuffs = (kit: Kit): BufferGeometry[] => [-1, 1].map((s) => {
  const from: V3 = [s * 0.112, TABLE.top + 0.035, 0.194], to: V3 = [s * 0.089, TABLE.top + 0.034, 0.21], ring = kit.lathe([[0.02, 0], [0.0315, 0], [0.033, 0.004], [0.0315, 0.018], [0.022, 0.019]], { segments: 12, bevel: 0 });
  return kit.place(ring, { at: from, up: [to[0] - from[0], to[1] - from[1], to[2] - from[2]], scale: [1, 1, 0.92] });
});
export const costume = (kit: Kit, top: number) => { const { shoulder: S } = heights(top), { cloth, trim } = collar(kit, S); return { cloth, linen: [jabot(kit, S), ...cuffs(kit)], silver: [trim, ...silver(kit, S)] }; };
