// Gebälk über der Bilderleiste: Architrav, Fries mit Triglyphen und Scheiben, Gesims mit Dielenköpfen. Läuft auch über den Gurtbogen.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2 } from "../kit/solid.ts";
import { clamp, collar, disc, long, own } from "./bau.ts";
import { ARCH, D, ENTABLATURE as E, H, RAIL, X0, X1 } from "./masse.ts";
import { against, moulding, type Side } from "./relief.ts";

export const RAIL_PROFILE: V2[] = [[RAIL, 0], [RAIL, 0.03], [RAIL + 0.02, 0.036], [RAIL + 0.045, 0.058], [RAIL + 0.07, 0.062], [RAIL + 0.08, 0.05], [RAIL + 0.08, 0]];
const F = 0.012;
const ORDER: V2[] = [[E.bottom, F], [3.945, F], [3.947, 0.02], [4.012, 0.02], [4.018, 0.032], [4.044, 0.036], [E.frieze, F], [E.cornice, F], [4.428, 0.03], [4.452, 0.036], [4.47, 0.058], [4.522, 0.062], [4.528, 0.13], [4.59, 0.134], [4.606, 0.144], [4.66, 0.164], [4.7, E.out], [H + 0.01, E.out]];
/** Gesims allein, für den Gurtbogen */
const CORNICE = ORDER.slice(7);

/** Achsen der Triglyphen: über jedem Pilaster eine, dazwischen zwei. */
export function axes(stops: readonly number[], step = 0.73): number[] {
  return [...new Set(stops.flatMap((a, i) => { const b = stops[i + 1]; if (b === undefined) return [a]; const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n }, (_, k) => a + ((b - a) * k) / n); }))];
}

/** Stuck: dunkel verrußt, vorstehende Kanten etwas heller. */
const stucco = (kit: Kit, g: BufferGeometry, tone: number, dirt: number) => own(kit.paint(kit.paint(g, { tone, dirt }), { dirt: dirt * 0.6, wear: 0.15, where: ([, , z]) => clamp((z - 0.03) * 12) }));

function triglyph(kit: Kit): BufferGeometry {
  const y0 = E.frieze, y1 = E.cornice, across: V2[] = [[-0.12, F], [-0.12, 0.026], [-0.1, 0.044], [-0.062, 0.044], [-0.041, 0.02], [-0.02, 0.044], [0.02, 0.044], [0.041, 0.02], [0.062, 0.044], [0.1, 0.044], [0.12, 0.026], [0.12, F]], n = across.length;
  const points = [y0, y1 - 0.05].flatMap((y) => across.flatMap(([x, z]) => [x, y, z])), index: number[] = [];
  for (let i = 0; i < n - 1; i++) index.push(i, i + 1, i + n + 1, i, i + n + 1, i + n);
  for (let i = 1; i < n - 1; i++) index.push(0, i + 1, i);
  const cap = kit.place(collar(0.24, 0.044, [[-0.05, 0], [-0.049, 0.007], [0, 0.007]]), { at: [0, y1, 0] });
  // Leiste mit Tropfen unter dem Band, von weitem ein Zahnschnitt
  const regula = kit.place(collar(0.24, 0.028, [[-0.026, 0], [0, 0]]), { at: [0, 4.014, 0] });
  return kit.merge(finish({ points, index }, { crease: 20 }), cap, regula);
}

/** Vorderwand: Triglyphen und Scheiben nur als flache Schrägen, damit man sie von draußen nicht sieht. */
const SOFT_GLYPH: V2[] = [[-0.12, F], [-0.098, F + 0.011], [-0.062, F + 0.011], [-0.041, F + 0.001], [-0.02, F + 0.011], [0.02, F + 0.011], [0.041, F + 0.001], [0.062, F + 0.011], [0.098, F + 0.011], [0.12, F]];
function softFrieze(kit: Kit): { glyph: BufferGeometry; plate: BufferGeometry } {
  const n = SOFT_GLYPH.length, index = SOFT_GLYPH.slice(1).flatMap((_, i) => [i, i + 1, i + n + 1, i, i + n + 1, i + n]);
  return { glyph: stucco(kit, finish({ points: [E.frieze + 0.02, E.cornice - 0.02].flatMap((y) => SOFT_GLYPH.flatMap(([x, z]) => [x, y, z])), index }, { crease: 15 }), -0.4, 0.4), plate: stucco(kit, kit.place(disc([[0, 0.022], [0.045, 0.008], [0.088, 0.018], [0.124, 0]], 10), { at: [0, (E.frieze + E.cornice) / 2, F] }), -0.4, 0.4) };
}

