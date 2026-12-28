// Handlungszähler (FA-E-69) in der Prüfung „Gespräch ohne Ausweg“ (dialogExit.ts). Ein Spielstand ist dort eine Bitmaske über die
// Flags, die das Gespräch liest. Liest es nicht jede Station, bleibt offen, ob die nächste gelesene schon erreicht ist.
import { counterFlag } from "../state/counters.ts";

/** Gelesene Stationen des Zählers mit ihrem Bit, aufsteigend */
function stationsIn(facts: readonly string[], counter: string): { station: number; bit: number }[] {
  const prefix = `flag:${counterFlag(counter, 0).slice(0, -1)}`;
  return facts.flatMap((f, i) => (f.startsWith(prefix) ? [{ station: Number(f.slice(prefix.length)), bit: 1 << i }] : [])).sort((a, b) => a.station - b.station);
}

/** Spielstände nach `advance` */
export function afterAdvance(facts: readonly string[], counter: string, mask: number): number[] {
  const read = stationsIn(facts, counter), reached = Math.max(0, ...read.filter(({ bit }) => mask & bit).map(({ station }) => station));
  const next = read.find(({ station }) => station > reached);
  if (!next) return [mask];
  return next.station === reached + 1 ? [mask | next.bit] : [mask, mask | next.bit];
}

/** Spielstand nach `resetCounter` */
export const afterReset = (facts: readonly string[], counter: string, mask: number): number =>
  stationsIn(facts, counter).reduce((left, { bit }) => left & ~bit, mask);
