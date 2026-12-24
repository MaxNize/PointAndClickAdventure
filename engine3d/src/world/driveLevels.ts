// Pegel der Drives (drives.ts): Rampe, Puls und Flackern eines Leuchtens, Stand einer Flüssigkeit. Reine Rechnung ohne Zustand.
import { flickerAt, pulseAt } from "./motions.ts";
import type { Drive } from "./schema.ts";

export type GlowDrive = Extract<Drive, { do: "glow" }>;
export type LiquidLevel = { fill: number; /** Anteil der zweiten Farbe */ mix: number; stir: number };

/** Weicher Anlauf und Auslauf einer Rampe von 0 bis 1 */
export const smooth = (x: number) => x * x * (3 - 2 * x);

/** Zieht eine Flüssigkeit um den Anteil `level` zu den Werten des Drives. */
export function pour(liquid: LiquidLevel | undefined, drive: Extract<Drive, { do: "liquid" }>, level: number) {
  if (liquid) for (const k of ["fill", "mix", "stir"] as const) liquid[k] += ((drive[k] ?? liquid[k]) - liquid[k]) * level;
}

/** Puls und Flackern zum Zeitpunkt `t` als Faktor */
export const swing = (d: GlowDrive, t: number, seed: number) => (d.pulse ? pulseAt(d.pulse, t, seed) : 1) * (d.flicker ? flickerAt(d.flicker, t, seed) : 1);
/** Leuchtstärke zwischen aus und an */
export function glowLevel(d: GlowDrive, level: number, t: number, seed: number) {
  return d.off + (d.on * swing(d, t, seed) - d.off) * level;
}
