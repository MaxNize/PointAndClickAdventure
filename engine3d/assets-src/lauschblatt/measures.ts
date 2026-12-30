// Maße des Heftblatts und seiner drei gerissenen Streifen in Metern (FA-E-62). Das Modell und die Tests rechnen beide damit, dieselben Zahlen
// stehen in world3d/krankenfluegel/szenen.json. Ursprung ist die Mitte der Fläche, auf der Streifen liegen.

/** Fläche, auf der Streifen liegen dürfen, und die Plätze darauf. In der Säule ist links und rechts der Streifen Platz für Nummer und Bettreihe. */
export const MAT = { wide: 0.38, deep: 0.11 } as const;
export const COLUMN = { foot: 0.051, empty: 0.021, wide: 0.149 } as const;
/** Das lose Blatt auf dem Heft: Oberkante und Unterkante (z) und Breite. Unten reicht es aus dem Bild. */
export const SHEET = { top: -0.058, foot: 0.094, wide: 0.16 } as const;
/** So hoch liegt das Blatt höchstens, knapp unter den Streifen (`TOP` in boards/motion.ts) */
export const FLAT = 0.0039;

/** Die Zeilen des Blatts von oben nach unten: Nummern der Betten, zu denen jemand spricht. Im Zimmer stehen sechs. */
export const ROWS = [1, 3, 4, 6] as const;
export const BEDS = 6;
/** Mitte der Zeile `i` (z) */
export const rowAt = (i: number): number => COLUMN.foot - COLUMN.empty * (ROWS.length - i - 0.5);

export type Strip = { words: readonly string[]; wide: number };
export const STRIPS = {
  "satz-a": { words: ["Ich lese die Seite zu Ende, und dann merke", "ich, dass nichts passiert ist. Nur Wörter."], wide: 0.104 },
  "satz-b": { words: ["Meine Schwester war hier und hat geweint,", "und ich wusste, jetzt müsste ich ..."], wide: 0.103 },
  "satz-c": { words: ["Müde. Müde bin ich.", "Müde."], wide: 0.056 },
} as const satisfies Record<string, Strip>;
export type StripId = keyof typeof STRIPS;

/** Handschrift auf den Streifen: Höhe von „x“. Große Buchstaben sind 1,65-mal so hoch, in Full HD mindestens 22 Bildpunkte. */
export const HAND = { size: 0.0032, narrow: 0.78, slant: 0.2 } as const;
/** So viel Papier bleibt links und rechts der Schrift mindestens frei, gerissen wird höchstens `TORN` tief */
export const MARGIN = 0.0032, TORN = 0.0022;

/** Umriss für den Schatten: zwei liegende Strecken */
export const outlineOf = (wide: number): readonly (readonly [number, number, number, number, number])[] => {
  const r = 0.0058, x = Math.round((wide / 2 - r) * 1e4) / 1e4;
  return [0.0042, -0.0042].map((y) => [-x, y, x, y, r] as const);
};
