// Atmen des Lichts und Schwanken der Figuren (FA-E-79), reine Rechnung aus der Zeit. Kein Zufall, kein Blitz. Grenzen, im Test geprüft:
// höchstens 4 % Helligkeit und 10 % je Sekunde, Verschiebung unter 1 cm je Sekunde.
type Wave = readonly [part: number, seconds: number, phase: number];
const swing = (t: number, waves: readonly Wave[]) => waves.reduce((sum, [part, seconds, phase]) => sum + part * Math.sin((t / seconds) * 2 * Math.PI + phase), 0);

/** Zwei überlagerte Wellen, zusammen höchstens 2 % heller oder dunkler */
const LIGHT: readonly Wave[] = [[0.012, 5.7, 0], [0.008, 8.9, 1.3]];
/** Meter an der Wand. Die Kulisse hängt weiter hinten und bewegt sich weniger, so lösen sich die Ebenen voneinander. */
const SWAY = {
  figures: { x: [[0.004, 7.3, 0.4], [0.002, 10.7, 2.1]], y: [[0.0008, 9.1, 0]] },
  set: { x: [[0.0025, 10.3, 3.6]], y: [[0.0005, 11, 1]] },
} as const satisfies Record<string, Record<"x" | "y", readonly Wave[]>>;

export type Stir = { light: number; figures: [x: number, y: number]; set: [x: number, y: number] };

/** `quiet`: „Bewegung verringern“ oder `still` in den Daten, dann steht alles. */
export function stirAt(t: number, quiet: boolean): Stir {
  if (quiet) return { light: 1, figures: [0, 0], set: [0, 0] };
  const { figures, set } = SWAY;
  return { light: 1 + swing(t, LIGHT), figures: [swing(t, figures.x), swing(t, figures.y)], set: [swing(t, set.x), swing(t, set.y)] };
}
