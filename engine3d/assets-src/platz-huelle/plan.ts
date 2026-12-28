// Maße des Platzes am Incendium, raumlokal in Metern: x nach rechts, z 0 an der Brüstung, nach vorn zur Ringmauer, dahinter Mulde und Stein.
import type { V2, V3 } from "../kit/solid.ts";

/** Breite der Fläche, Mitte, Ringmauer im Rücken der Klasse */
export const WIDTH = 40, MID = 20, RING_Z = 15;
/** Brüstung: von, bis, Vorderkante, Tiefe, Höhe */
export const RAIL = { from: 15.6, to: 27.2, z: 0.62, deep: 0.5, tall: 0.78 } as const;
/**
 * Der Stein. Sein Fuß liegt 25 m vor der Klasse (z 2). Der Umriss ist so breit und hoch wie der Stein des Vorplatzes, in die Tiefe ist er
 * flacher, denn die Kamera sieht nur 60 m weit. Die Mitte liegt über dem Boden: Er wölbt sich über die Mulde, und oben endet er erst weit über dem Bild.
 */
export const STONE = { at: [MID, 13, -36.8] as V3, half: [61.6, 53, 14] as V3 } as const;
/** Bogen links neben der Brüstung: der Weg zurück zur Akademie. Mitte und halbe Breite */
export const EXIT = { x: 12.6, z: 0.5, half: 1.05, side: 1.5, tall: 3.9 } as const;
/** Joch der Ringmauer: Mitte am Boden, Richtungen quer (u, nach rechts) und nach innen (w), halbe Breite, Zahl der stehenden Geschosse */
export type Bay = { mid: V3; u: V2; w: V2; side: number; stand: number; wing: boolean };
/** Eckpunkte von links nach rechts, von innen gesehen */
const chain = (joints: readonly V2[], stand: readonly number[], wing: boolean): Bay[] => joints.slice(1).map((b, i) => {
  const a = joints[i]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]), u: V2 = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  return { mid: [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], u, w: [-u[1], u[0]], side: long / 2, stand: stand[i]!, wing };
});
/** Linker Flügel, von der Mauer im Rücken der Klasse bis kurz vor den Stein. Rechts liegt er gespiegelt. */
const FLANK: readonly V2[] = [[-8.5, 9.7], [-6.6, 6.1], [-5, 1.5], [-3.2, -3.1], [-0.9, -7.4], [2, -11.3], [5.2, -15], [8.6, -18.5]];
const REAR: readonly V2[] = Array.from({ length: 10 }, (_, j) => { const a = (j - 4.5) * 0.083; return [MID - Math.sin(a) * 78, RING_Z + (Math.cos(a) - 1) * 78]; });
/** Links stehen drei Geschosse, rechts ist der Ring zum Stein hin abgetragen, wie man es aus der Ferne sieht. */
export const LEFT = chain(FLANK, [3, 3, 3, 3, 3, 3, 2.55], true);
export const RIGHT = chain(FLANK.map(([x, z]): V2 => [2 * MID - x, z]).reverse(), [1.35, 2, 2.45, 3, 3, 3, 3], true);
/** Mauer im Rücken der Klasse, in der Mitte das Tor */
export const BACK = chain(REAR, [3, 2.45, 3, 2.7, 2, 2, 1.4, 2, 1.2], false);
export const GATE = BACK[4]!;
/** Stelle in einem Joch: quer, Höhe, nach innen */
export const inBay = ({ mid, u, w }: Bay, a: number, y: number, b: number): V3 => [mid[0] + u[0] * a + w[0] * b, y, mid[2] + u[1] * a + w[1] * b];
/** Krone des ersten Geschosses: Dort stehen die zwei fernen Wachen in einem Bogen, wie man sie aus der Ferne sieht. */
export const CROWN = 9.6;
/** Feuerschalen mit je einer Wache, links nah, links fern, rechts nah, rechts fern */
export const POSTS: readonly { fire: V3; guard: V3 }[] = [
  { fire: [15.05, 0, 0.1], guard: [14.5, 0, 0.8] }, { fire: inBay(LEFT[6]!, 0.95, CROWN, -0.5), guard: inBay(LEFT[6]!, -0.25, CROWN, -0.55) },
  { fire: [27.8, 0, -0.9], guard: [28.8, 0, -0.5] }, { fire: inBay(RIGHT[1]!, -0.95, CROWN, -0.5), guard: inBay(RIGHT[1]!, 0.25, CROWN, -0.55) },
];
/** Feuerschalen ohne Wache: im Rücken der Klasse, zwischen den Bögen der Ringmauer */
export const HEARTHS: readonly V3[] = [[16.6, 0, 12.6], [23.4, 0, 12.6], [10.2, 0, 11.9], [29.8, 0, 11.9]];
/** Die Wache am Tor. Sie steht mit dem Rücken zur Mauer. */
export const GATEKEEPER: V3 = [17.4, 0, 13.1];
/** Fackel tief im Tor, sie macht den Gang dahinter sichtbar */
export const TORCH: V3 = [21.7, 2.5, 19.4];
/** Richtung zur Sonne. Sie steht hinter dem Stein, 49° hoch: Sein Schatten endet auf der Mauer im Rücken der Klasse rund 8 m über dem Boden. */
export const SUN: V3 = [0, 0.755, -0.656];
/**
 * Der Mond der letzten Szene scheint rund 32° steil durch einen zerbrochenen Bogen (platz-mondbogen) und legt dessen Form auf den Boden.
 * Er steht links hinter der Kamera, sonst läge der Schatten der Figur unsichtbar hinter ihr. Mitte des Bogens, halbe Größe des Mauerstücks darum und Ort des Mondes.
 */
export const MOON = { bow: [11.57, 10.15, 18] as V3, reach: 2.2, lamp: [4.64, 18.2, 30] as V3, target: [20.3, 0, 2.9] as V3 } as const;
/** Wo der Atem der Frierenden steht: Mund von Fides, Audacia, Regina, Honor und Gutta. Vita hat keinen. */
export const BREATH = { fides: [16, 1.4, 1.87], audacia: [17.4, 1.4, 1.87], regina: [20.94, 1.33, 1.88], honor: [22.4, 1.4, 1.87], gutta: [24.4, 1.5, 2.6] } as const satisfies Record<string, V3>;
/** Wohin er geht, wenn nicht zum Stein: Gutta steht quer, Regina wendet sich beim Gebet zu Vita. */
export const BREATH_WAY: Partial<Record<keyof typeof BREATH, V3>> = { gutta: [-1, -0.2, 0], regina: [-0.55, -0.15, -0.85] };
/** Der Atem der beiden Kinder, sie sehen einander an. */
export const CHILD_BREATH = { "kind-1": [14.45, 1, 2.6], "kind-2": [14.95, 1, 2.6] } as const satisfies Record<string, V3>;
export const clamp = (t: number, a = 0, b = 1) => Math.min(b, Math.max(a, t));
export const smooth = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
