// Was in einem Ablauf gelten kann, bei Bedingungen mit Mindestzahl und mit mehr Angaben, als sich durchspielen lassen (FA-E-47).
import assert from "node:assert/strict";
import test from "node:test";
import type { Condition } from "@engine/core/schema/index.ts";
import { factsOf, mayHold, type Fact } from "./facts.ts";
import type { FlowEvent } from "./flow.ts";

const flags = (n: number): Condition[] => Array.from({ length: n }, (_, i) => ({ flag: `f${i}` }));
const threshold = (count: number, of: Condition[]): Condition => ({ atLeast: { count, of } });
const event = (kind: "set" | "clear", i: number) => ({ kind, name: `f${i}` }) as FlowEvent;

test("FA-E-47: eine Mindestzahl nennt ihre Angaben und gilt, solange sie erreichbar ist", () => {
  assert.deepEqual(factsOf(threshold(1, [{ flag: "a" }, { not: { hasItem: "b" } }])), ["flag a", "item b"]);
  const three = threshold(3, flags(4));
  assert.equal(mayHold(three, []), true);
  assert.equal(mayHold(three, [event("clear", 0)]), true);
  assert.equal(mayHold(three, [event("clear", 0), event("clear", 1)]), false, "nur noch zwei können gelten");
  assert.equal(mayHold(three, [event("set", 0), event("set", 1), event("set", 2)], false), false, "schon erreicht");
});

test("FA-E-47: auch eine Schwelle über mehr als 10 offene Angaben gilt nie zu Unrecht als unerfüllbar", () => {
  const off = (n: number) => Array.from({ length: n }, (_, i) => event("clear", i)), on = (n: number) => Array.from({ length: n }, (_, i) => event("set", i));
  assert.equal(mayHold(threshold(12, flags(14)), []), true);
  assert.equal(mayHold(threshold(12, flags(14)), off(2)), true);
  assert.equal(mayHold(threshold(12, flags(14)), off(3)), false);
  assert.equal(mayHold(threshold(2, flags(14)), on(2), false), false);
  assert.equal(mayHold({ not: threshold(2, flags(14)) }, on(1)), true);
  assert.equal(mayHold({ all: flags(12) }, []), true, "all ist die Schwelle über alle");
  assert.equal(mayHold({ all: [...flags(12), { not: { any: flags(12) } }] }, off(1)), false);
  const known = (names: string[]) => (fact: Fact) => !names.includes(fact.slice(5));
  assert.equal(mayHold(threshold(12, flags(14)), [], true, known(["f0", "f1", "f2"])), false, "drei Flags setzt nichts im Inhalt");
});
