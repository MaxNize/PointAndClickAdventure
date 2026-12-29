// Regeln für „Zuschauen und rufen“ (FA-E-64): Eine Figur macht erst alles richtig, dann einen Fehler. Ab dann läuft eine Frist
// für den passenden Ruf. Ohne Uhr und ohne Laufzeit, Zeiten in ms ab Rundenbeginn. Fehler zählt `addFault` in beat.ts.
import { LATE_MS, type Verdict } from "./beat.ts";

/** `call`: der passende Ruf. `leadMs`: so lange ist zuerst alles richtig. `showMs`: Übergang, bis der Fehler zu sehen ist */
export type CallRound = { readonly call: string; readonly leadMs: number; readonly showMs: number };
/**
 * `deadlineMs`: Frist, ab der Fehler zu sehen ist. Nach einem falschen oder verpassten Ruf bleibt er noch `stayMs`, dann ist
 * `againMs` lang alles richtig, dann kommt derselbe Fehler mit voller Frist.
 */
export type CallRules = { readonly deadlineMs: number; readonly stayMs: number; readonly againMs: number };

export type CallJudge = {
  /** Ruf zum Zeitpunkt `atMs`. Bevor der Fehler zu sehen ist, zählt keiner. `miss` ist genau ein neuer Fehler. */
  call(name: string, atMs: number): Verdict;
  /** Die Zeit bis hierhin ist vorbei. Zurück kommt, wie viele Fristen neu verstrichen sind. Endlose Zeit zählt nicht. */
  pass(nowMs: number): number;
  /** Macht die Figur es zum Zeitpunkt `atMs` falsch? Der Übergang zählt mit, damit das Bild rechtzeitig dort ist. */
  wrong(atMs: number): boolean;
  /** Ab wann der Fehler zu sehen ist: der laufende oder der nächste */
  readonly shownAt: number;
  /** Der passende Ruf kam rechtzeitig. */
  readonly done: boolean;
};

export function createCallJudge({ call: right, leadMs, showMs }: CallRound, { deadlineMs, stayMs, againMs }: CallRules): CallJudge {
  let shownAt = leadMs + showMs, stays = -Infinity, done = false;
  /** Von hier an läuft alles noch einmal, gerechnet vom Fehler und nicht vom Bild, das ihn bemerkt. */
  const again = (at: number) => { stays = at + stayMs; shownAt = stays + showMs + againMs + showMs; };
  const due = () => shownAt + deadlineMs;
  return {
    get shownAt() { return shownAt; },
    get done() { return done; },
    call(name, atMs) {
      if (done || atMs < shownAt) return "ignored";
      if (atMs <= due() && name === right) { done = true; return "hit"; }
      again(Math.min(atMs, due()));
      return "miss";
    },
    pass(nowMs) {
      // Ohne diese Abfrage liefe die Schleife beim Vorspulen endlos.
      if (nowMs === Infinity) return 0;
      let missed = 0;
      for (; !done && nowMs > due() + LATE_MS; missed++) again(due());
      return missed;
    },
    wrong: (atMs) => !done && (atMs < stays || atMs >= shownAt - showMs),
  };
}

/** Nach einer Unterbrechung: `againMs` lang alles richtig, dann derselbe Fehler mit voller Frist. */
export const recueCall = (round: CallRound, { againMs }: CallRules): CallRound => ({ ...round, leadMs: againMs });
