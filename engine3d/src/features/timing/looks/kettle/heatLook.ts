// Was der Sud bei welcher Hitze zeigt (FA-E-66), ohne Szene. Das Zeichen ist der Ring am Rand: Er ist genau dann geschlossen, wenn die Hitze
// passt. Zu kalt hat er Lücken, zu heiß löst er sich und die Perlen wandern zur Mitte. Gerechnet wird in Anteilen von `max`.
import type { OpenHeat } from "@engine/core/timing/types.ts";
import { MathUtils } from "three";

const { smoothstep, clamp } = MathUtils;
/** Alles 0 bis 1. `still`: Der Sud liegt ruhig und leuchtet, `roll`: große Blasen, `foam`: Schaum steigt als Warnung */
export type HeatLook = { ring: number; still: number; pearls: number; roll: number; foam: number; steam: number };
/** So nah am Bereich beginnt sich der Ring zu schließen, so schnell löst er sich darüber */
const NEAR = 0.2, GONE = 0.1;
/** Außerhalb des Bereichs fehlt immer ein deutliches Stück. */
const MOST = 0.7;
/** Von hier an wallt der Sud mehr, als er perlt. */
const ROLLING = 0.5;

export function heatLook({ heat, band, fits, max }: Pick<OpenHeat, "heat" | "band" | "fits" | "max">, warn: number): HeatLook {
  const h = heat / max, from = band.from / max, to = band.to / max, off = h < from ? (from - h) / NEAR : (h - to) / GONE;
  return {
    ring: fits ? 1 : MOST * clamp(1 - off, 0, 1), still: fits ? 1 : 0, pearls: h > to ? 0.25 + 0.75 * smoothstep(h, to, to + 0.14) : 0,
    roll: smoothstep(h, Math.min(0.78, Math.max(0.6, to)), 0.8), foam: smoothstep(h, warn, 1), steam: 0.1 + 0.35 * smoothstep(h, 0.2, 0.85),
  };
}
/** Marke für den Klang, solange der Sud heißer ist, als es passt */
export function boilMark(heat: OpenHeat, warn: number): "perlt" | "wallt" | undefined {
  const { pearls, roll } = heatLook(heat, warn);
  return roll > ROLLING ? "wallt" : pearls > 0 ? "perlt" : undefined;
}
