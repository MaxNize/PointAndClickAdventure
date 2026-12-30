// Abschnitte eines Spiels aus Schichten (docs/vertrag/schicht.md): vor dem ersten Kapitel, ab dem ersten, ab dem zweiten und so weiter.
// Das Flag eines Kapitels setzt immer alle darunter voraus (`layer.invalid` in layerStack.ts), andere Mischungen gibt es im Spiel nicht.
import type { Condition } from "@engine/core/schema/index.ts";

/** Flags, deren Wert in einem Abschnitt feststeht */
export type Fixed = ReadonlyMap<string, boolean>;

/** Bei n Flags n + 1 Abschnitte, das unterste Kapitel zuerst. Ohne Flags ist es einer, in dem nichts feststeht. */
export const sectionsOf = (sinces: readonly string[]): Fixed[] =>
  Array.from({ length: sinces.length + 1 }, (_, set) => new Map(sinces.map((flag, i) => [flag, i < set])));

/** Mindestens so viele aus einer Liste */
type Least = { count: number; of: readonly Condition[] };

/** Setzt die festen Flags in eine Liste ein: entschieden, oder wie viele von welchen noch fehlen */
function pending({ count, of }: Least, fixed: Fixed): boolean | { count: number; of: Condition[] } {
  const parts = of.map((c) => reduce(c, fixed)), open = parts.filter((p) => typeof p !== "boolean"), missing = count - parts.filter((p) => p === true).length;
  if (missing <= 0) return true;
  return open.length < missing ? false : { count: missing, of: open };
}

/** `make` gibt der Liste wieder die Form der Bedingung, aus der sie kam. */
function reduceList(least: Least, fixed: Fixed, make: (left: { count: number; of: Condition[] }) => Condition): Condition | boolean {
  const left = pending(least, fixed);
  return typeof left === "boolean" ? left : make(left);
}

/** Setzt die festen Flags ein. Heraus kommt `true` oder `false`, wenn damit alles entschieden ist, sonst eine gleichwertige Bedingung ohne sie. */
export function reduce(cond: Condition, fixed: Fixed): Condition | boolean {
  if ("flag" in cond) return fixed.get(cond.flag) ?? cond;
  if ("hasItem" in cond) return cond;
  if ("all" in cond) return reduceList({ count: cond.all.length, of: cond.all }, fixed, ({ of }) => ({ all: of }));
  if ("any" in cond) return reduceList({ count: 1, of: cond.any }, fixed, ({ of }) => ({ any: of }));
  if ("atLeast" in cond) return reduceList(cond.atLeast, fixed, (left) => ({ atLeast: left }));
  const inner = reduce(cond.not, fixed);
  return typeof inner === "boolean" ? !inner : { not: inner };
}
