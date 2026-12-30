// Regeln fürs Brauen (FA-E-66): Der Sud folgt träge seiner Flamme. Gerechnet wird in Millisekunden Spielzeit, das Ergebnis ist bei jeder Bildrate gleich.
import { LEAST_BAND } from "../schema/timingHeat.ts";

export type Band = { from: number; to: number };
export type HeatRules = {
  /** Ab dieser Hitze kocht es über */ max: number;
  /** So träge folgt der Sud (ms) */ tauMs: number;
  /** Zielhitze je Flammenstufe */ flames: readonly number[];
  /** So viel enger wird der Bereich je Fehler, an beiden Seiten */ tighter: number;
  easy: { wider: number; pace: number; sway: number };
  /** Schwanken, wenn niemand das Feuer hält */ sway: { amp: number; waves: readonly { ms: number; part: number; shift: number }[] };
};
/** `flame`: Stufe, `load`: was die letzte Zutat dem Sud an Hitze nimmt, negativ heizt sie nach */
export type Heat = { heat: number; flame: number; load: number };
/** `restless`: Niemand hält das Feuer. `mistakes`: Fehler von vorher, sie machen es schwerer. */
export type Mood = { easy: boolean; restless: boolean; mistakes: number };

/** Längstes Stück (ms), mit dem gerechnet wird */
const PIECE = 10;

/** Wie weit die Flamme gerade neben ihrer Stufe liegt, 0 bei ruhigem Feuer */
export function swayAt(ms: number, { sway: { amp, waves }, easy }: HeatRules, mood: Mood): number {
  if (!mood.restless) return 0;
  return amp * (mood.easy ? easy.sway : 1) * waves.reduce((sum, w) => sum + w.part * Math.sin((2 * Math.PI * ms) / w.ms + w.shift), 0);
}

/** Hitze nach `dtMs`, `atMs` ist die Zeit am Anfang */
export function stepHeat(h: Heat, atMs: number, dtMs: number, rules: HeatRules, mood: Mood): Heat {
  const count = Math.max(1, Math.ceil(dtMs / PIECE)), piece = dtMs / count, keep = Math.exp((-piece * (mood.easy ? rules.easy.pace : 1)) / rules.tauMs), base = rules.flames[h.flame]! - h.load;
  let { heat } = h;
  for (let i = 0; i < count; i++) {
    const goal = base + swayAt(atMs + (i + 0.5) * piece, rules, mood);
    heat = Math.max(0, goal + (heat - goal) * keep);
  }
  return { ...h, heat };
}

/** Der Bereich, der gerade gilt */
export function bandOf({ from, to }: Band, { tighter, easy }: HeatRules, mood: Mood): Band {
  const half = Math.max(LEAST_BAND, to - from - 2 * (mood.mistakes * tighter - (mood.easy ? easy.wider : 0))) / 2, middle = (from + to) / 2;
  return { from: middle - half, to: middle + half };
}
/** Passt die Hitze zur Zutat? Die Grenzen zählen dazu. */
export const judgeDrop = (heat: number, { from, to }: Band): "hit" | "miss" => (heat >= from && heat <= to ? "hit" : "miss");
export const boils = ({ heat }: Heat, { max }: Pick<HeatRules, "max">): boolean => heat >= max;
