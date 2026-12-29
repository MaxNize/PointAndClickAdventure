// Zeitspiele im Rekorder (FA-E-63, FA-E-64): Ein ganzes Spiel wird ein Schritt `timing`, den playTiming.ts nachspielt. Wann genau jemand
// geklickt hat, steht nicht darin, nur wie oft welche Runde überkochte. Den Wechsel in die ruhige Fassung schreibt recorder.ts als eigenen Schritt dahinter.
import type { Runtime } from "../runtime/runtime.ts";
import type { Effect } from "../schema/index.ts";
import { timingSolvedFlag } from "../state/timings.ts";
import type { WalkthroughStep } from "./steps.ts";

/** Diese Befehle stecken im Schritt `timing`. `skip` beendet im Zeitspiel nur einen Satz. */
const INSIDE: readonly string[] = ["hit", "call", "recueTiming", "skip"];
/** Ändert etwas, das im Endzustand steht oder zu sehen ist */
const matters = ({ type }: Effect) => type !== "say" && type !== "wait";

export type TimingRecorder = {
  /** Vor jedem Befehl fragen. `true`: Wird er angenommen, bekommt er keinen eigenen Schritt. */
  covers(type: string): boolean;
};

export function recordTimings(runtime: Runtime, steps: WalkthroughStep[], untracked: string[]): TimingRecorder {
  const { state, events } = runtime;
  let boil: number[] = [], won = false;
  /** `rounds`: Runden, die beim Wechsel in die ruhige Fassung geschafft waren. `end`: Es fehlte keine mehr. */
  let calm: { rounds: number; end: boolean } | undefined;

  events.on("timingOpened", () => { boil = []; won = false; });
  events.on("timingJudged", ({ round, verdict }) => {
    if (verdict === "solved") won = true;
    if (verdict === "boiled") boil = Array.from({ length: Math.max(boil.length, round + 1) }, (_, i) => (boil[i] ?? 0) + (i === round ? 1 : 0));
  });
  events.on("timingClosed", ({ timing }) => {
    const step = { do: "timing", ...(boil.length > 0 && { boil }) };
    if (calm && !calm.end) { if (won || boil.length > 0) steps.push({ ...step, rounds: calm.rounds }); }
    else if (calm || state.flags.has(timingSolvedFlag(timing))) steps.push(step);
    else untracked.push(`Zeitspiel „${timing}“ ging zu, bevor es geschafft war`);
  });

  /** Mitten in `solved` fehlt noch `before` der nächsten Runde. Beim Abspielen läuft es, bevor `calmTiming` an der Reihe ist. */
  function leave({ timing, round, phase }: NonNullable<typeof state.timing>): boolean {
    const defs = runtime.content.timings.get(timing)?.def.rounds ?? [], next = phase === "solved" ? round + 1 : round;
    calm = { rounds: next, end: next >= defs.length };
    if (next > round && defs[next]?.before?.some(matters)) untracked.push("Befehl „calmTiming“, bevor die nächste Runde begann");
    return calm.end;
  }

  return {
    covers(type) {
      calm = undefined;
      if (!state.timing) return false;
      return type === "calmTiming" ? leave(state.timing) : INSIDE.includes(type);
    },
  };
}
