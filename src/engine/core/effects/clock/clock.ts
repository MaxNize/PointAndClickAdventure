// Effekte `startClock` und `stopClock` (FA-E-65, Asset-Vertrag: Sanduhr). Beide wirken sofort. Zeit vergeht nur in `tick`
// (runtime/clocks.ts), dort läuft die Uhr auch ab.
import type { RuntimeError } from "../../runtime/events.ts";
import { onFlag, runsFlag, tenthFlags } from "../../state/clocks.ts";
import type { EffectHandler } from "../types.ts";

const missing = (clock: string): { error: RuntimeError } => ({ error: { code: "effect.clock-missing", message: `Sanduhr „${clock}“ gibt es nicht` } });

/** Beginnt mit voller Zeit. Läuft sie schon, geschieht nichts. */
export const startClock: EffectHandler<"startClock"> = ({ content, state, world }, { clock }) => {
  const def = content.clocks.get(clock)?.def;
  if (!def) return missing(clock);
  if (state.flags.has(onFlag(clock))) return undefined;
  const total = def.seconds * 1000;
  state.clocks.set(clock, { left: total, total }); // vor den Flags: Wer sie hört, liest schon den vollen Rest
  for (const flag of tenthFlags(clock)) world.setFlag(flag, false);
  world.setFlag(onFlag(clock));
  return undefined;
};

/** Hält endgültig an, der Rest bleibt stehen. Steht sie, geschieht nichts. */
export const stopClock: EffectHandler<"stopClock"> = ({ content, world }, { clock }) => {
  if (!content.clocks.has(clock)) return missing(clock);
  world.setFlag(runsFlag(clock), false);
  world.setFlag(onFlag(clock), false);
  return undefined;
};
