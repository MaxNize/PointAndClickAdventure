// Maße des aufgeschlagenen Notizbuchs und seiner sechs Streifen in Metern (FA-E-62). Das Modell und die Tests rechnen beide damit, dieselben
// Zahlen stehen in world3d/zimmer/szenen.json. Ursprung ist die Mitte der rechten Seite: Dort liegen die Plätze.
import type { V2 } from "../kit/solid.ts";

/** Fläche, auf der Streifen liegen dürfen, und die Plätze darauf */
export const MAT = { wide: 0.36, deep: 0.222 } as const;
export const COLUMN = { foot: 0.094, empty: 0.032, wide: 0.104 } as const;
/** Eine Seite. Die Falz liegt links neben den Plätzen, die linke Seite trägt lose Streifen, rechts tut das ein Stapel Papier. */
export const PAGE = { wide: 0.116, high: 0.212 } as const;
/** So hoch liegen Seiten und Stapel höchstens, knapp unter den Streifen (`TOP` in boards/motion.ts) */
export const FLAT = 0.0039;

/** Höhe der Töne über dem tiefsten, im selben Verhältnis wie an der Wand */
export const LEVELS = { tief: 0, hoch: 0.667, höher: 1 } as const;
export type Tone = keyof typeof LEVELS;
/** Was auf einem Streifen steht. Die Töne stehen als Striche über den Wörtern, im Brett in Klammern dahinter. */
export type Strip = { words: readonly string[]; tune?: readonly Tone[]; wide: number };
export const STRIPS = {
  nacht: { words: ["Ich gehe heute Nacht"], tune: ["tief", "hoch", "tief"], wide: 0.1 },
  zurueck: { words: ["Vielleicht kommt", "es zurück."], wide: 0.086 },
  glauben: { words: ["wenn sie glauben,"], tune: ["tief", "tief", "hoch"], wide: 0.09 },
  waechter: { words: ["Die Wächter reden,"], tune: ["hoch", "tief", "höher"], wide: 0.096 },
  hin: { words: ["noch einmal hin."], wide: 0.084 },
  allein: { words: ["allein zu sein."], tune: ["höher", "hoch", "tief"], wide: 0.08 },
} as const satisfies Record<string, Strip>;
export type StripId = keyof typeof STRIPS;

/** Handschrift auf den Streifen: Höhe von „x“, so wird sie in Full HD rund 28 Bildpunkte hoch. */
export const HAND = { size: 0.0046, narrow: 0.86, slant: 0.2 } as const;
/** So viel Papier bleibt links und rechts der Schrift mindestens frei */
export const MARGIN = 0.004;

/** Umriss für den Schatten: zwei liegende Strecken */
export const outlineOf = (wide: number): readonly (readonly [number, number, number, number, number])[] => {
  const r = 0.0085, x = Math.round((wide / 2 - r) * 1e4) / 1e4;
  return [0.0062, -0.0062].map((y) => [-x, y, x, y, r] as const);
};
/** Drei Striche auf ihren Höhen, dazwischen eine feine Linie: So notiert er Lieder, und so steht das Summen an der Wand. */
export function neume(tune: readonly Tone[], { step, high, long, rise = 0.12 }: { step: number; high: number; long: number; rise?: number }): { strokes: V2[][]; links: V2[][] } {
  const at = tune.map((tone, i): V2 => [i * step, LEVELS[tone] * high]);
  const strokes = at.map(([x, y]): V2[] => [[x - long / 2, y - (long * rise) / 2], [x, y + long * rise * 0.2], [x + long / 2, y + (long * rise) / 2]]);
  return { strokes, links: strokes.slice(1).map((next, i): V2[] => [strokes[i]!.at(-1)!, next[0]!]) };
}
