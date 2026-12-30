// Grundformen der Häuser. Jede Funktion gibt geschlossene Körper zurück, die ein Haus zu einem einzigen verschmilzt: Im Gegenlicht sähe
// man sonst durch jede offene Rückseite den Himmel.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { FOOT } from "./plan.ts";

/** Kasten, `at` ist die Mitte der Unterseite */
export const box = (kit: Kit, [w, h, d]: V3, [x, y, z]: V3): BufferGeometry => kit.place(kit.bevelBox(w, h, d, { bevel: 0 }), { at: [x, y + h / 2, z] });
/** Umriss von vorn, durch das Haus gezogen. `side`: um 90 Grad gedreht, der First läuft dann quer */
const drawn = (kit: Kit, outline: V2[], depth: number, side: boolean): BufferGeometry => kit.place(kit.extrude(outline, { depth, bevel: 0, rim: 0, center: true }), side ? { rotate: [0, 90, 0] } : {});

export type Size = { w: number; d: number; eave: number; rise: number };
const LAP = 0.05;
/** Satteldach auf vier Wänden, First nach hinten oder quer */
export function saddle(kit: Kit, { w, d, eave, rise }: Size, side: boolean): BufferGeometry[] {
  const [x, deep] = side ? [d / 2, w] : [w / 2, d], top = eave + rise, fall = (rise / x) * LAP, t = 0.055;
  return [
    drawn(kit, [[-x, FOOT], [x, FOOT], [x, eave], [0, top], [-x, eave]], deep, side),
    drawn(kit, [[-x - LAP, eave - fall - 0.01], [0, top - 0.01], [x + LAP, eave - fall - 0.01], [x + LAP, eave - fall + t], [0, top + t], [-x - LAP, eave - fall + t]], deep + 2 * LAP, side),
  ];
}
/** Walmdach: an allen vier Seiten geneigt */
export function hipped(kit: Kit, { w, d, eave, rise }: Size): BufferGeometry[] {
  const ridge = Math.max(0.05, w - d * 0.9);
  return [box(kit, [w, eave - FOOT, d], [0, FOOT, 0]), kit.csg.hull([box(kit, [w + 2 * LAP, 0.03, d + 2 * LAP], [0, eave - 0.02, 0]), box(kit, [ridge, 0.03, 0.03], [0, eave + rise, 0])])];
}
/** Treppengiebel vor dem Satteldach */
export function stepped(kit: Kit, size: Size): BufferGeometry[] {
  const { w, d, eave, rise } = size, n = 4, right: V2[] = [];
  for (let i = 0; i < n; i++) { const half = (w / 2 + 0.03) * (1 - i / n) + 0.02, y = eave + (rise * (i + 1)) / n + 0.06; right.push([half, i ? eave + (rise * i) / n + 0.06 : FOOT], [half, y]); }
  const left = right.map(([x, y]): V2 => [-x, y]).reverse();
  return [...saddle(kit, size, false), kit.place(kit.extrude([...right, ...left], { depth: 0.1, bevel: 0, rim: 0, center: true }), { at: [0, 0, d / 2 + 0.02] })];
}
/** Schornstein mit Kranz. Er beginnt tief im Dach, damit er sicher mit dem Haus verschmilzt. */
export const chimney = (kit: Kit, x: number, z: number, from: number, to: number): BufferGeometry[] => [box(kit, [0.11, to - from, 0.11], [x, from, z]), box(kit, [0.15, 0.04, 0.15], [x, to - 0.03, z])];
/** Dachgaube nach vorn, ihr Rücken steckt im Dach */
export const dormer = (kit: Kit, x: number, y: number, z: number): BufferGeometry => kit.place(kit.extrude([[-0.1, -0.12], [0.1, -0.12], [0.1, 0.12], [0, 0.22], [-0.1, 0.12]], { depth: 0.34, bevel: 0, rim: 0 }), { at: [x, y, z - 0.34] });
/** Drehkörper aus Radius und Höhe, unten und oben geschlossen */
export const round = (kit: Kit, line: readonly V2[], [x, z]: V2, segments = 14): BufferGeometry => kit.place(kit.lathe([[0, line[0]![1]] as const, ...line, [0, line[line.length - 1]![1]] as const], { segments, bevel: 0 }), { at: [x, 0, z] });
/** Quadratischer Turm mit Kragen und steilem Helm */
export function towered(kit: Kit, w: number, h: number, roof: number, [x, z]: V2 = [0, 0], foot = FOOT): BufferGeometry[] {
  return [
    box(kit, [w, h - foot, w], [x, foot, z]), box(kit, [w + 0.1, 0.08, w + 0.1], [x, h - 0.2, z]),
    kit.csg.hull([box(kit, [w + 0.12, 0.04, w + 0.12], [x, h - 0.02, z]), box(kit, [w * 0.5, 0.02, w * 0.5], [x, h + roof * 0.42, z]), box(kit, [0.03, 0.02, 0.03], [x, h + roof, z])]),
  ];
}
