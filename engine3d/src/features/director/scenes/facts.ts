// Was in einem Ablauf gelten kann (FA-E-41): Flags und Gegenstände, die er selbst setzt, stehen fest, alle anderen sind offen.
import type { ContentGraph } from "@engine/core/content/graph.ts";
import type { Condition } from "@engine/core/schema/index.ts";
import { evalCondition, subConditions } from "@engine/core/state/conditions.ts";
import type { FlowEvent } from "./flow.ts";

/** `flag <name>` oder `item <name>` */
export type Fact = `${"flag" | "item"} ${string}`;
/** Mehr offene Angaben probiert die Prüfung nicht durch, dann schätzt `mightBe`. */
const MOST_OPEN = 10;

export const factsOf = (c: Condition): Fact[] => ("flag" in c ? [`flag ${c.flag}`] : "hasItem" in c ? [`item ${c.hasItem}`] : subConditions(c).flatMap(factsOf));

/** Stand nach diesen Ereignissen. Wer einen Gegenstand abgibt, kann noch einen haben, das bleibt offen. */
export function settled(events: readonly FlowEvent[]): Map<Fact, boolean> {
  const known = new Map<Fact, boolean>();
  for (const { kind, name } of events) {
    if (kind === "set" || kind === "clear") known.set(`flag ${name}`, kind === "set");
    if (kind === "add") known.set(`item ${name}`, true);
    if (kind === "remove") known.delete(`item ${name}`);
  }
  return known;
}

function holds(when: Condition, on: readonly Fact[]): boolean {
  const named = (kind: string) => on.filter((f) => f.startsWith(kind)).map((f) => f.slice(kind.length + 1));
  return evalCondition(when, { flags: new Set(named("flag")), inventory: new Map(named("item").map((i) => [i, 1])) });
}

/**
 * Kann `c` den Wert `want` haben, wenn jede Angabe für sich gilt? Übersieht Widersprüche zwischen den Teilen (`a` und nicht `a`),
 * sagt aber nie zu Unrecht nein. `all` und `any` sind Schwellen: alle bzw. einer.
 */
function mightBe(c: Condition, want: boolean, can: (fact: Fact, want: boolean) => boolean): boolean {
  if ("flag" in c || "hasItem" in c) return can(factsOf(c)[0]!, want);
  if ("not" in c) return mightBe(c.not, !want, can);
  const of = subConditions(c), count = "atLeast" in c ? c.atLeast.count : "any" in c ? 1 : of.length;
  return want ? of.filter((s) => mightBe(s, true, can)).length >= count : of.filter((s) => !mightBe(s, false, can)).length < count;
}

/** Kann `when` nach diesen Ereignissen gelten, mit `want` false: nicht gelten? `before`: Was schon vorher gelten kann, ohne Angabe alles. */
export function mayHold(when: Condition, events: readonly FlowEvent[], want = true, before: (fact: Fact) => boolean = () => true): boolean {
  const known = settled(events), facts = [...new Set(factsOf(when))], sure = facts.filter((f) => known.get(f)), open = facts.filter((f) => !known.has(f) && before(f));
  if (open.length > MOST_OPEN) return mightBe(when, want, (f, value) => open.includes(f) || (known.get(f) ?? false) === value);
  return Array.from({ length: 2 ** open.length }, (_, bits) => holds(when, [...sure, ...open.filter((_f, i) => bits & (1 << i))])).includes(want);
}

/** Kann `when` irgendwann in diesem Ablauf gelten? */
export const everHolds = (when: Condition, events: readonly FlowEvent[], before: (fact: Fact) => boolean) =>
  Array.from({ length: events.length + 1 }, (_, n) => events.slice(0, n)).some((past) => mayHold(when, past, true, before));

/** Was vor einer Szene schon gelten kann: alles, was eine andere Datei des Inhalts als ihre eigene setzt. Marken prüft scene.mark-missing. */
export function knownBefore({ flags, items, pickUpRoomUnknown }: ContentGraph, file: string): (fact: Fact) => boolean {
  const elsewhere = (sites: readonly { file: string }[] = []) => sites.some((s) => s.file !== file);
  return (fact) => {
    const name = fact.slice(5);
    if (fact.startsWith("item")) return elsewhere(items[name]?.set);
    // `pickUp` setzt auch `item.<raum>.<gegenstand>.taken`.
    return name.startsWith("szene.") || elsewhere(flags[name]?.set) || pickUpRoomUnknown.some(({ item }) => name.endsWith(`.${item}.taken`));
  };
}
