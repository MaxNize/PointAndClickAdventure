// Offenes Zeitspiel, wie es das Bild liest (FA-E-63, FA-E-64), und seine Wertungen als Ereignis. Der Ablauf steht in session.ts.
import type { Beat } from "./beat.ts";

/** Offenes Zeitspiel in `GameState.timing`. Alles sind Getter auf den laufenden Stand: jedes Bild neu lesen, nichts aufheben. */
export type OpenTiming = {
  readonly timing: string;
  readonly kind: "beat" | "call";
  /** ab 0 */
  readonly round: number;
  /** Welche Liste der Runde läuft. Nur in `play` wird gespielt und gewertet. */
  readonly phase: "before" | "play" | "solved" | "boiled";
  /** Eins mehr bei jedem Beginn und Neubeginn einer Runde, auch nach `recueTiming`, dort mit neuer Liste `beats`. `at` beginnt dann wieder bei 0. */
  readonly run: number;
  /** ms seit diesem Beginn, steht außerhalb von `play` */
  readonly at: number;
  /** Fehler seit dem letzten Überkochen, eine geschaffte Runde setzt sie auf 0 */
  readonly faults: number;
  readonly easy: boolean;
  /** Takt. `pass`: Durchgänge seit Rundenbeginn als Kommazahl, `beats`: alle Schläge der Runde samt Zuhören */
  readonly beat?: { readonly pass: number; readonly beats: readonly Beat[] } | undefined;
  /** Rufen. `wrong`: Die Figur macht es gerade falsch, `shownAt`: ab wann man es sieht, auf derselben Uhr wie `at` */
  readonly call?: { readonly act: string; readonly wrong: boolean; readonly shownAt: number } | undefined;
};

/**
 * Eine Wertung, je Klick, Ruf oder Auslassung höchstens eine. `boiled` ist der Fehler, mit dem es überkocht (statt `miss`), `solved`:
 * Runde geschafft. `beat`: nur bei einem Treffer im Takt, Stelle in `OpenTiming.beat.beats`, ab 0 samt Zuhören
 */
export type TimingJudged = { timing: string; round: number; verdict: "hit" | "miss" | "boiled" | "solved"; beat?: number };
