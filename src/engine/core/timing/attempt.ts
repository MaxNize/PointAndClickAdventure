// Ein Versuch an einer Runde, für Takt und Rufen mit derselben Schnittstelle (FA-E-63, FA-E-64), Brauen (FA-E-66) steht in brew.ts. Die Regeln stehen in beat.ts und call.ts,
// den Ablauf darum führt session.ts. Zeiten in ms ab Beginn des Versuchs.
import type { BeatTiming, CallTiming, Effect } from "../schema/index.ts";
import { createBeatJudge, passMs, planBeats, recueBeats, type Beat, type Verdict } from "./beat.ts";
import { createCallJudge, recueCall } from "./call.ts";
import type { OpenTiming } from "./types.ts";

export type Attempt = {
  readonly done: boolean;
  /** Schlag oder, mit `name`, ein Ruf oder eine Zutat zum Zeitpunkt `atMs` */
  press(atMs: number, name?: string): Verdict;
  /** Wie viele Schläge oder Fristen bis hierhin neu verpasst sind */
  pass(nowMs: number): number;
  /** Was das Bild zur Art des Spiels liest */
  look(nowMs: number): Pick<OpenTiming, "beat" | "call" | "heat">;
  /** Der nächste Schlag, Stelle in `beats` */
  nearest?(atMs: number): number;
  /** Neuer Versuch nach einer Unterbrechung bei `nowMs`. Ohne ihn kostet eine Unterbrechung ohnehin nichts. */
  recue?(nowMs: number): Attempt;
  /** Höchsthitze erreicht, es kocht über */
  readonly over?: boolean;
  /** Was der letzte `pass` nach dem Ende der Runde übrig ließ (ms) */
  readonly spare?: number;
  /** Liste statt eines Fehlers, wenn die Zutat zu früh kommt */
  early?(item: string): readonly Effect[] | undefined;
  flame?(to: number): void;
  /** Ab jetzt ohne Zeitdruck */
  relax?(): void;
};

const nearestOf = (beats: readonly Beat[], atMs: number) =>
  beats.reduce((best, { at }, i) => (Math.abs(at - atMs) < Math.abs(beats[best]!.at - atMs) ? i : best), 0);

function beatAttempt(def: BeatTiming, round: BeatTiming["rounds"][number], easy: boolean): Attempt {
  const rules = easy ? def.easy : { windowMs: def.windowMs, pace: 1 };
  const judge = createBeatJudge(round, rules), { beats } = planBeats(round, rules.pace), turnMs = passMs(round, rules.pace);
  return {
    get done() { return judge.done; },
    press: (atMs) => judge.press(atMs),
    pass: (nowMs) => judge.pass(nowMs),
    look: (nowMs) => ({ beat: { pass: nowMs / turnMs, beats } }),
    nearest: (atMs) => nearestOf(beats, atMs),
    recue: (nowMs) => beatAttempt(def, { ...round, ...recueBeats(round, rules.pace, nowMs) }, easy),
  };
}

function callAttempt(def: CallTiming, round: CallTiming["rounds"][number], easy: boolean): Attempt {
  const rules = { deadlineMs: easy ? def.easy.deadlineMs : def.deadlineMs, stayMs: def.stayMs, againMs: def.againMs }, judge = createCallJudge(round, rules);
  return {
    get done() { return judge.done; },
    press: (atMs, name = "") => judge.call(name, atMs),
    pass: (nowMs) => judge.pass(nowMs),
    look: (nowMs) => ({ call: { act: round.act, wrong: judge.wrong(nowMs), shownAt: judge.shownAt } }),
    recue: () => callAttempt(def, { ...round, ...recueCall(round, rules) }, easy),
  };
}

/** `round` ab 0 */
export const createAttempt = (def: BeatTiming | CallTiming, round: number, easy: boolean): Attempt =>
  (def.kind === "beat" ? beatAttempt(def, def.rounds[round]!, easy) : callAttempt(def, def.rounds[round]!, easy));
