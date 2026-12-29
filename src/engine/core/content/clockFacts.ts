// Sanduhren (FA-E-65) in der Prüfung „Gespräch ohne Ausweg“ (dialogExit.ts). Ein Spielstand ist dort eine Bitmaske über die Flags, die
// das Gespräch liest. In einem Gespräch steht die Uhr: Es ändern sich nur `on` und beim Start die Zehntel, abgelaufen wird nichts.
import { onFlag, runsFlag, tenthFlag, tenthFlags, TENTHS } from "../state/clocks.ts";

type Facts = readonly string[];
const bitsOf = (facts: Facts, flags: readonly string[]): number => facts.reduce((sum, f, i) => (flags.includes(f.slice("flag:".length)) ? sum | (1 << i) : sum), 0);

/** Spielstand nach `startClock`. Liest das Gespräch `on` nicht, gilt die Uhr als stehend: Der Autor startet sie dort, wo es wirkt. */
export function afterStart(facts: Facts, clock: string, mask: number): number {
  const on = bitsOf(facts, [onFlag(clock)]);
  return mask & on ? mask : (mask & ~bitsOf(facts, tenthFlags(clock))) | on;
}

/** Spielstand nach `stopClock` */
export const afterStop = (facts: Facts, clock: string, mask: number): number => mask & ~bitsOf(facts, [onFlag(clock), runsFlag(clock)]);

/** Kann es diesen Spielstand geben? Ein Zehntel gilt nie ohne die davor, und eine abgelaufene Uhr ist aus. */
export function clockFits(facts: Facts, clocks: Iterable<string>, mask: number): boolean {
  const holds = (flag: string) => { const i = facts.indexOf(`flag:${flag}`); return i < 0 ? undefined : (mask & (1 << i)) !== 0; };
  return [...clocks].every((id) => {
    const known = tenthFlags(id).map(holds).filter((on) => on !== undefined);
    return known.every((on, i) => i === 0 || !on || known[i - 1]) && !(holds(tenthFlag(id, TENTHS)) && holds(onFlag(id)));
  });
}
