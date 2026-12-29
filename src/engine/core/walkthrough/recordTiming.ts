// Zeitspiele im Rekorder (FA-E-63, FA-E-64, FA-E-66): Ein ganzes Spiel wird ein Schritt `timing`, den playTiming.ts nachspielt. Wann genau jemand
// geklickt hat, steht nicht darin, nur wie oft welche Runde überkochte. Den Wechsel in die ruhige Fassung und das Zurücktreten vom Kessel
// schreibt recorder.ts als eigenen Schritt dahinter.
import { isHeld } from "../interaction/items/held.ts";
import type { Runtime } from "../runtime/runtime.ts";
import type { Effect, HeatTiming, Timing } from "../schema/index.ts";
import { evalCondition } from "../state/conditions.ts";
import { faultCount, firstOpenRound, timingSolvedFlag } from "../state/timings.ts";
import type { OpenTiming } from "../timing/types.ts";
import type { WalkthroughStep } from "./steps.ts";

/** Diese Befehle stecken im Schritt `timing`. `skip` beendet im Zeitspiel nur einen Satz. */
const INSIDE: readonly string[] = ["hit", "call", "flame", "drop", "recueTiming", "skip"];
/** Ändert etwas, das im Endzustand steht oder zu sehen ist */
const matters = ({ type }: Effect) => type !== "say" && type !== "wait";
const faultText = (timing: string) => `Fehler im Zeitspiel „${timing}“ beim Zurücktreten`;

export type TimingRecorder = {
  /** Vor jedem Befehl fragen, bei `drop` mit der Zutat. `true`: Wird er angenommen, bekommt er keinen eigenen Schritt. */
  covers(type: string, item?: string): boolean;
};

/** Was statt eines Fehlers läuft, wenn die Zutat in Runde `round` hineinkommt (timing/brew.ts), leer in ihrer eigenen */
const earlyOf = ({ rounds, tray }: HeatTiming, round: number, item: string): readonly Effect[] =>
  (rounds.findIndex((r) => r.item === item) > round && tray.find((t) => t.item === item)?.early) || [];

/** Runde, an der der ruhige Kessel beginnt. Mitten in `solved` spielt der Abspieler sie dort noch einmal, das endet gleich. */
const calmFrom = ({ restart }: Timing, { phase, round }: OpenTiming) => (phase === "boiled" && restart === "all" ? 0 : round);

export function recordTimings(runtime: Runtime, steps: WalkthroughStep[], untracked: string[]): TimingRecorder {
  const { state, events } = runtime, defOf = (timing: string) => runtime.content.timings.get(timing)?.def;
  /** `from`: erste Runde, die der nächste Schritt spielt, `last`: zuletzt geschaffte */
  let boil: number[] = [], from = 0, last = -1, stepsBack = false;
  /** `rounds`: Runden, die beim Wechsel in die ruhige Fassung geschafft waren. `end`: Es fehlte keine mehr. */
  let calm: { rounds: number; end: boolean } | undefined;

  const step = (rounds?: number) => ({ do: "timing", ...(boil.length > 0 && { boil }), ...(rounds !== undefined && { rounds }) });
  const part = (rounds: number) => { if (rounds > from || boil.length > 0) steps.push(step(rounds)); };
  /** Fehler beim Brauen bleiben nach dem Zurücktreten. Der Abspieler macht keine, also fehlen sie, bis das Spiel sie selbst löscht. */
  const forgive = (timing: string) => { const at = untracked.indexOf(faultText(timing)); if (at >= 0) untracked.splice(at, 1); };

  events.on("timingOpened", ({ timing }) => {
    const def = defOf(timing);
    boil = [];
    last = -1;
    from = def ? firstOpenRound(def, state.flags) : 0;
  });
  events.on("timingJudged", ({ timing, round, verdict }) => {
    if (verdict === "solved") last = round;
    if (verdict !== "boiled") return;
    forgive(timing);
    boil = Array.from({ length: Math.max(boil.length, round + 1) }, (_, i) => (boil[i] ?? 0) + (i === round ? 1 : 0));
  });

  /** Ging es ungelöst zu, weil jemand vom Kessel zurücktrat oder `leave` der Runde galt? Dann geht es später dort weiter. */
  const leavesOff = (def: Timing | undefined): def is Timing => {
    const leave = def?.kind === "heat" ? def.rounds[last]?.leave : undefined;
    return stepsBack || (leave !== undefined && evalCondition(leave, state));
  };
  function pause(def: Timing): void {
    part(firstOpenRound(def, state.flags));
    if (faultCount(def, state.flags) > 0 && !untracked.includes(faultText(def.id))) untracked.push(faultText(def.id));
  }
  events.on("timingClosed", ({ timing }) => {
    const def = defOf(timing), solved = state.flags.has(timingSolvedFlag(timing));
    if (calm && !calm.end) part(calm.rounds);
    else if (calm || solved) steps.push(step());
    else if (leavesOff(def)) pause(def);
    else untracked.push(`Zeitspiel „${timing}“ ging zu, bevor es geschafft war`);
    if (solved) forgive(timing);
  });

  /** Mitten in `solved` fehlt noch `before` der nächsten Runde. Beim Abspielen läuft es, bevor `calmTiming` an der Reihe ist. */
  function leave({ timing, round, phase }: OpenTiming): boolean {
    const defs = defOf(timing)?.rounds ?? [], next = phase === "solved" ? round + 1 : round;
    calm = { rounds: next, end: next >= defs.length };
    if (next > round && defs[next]?.before?.some(matters)) untracked.push("Befehl „calmTiming“, bevor die nächste Runde begann");
    return calm.end;
  }
  /** Der Kessel bleibt offen: Was bis hier geschah, wird ein eigener Schritt. Ein zweiter Druck ändert nichts. */
  function relax(open: OpenTiming): boolean {
    if (open.heat?.calm) return true;
    const def = defOf(open.timing), rounds = def ? calmFrom(def, open) : 0;
    part(rounds);
    boil = [];
    from = rounds;
    return false;
  }

  /** Der Abspieler gibt nie etwas zu früh hinein. Was `early` dabei ändert, fehlt ihm. */
  function noteEarly({ timing, round, heat }: OpenTiming, item: string): void {
    const def = defOf(timing), text = `Zutat „${item}“ im Zeitspiel „${timing}“ zu früh hineingegeben`;
    if (def?.kind !== "heat" || !heat?.ready || !isHeld(state, item) || untracked.includes(text)) return;
    if (earlyOf(def, round, item).some(matters)) untracked.push(text);
  }

  return {
    covers(type, item) {
      calm = undefined;
      const open = state.timing;
      if (open && item !== undefined) noteEarly(open, item);
      stepsBack = type === "leaveTiming" && open?.phase === "play";
      if (!open) return false;
      if (type === "leaveTiming") return !stepsBack; // Während einer Liste ohne Wirkung
      if (type !== "calmTiming") return INSIDE.includes(type);
      return open.kind === "heat" ? relax(open) : leave(open);
    },
  };
}
