// Maße des Platzes am Incendium, raumlokal in Metern: x nach rechts, z 0 an der Brüstung, nach vorn zur Ringmauer, dahinter Mulde und Stein.
import type { V3 } from "../kit/solid.ts";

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
/** Feuerschalen mit je einer Wache, links nah, links fern, rechts nah, rechts fern */
export const POSTS: readonly { fire: V3; guard: V3 }[] = [
  { fire: [15.05, 0, 0.1], guard: [14.5, 0, 0.8] }, { fire: [7.4, 0, -13.6], guard: [8.4, 0, -13.2] },
  { fire: [27.8, 0, -0.9], guard: [28.8, 0, -0.5] }, { fire: [32.6, 0, -13.6], guard: [31.6, 0, -13.2] },
];
/** Feuerschalen ohne Wache: im Rücken der Klasse, zwischen den Bögen der Ringmauer */
export const HEARTHS: readonly V3[] = [[16.6, 0, 12.6], [23.4, 0, 12.6], [10.2, 0, 11.9], [29.8, 0, 11.9]];
/** Die Wache am Tor. Sie steht mit dem Rücken zur Mauer. */
export const GATEKEEPER: V3 = [17.4, 0, 13.1];
/** Fackel tief im Tor, sie macht den Gang dahinter sichtbar */
export const TORCH: V3 = [21.7, 2.5, 19.4];
/** Wo der Atem der Frierenden steht: Mund von Fides, Audacia, Regina, Honor und Gutta. Vita hat keinen. */
export const BREATH = { fides: [16, 1.4, 1.87], audacia: [17.4, 1.4, 1.87], regina: [20.94, 1.33, 1.88], honor: [22.4, 1.4, 1.87], gutta: [24.4, 1.5, 2.6] } as const satisfies Record<string, V3>;
/** Wohin er geht, wenn nicht zum Stein: Gutta steht quer, Regina wendet sich beim Gebet zu Vita. */
export const BREATH_WAY: Partial<Record<keyof typeof BREATH, V3>> = { gutta: [-1, -0.2, 0], regina: [-0.55, -0.15, -0.85] };
/** Der Atem der beiden Kinder, sie sehen einander an. */
export const CHILD_BREATH = { "kind-1": [14.45, 1, 2.6], "kind-2": [14.95, 1, 2.6] } as const satisfies Record<string, V3>;
export const clamp = (t: number, a = 0, b = 1) => Math.min(b, Math.max(a, t));
export const smooth = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
