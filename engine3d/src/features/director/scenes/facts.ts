// Was in einem Ablauf gelten kann (FA-E-41): Flags und Gegenstände, die er selbst setzt, stehen fest, alle anderen sind offen.
import type { ContentGraph } from "@engine/core/content/graph.ts";
import type { Condition } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import type { FlowEvent } from "./flow.ts";

/** `flag <name>` oder `item <name>` */
export type Fact = `${"flag" | "item"} ${string}`;
/** Mehr offene Angaben probiert die Prüfung nicht durch. */
const MOST_OPEN = 10;

export const factsOf = (c: Condition): Fact[] => ("flag" in c ? [`flag ${c.flag}`] : "hasItem" in c ? [`item ${c.hasItem}`] : "not" in c ? factsOf(c.not) : ("all" in c ? c.all : c.any).flatMap(factsOf));

/** Stand nach diesen Ereignissen. Wer einen Gegenstand abgibt, kann noch einen haben, das bleibt offen. */
function settled(events: readonly FlowEvent[]): Map<Fact, boolean> {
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

/** Kann `when` nach diesen Ereignissen gelten, mit `want` false: nicht gelten? `before`: Was schon vorher gelten kann, ohne Angabe alles. */
export function mayHold(when: Condition, events: readonly FlowEvent[], want = true, before: (fact: Fact) => boolean = () => true): boolean {
  const known = settled(events), facts = [...new Set(factsOf(when))], sure = facts.filter((f) => known.get(f)), open = facts.filter((f) => !known.has(f) && before(f)).slice(0, MOST_OPEN);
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
