// Bedingungen durchspielen, ohne den Spielstand zu kennen (FA-E-69): Was `read` nicht aus `known` erfährt, gilt einmal als
// wahr und einmal als falsch. Aufgeteilt wird nur, wonach wirklich gefragt wird.
import type { WorldState } from "../state/conditions.ts";

/** Schlüssel in `known` */
export const flagFact = (flag: string) => `flag:${flag}`;

/** Ergebnisse von `read` in jedem Spielstand, der zu `known` passt */
export function inEveryWorld<T>(known: ReadonlyMap<string, boolean>, read: (world: WorldState) => T): T[] {
  const unknown: string[] = [];
  const holds = (fact: string): boolean => {
    if (!known.has(fact)) unknown.push(fact);
    return known.get(fact) ?? false;
  };
  // Bedingungen fragen nur mit `has` und `get` (evalCondition).
  const world = { flags: { has: (f: string) => holds(flagFact(f)) }, inventory: { get: (i: string) => Number(holds(`item:${i}`)) } };
  const result = read(world as unknown as WorldState), [fact] = unknown;
  return fact === undefined ? [result] : [true, false].flatMap((value) => inEveryWorld(new Map(known).set(fact, value), read));
}
