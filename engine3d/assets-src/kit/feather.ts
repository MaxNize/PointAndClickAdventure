// Lesbare Federschrift auf kleinen Zetteln: Striche aus script.ts als flaches Band, Schauseite +Z, Fuß der Zeile auf `at`.
// Einbinden: import { feather } from "../kit/feather.ts" (kein Teil von `kit`).
import type { BufferGeometry } from "three";
import { script } from "./script.ts";
import type { V2, V3 } from "./solid.ts";
import type { Kit } from "./types.ts";

export type FeatherOptions = { /** Höhe von „x“ in Metern */ size: number; /** halbe Strichbreite */ wide: number; seed: string; align?: "left" | "center"; /** Wie unruhig die Hand ist */ hand?: number; narrow?: number };
/** Eine Zeile, in der Mitte jedes Strichs drückt die Feder stärker auf */
export const feather = (kit: Kit, text: string, at: V2, { size, wide, seed, align = "left", hand = 0.09, narrow = 1 }: FeatherOptions): BufferGeometry[] =>
  script(text, at, { size, hand, slant: 0.2, align, narrow, random: kit.rng(seed) }).strokes.map((line) => kit.place(
    kit.tube(line.map(([x, y]): V3 => [x, y, 0]), wide, { radial: 4, bend: 0, taper: (t) => (line.length < 3 ? 2.3 : 0.65 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08))) }), { scale: [1, 1, 0.2] }));
