// Worin sich die Arten der Zeitspiele im Ablauf unterscheiden (session.ts): Takt und Rufen beginnen jede Runde frisch und erzählen ohne
// Zeitdruck ein Gespräch (FA-E-85). Beim Brauen (FA-E-66) bleiben Topf und Fehler über die Runden stehen, auch nach Zurücktreten und
// Laden, und ohne Zeitdruck geht es am selben Kessel weiter.
import { dialogAt } from "../dialog/startDialog.ts";
import type { EffectContext, EffectTask } from "../effects/types.ts";
import type { HeatTiming, Timing } from "../schema/index.ts";
import { evalCondition } from "../state/conditions.ts";
import { faultCount, timingCalmFlag, timingFaultFlag, timingFaultFlags } from "../state/timings.ts";
import { createAttempt, type Attempt } from "./attempt.ts";
import { brewAttempt, createPot, type Around } from "./brew.ts";

export type Kind = {
  /** Was über die Runden bleibt: Fehler zählen weiter, `before` kommt bei jedem Beginn. */
  readonly stays: boolean;
  /** Fehler beim Öffnen */
  readonly faults: number;
  /** Runde `n` ab 0 */
  attempt(def: Timing, n: number, easy: boolean): Attempt;
  /** Der so vielte Fehler, ohne Überkochen */
  fault(n: number): void;
  boiled(def: Timing): void;
  /** Alles ist geschafft. */
  end(def: Timing): void;
  /** Geht es nach der geschafften Runde `n` erst hinter `startTiming` weiter? */
  leaves(def: Timing, n: number): boolean;
  /** Ohne Zeitdruck ab Runde `n`: das Gespräch, falls noch eine Runde fehlt. `stays`: Es geht im offenen Spiel weiter. */
  calm(def: Timing, n: number): EffectTask | "stays" | undefined;
};

const TOLD: Kind = {
  stays: false,
  faults: 0,
  attempt: createAttempt,
  fault: () => {},
  boiled: () => {},
  end: () => {},
  leaves: () => false,
  calm: (def, n) => (def.kind !== "heat" && def.rounds[n] ? dialogAt(def.calm, def.rounds[n].calm) : undefined),
};

function brewing({ state, world }: EffectContext, first: HeatTiming): Kind {
  const { id } = first, calmFlag = timingCalmFlag(id), clear = (flags: readonly string[]) => { for (const flag of flags) world.setFlag(flag, false); };
  const around = (easy: boolean): Around => ({ easy, calm: () => state.flags.has(calmFlag), holds: (cond) => evalCondition(cond, state) });
  let pot = createPot(first);
  return {
    stays: true,
    faults: faultCount(first, state.flags),
    attempt: (def, n, easy) => (def.kind === "heat" ? brewAttempt(def, n, pot, around(easy)) : createAttempt(def, n, easy)),
    fault: (n) => world.setFlag(timingFaultFlag(id, n)),
    boiled(def) {
      clear(timingFaultFlags(def));
      if (def.kind === "heat") pot = createPot(def);
    },
    end: (def) => clear([calmFlag, ...timingFaultFlags(def)]),
    leaves(def, n) {
      const leave = def.kind === "heat" ? def.rounds[n]!.leave : undefined;
      return leave !== undefined && evalCondition(leave, state);
    },
    calm() {
      world.setFlag(calmFlag);
      return "stays";
    },
  };
}

/** `now` gilt weiter, solange neuer Inhalt (FA-DEV-08) nicht die Art wechselt. */
export function kindOf(ctx: EffectContext, def: Timing, now?: Kind): Kind {
  if (def.kind !== "heat") return TOLD;
  return now?.stays ? now : brewing(ctx, def);
}
