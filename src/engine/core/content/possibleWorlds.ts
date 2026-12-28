// Bedingungen durchspielen, ohne den Spielstand zu kennen (FA-E-69): Was `read` nicht aus `known` erfährt, gilt einmal als
// wahr und einmal als falsch. Aufgeteilt wird nur, wonach wirklich gefragt wird.
import { MAX_FACTS } from "./dialogExit.ts";
import type { WorldState } from "../state/conditions.ts";

/** Schlüssel in `known` */
export const flagFact = (flag: string) => `flag:${flag}`;

/** So viele Spielstände spielt eine Prüfung durch. Bis `MAX_FACTS` Flags und Gegenstände reicht das immer, bei mehr nur, wenn sie selten zusammen zählen. */
const MAX_WORLDS = 2 ** MAX_FACTS;

/** `read` in einem Spielstand, dazu das Erste, wonach es fragt und was `known` nicht weiß */
function readOnce<T>(known: ReadonlyMap<string, boolean>, read: (world: WorldState) => T): { result: T; fact: string | undefined } {
  const unknown: string[] = [];
  const holds = (fact: string): boolean => {
    if (!known.has(fact)) unknown.push(fact);
    return known.get(fact) ?? false;
  };
  // Bedingungen fragen nur mit `has` und `get` (evalCondition).
  const world = { flags: { has: (f: string) => holds(flagFact(f)) }, inventory: { get: (i: string) => Number(holds(`item:${i}`)) } };
  return { result: read(world as unknown as WorldState), fact: unknown[0] };
}

/** Ergebnisse von `read` in jedem Spielstand, der zu `known` passt. `undefined`: Es sind mehr als `MAX_WORLDS`, das Ergebnis ist offen. */
export function inEveryWorld<T>(known: ReadonlyMap<string, boolean>, read: (world: WorldState) => T): T[] | undefined {
  const results: T[] = [], open = [known];
  for (let next = open.pop(); next; next = open.pop()) {
    const { result, fact } = readOnce(next, read);
    if (fact === undefined) results.push(result);
    else open.push(new Map(next).set(fact, false), new Map(next).set(fact, true));
    if (results.length + open.length > MAX_WORLDS) return undefined;
  }
  return results;
}
