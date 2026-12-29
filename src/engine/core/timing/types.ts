// Offenes Zeitspiel, wie es das Bild liest (FA-E-63, FA-E-64, FA-E-66), und seine Wertungen als Ereignis. Der Ablauf steht in session.ts.
import type { Beat } from "./beat.ts";
import type { Band } from "./heat.ts";

/** Offenes Zeitspiel in `GameState.timing`. Alles sind Getter auf den laufenden Stand: jedes Bild neu lesen, nichts aufheben. */
export type OpenTiming = {
  readonly timing: string;
  readonly kind: "beat" | "call" | "heat";
  /** ab 0 */
  readonly round: number;
  /** Welche Liste der Runde läuft. Nur in `play` wird gespielt und gewertet. */
  readonly phase: "before" | "play" | "solved" | "boiled";
  /** Eins mehr bei jedem Beginn und Neubeginn einer Runde, auch nach `recueTiming` (nicht beim Brauen), dort mit neuer Liste `beats`. `at` beginnt dann wieder bei 0. */
  readonly run: number;
  /** ms seit diesem Beginn, steht außerhalb von `play` */
  readonly at: number;
  /** Fehler seit dem letzten Überkochen, eine geschaffte Runde setzt sie auf 0, außer beim Brauen */
  readonly faults: number;
  readonly easy: boolean;
  /** Takt. `pass`: Durchgänge seit Rundenbeginn als Kommazahl, `beats`: alle Schläge der Runde samt Zuhören */
  readonly beat?: { readonly pass: number; readonly beats: readonly Beat[] } | undefined;
  /** Rufen. `wrong`: Die Figur macht es gerade falsch, `shownAt`: ab wann man es sieht, auf derselben Uhr wie `at` */
  readonly call?: { readonly act: string; readonly wrong: boolean; readonly shownAt: number } | undefined;
  /** Brauen. Alles gilt für die laufende Runde. */
  readonly heat?: OpenHeat | undefined;
};

export type OpenHeat = {
  /** Hitze ab 0, bei `max` kocht es über */
  readonly heat: number;
  readonly max: number;
  /** Der Bereich, der gerade passt, `fits`: Die Hitze liegt darin. */
  readonly band: Band;
  readonly fits: boolean;
  /** Stufe ab 0 von `flames` Stufen */
  readonly flame: number;
  readonly flames: number;
  /** Wie weit die Flamme gerade neben ihrer Stufe liegt */
  readonly sway: number;
  /** Ohne Zeitdruck (FA-E-85) */
  readonly calm: boolean;
  /** Zutat, die gerade zieht. `left` sinkt von 1 auf 0. */
  readonly pulls: { readonly item: string; readonly left: number } | undefined;
  /** Nimmt der Kessel jetzt eine Zutat an? Nie in einer Runde ohne Zutat. */
  readonly ready: boolean;
  /** Zutaten, die schon drin sind, auch die ziehende */
  readonly used: readonly string[];
};

/**
 * Eine Wertung, je Klick, Ruf oder Auslassung höchstens eine. `boiled` ist der Fehler, mit dem es überkocht (statt `miss`), `solved`:
 * Runde geschafft. `beat`: nur bei einem Treffer im Takt, Stelle in `OpenTiming.beat.beats`, ab 0 samt Zuhören.
 * `item`: beim Brauen die Zutat, um die es geht. Kocht es durch Hitze über, fehlt sie. Ein `hit` nimmt sie an, `solved` kommt, wenn sie gezogen hat.
 */
export type TimingJudged = { timing: string; round: number; verdict: "hit" | "miss" | "boiled" | "solved"; beat?: number; item?: string };