/** Gebälk einer Wand von a bis b. `marks` sind die Achsen der Triglyphen, dazwischen sitzt je eine Scheibe. */
export function entablature(kit: Kit, side: Side, a: number, b: number, marks: readonly number[]): BufferGeometry[] {
  const order = kit.paint(stucco(kit, long(kit, moulding(b - a, ORDER, 0.9)), -1, 0.75), { tone: -1, dirt: 1, where: ([, y, z]) => (z < F + 0.001 && y > E.frieze - 0.02 ? 1 : 0) });
  const glyph = stucco(kit, triglyph(kit), -0.8, 0.55), head = stucco(kit, kit.place(collar(0.22, 0.066, [[-0.018, 0], [0, 0]]), { at: [0, 4.528, 0.06] }), -0.9, 0.6), under = finish({ points: [-0.11, 4.51, 0.126, 0.11, 4.51, 0.126, 0.11, 4.51, 0.06, -0.11, 4.51, 0.06], index: [0, 2, 1, 0, 3, 2] });
  const plate = stucco(kit, kit.place(disc([[0, 0.03], [0.05, 0.008], [0.092, 0.022], [0.112, 0]], 10), { at: [0, (E.frieze + E.cornice) / 2 - 0.02, F] }), -0.8, 0.6);
  const block = kit.merge(head, stucco(kit, under, -1, 0.8));
  const put = (g: BufferGeometry, at: number) => against(kit, side, g, at), inside = marks.filter((m) => m > a + 0.1 && m < b - 0.1);
  return [put(order, (a + b) / 2), ...inside.flatMap((m, i) => { const next = inside[i + 1], half = next === undefined ? undefined : (m + next) / 2; return [put(glyph, m), put(block, m), ...(half === undefined ? [] : [put(plate, half), put(block, half)])]; })].map(own);
}
/** Dasselbe Gebälk für die Vorderwand, ohne Körper. */
export function softEntablature(kit: Kit, side: Side, a: number, b: number, marks: readonly number[]): BufferGeometry[] {
  const { glyph, plate } = softFrieze(kit), put = (g: BufferGeometry, at: number) => against(kit, side, g, at), inside = marks.filter((m) => m > a + 0.1 && m < b - 0.1);
  const order = kit.paint(stucco(kit, long(kit, moulding(b - a, ORDER, 0.9)), -1, 0.75), { tone: -1, dirt: 1, where: ([, y, z]) => (z < F + 0.001 && y > E.frieze - 0.02 ? 1 : 0) });
  return [put(order, (a + b) / 2), ...inside.flatMap((m, i) => [put(glyph, m), ...(inside[i + 1] === undefined ? [] : [put(plate, (m + inside[i + 1]) / 2)])])];
}

const Z = (list: readonly number[]) => axes(list);
export const FRONT_MARKS = Z([X0 + 0.19, X1 - 0.19]);
export const RUNS: readonly (readonly [Side, number, number, readonly number[]])[] = [
  ["hinten", X0, X1, Z([X0 + 0.19, X1 - 0.19])],
  ...(["links", "rechts"] as const).flatMap((s) => [[s, 0, ARCH.back, Z([0.19, 2.2, 4.34, 6.32])], [s, ARCH.front, D, Z([6.95, 10.4, 12.6, 14.82])]] as const),
];

/** Gesims über dem Gurtbogen, vorn und hinten. Der Schlussstein endet darunter. */
export const archCornice = (kit: Kit): BufferGeometry => stucco(kit, long(kit, moulding(X1 - X0, CORNICE.slice(1), 0.9)), -1, 0.75);
