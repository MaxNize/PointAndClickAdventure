// Von Kapitel 2 nach Kapitel 3 im durchgehenden Spiel. Kapitel 3 sperrt Antworten, Helfer und Gespräche nach dem, was vorher geschah, deshalb
// passt nicht jeder feste Weg zu jedem Endstand. Zum Schluss kommt man trotzdem von jedem.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import type { SavedState } from "@engine/core/schema/state.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { readWays } from "../../tools/lib/ways.mjs";
import { carryOver, chain, endsUpTo, fullWays, onlyRejected, play, type Played, type Step } from "./chainTesting.ts";
import { carriedExactly, sameAsFixedStart } from "./chainView.ts";
import { RESCUES, SPLITTERS } from "./kapitel3Zaehlung.ts";

const before = endsUpTo(2), starts = before.map(({ name, state }) => ({ name, state: carryOver(state) }));
const green = ({ errors, rejected, runtime }: Played) => errors.length === 0 && !rejected && runtime.state.ended;
const outcome = ({ errors, rejected, runtime }: Played) => ({ errors, rejected: rejected && [rejected.code, rejected.step], ended: runtime.state.ended });

/** So lehnt der Kern ab, was es nach früheren Entscheidungen nicht gibt. */
const REFUSED = ["command.option-locked", "command.target-unknown", "board.piece-unknown"];
const DECISION = /^rettung\.|\.splitter$/;
/** Derselbe Anfang mit den Entscheidungen eines anderen Durchgangs: gerettete Mitschüler, benutzte und übrige Splitter. Alles andere bleibt. */
const withDecisionsOf = (own: SavedState, other: SavedState): SavedState => ({
  ...own,
  flags: [...own.flags.filter((f) => !DECISION.test(f)), ...other.flags.filter((f) => DECISION.test(f))],
  inventory: [...own.inventory.filter(({ item }) => item !== "splitter"), ...other.inventory.filter(({ item }) => item === "splitter")],
});

test("FA-E-92: Kapitel 3 beginnt mit den Flags und dem Inventar, mit denen Kapitel 2 endete", () => {
  assert.ok(before.length >= 15, `nur ${before.length} Endstände`);
  for (const { state } of before) carriedExactly(3, state);
});

test("FA-E-92: Kapitel 3 sieht mit dem echten Anfang aus wie mit dem festen", () => sameAsFixedStart(chain, 3, before[0]!));

test("FA-E-93: Kapitel 3 geht nach jedem Ende von Kapitel 2, ein fester Weg scheitert nur an früheren Entscheidungen", async (t) => {
  let through = 0;
  for (const { name, steps } of fullWays(3)) await t.test(name, () => {
    const runs = starts.map((start) => ({ ...start, played: play(steps, start.state) })), good = runs.filter(({ played }) => green(played));
    through += good.length;
    assert.ok(good.length > 0, `von keinem Endstand aus bis zum Ende, zuerst: ${JSON.stringify(outcome(runs[0]!.played))}`);
    const wrong = runs.filter(({ played, state }) => !green(played)
      && !(onlyRejected(played) && REFUSED.includes(played.rejected?.code ?? "") && good.some((other) => green(play(steps, withDecisionsOf(state, other.state))))));
    assert.deepEqual(wrong.map(({ name: from, played }) => ({ from, ...outcome(played) })), []);
  });
  // Sinkt die Zahl, sperrt Kapitel 3 mehr als vorher. Das kann gewollt sein, soll aber auffallen.
  assert.ok(through >= 27, `nur ${through} Läufe kommen ohne andere Entscheidungen bis zum Ende`);
});

test("FA-E-93, FA-E-86: Von jedem Endstand aus ist ein Schluss von Kapitel 3 zu erreichen, der zweite nur bei Wert unter 9", async (t) => {
  const ways = Object.fromEntries((readWays(path.join(ROOT, "kapitel3/wege")) as { name: string; way: { steps: Step[] } }[]).map(({ name, way }) => [name, way.steps]));
  for (const { name, state } of starts) await t.test(name, () => {
    const has = (flag: string) => state.flags.includes(flag), value = SPLITTERS.filter(has).length + RESCUES.filter((f) => !has(f)).length;
    const steps = ways[has("rettung.regina") ? "stand-gemischt-a" : "stand-dunkel"]!.slice(0, -1);
    const a = play([...steps, { do: "choose", option: "a" }], state), b = play([...steps, { do: "choose", option: "b" }, { do: "choose", option: "wie" }], state);
    assert.deepEqual(outcome(a), { errors: [], rejected: undefined, ended: true });
    assert.deepEqual([a.runtime.state.flags.has("k3.wahl.a"), a.runtime.state.inventory.has("plakette")], [true, true]);
    assert.equal(green(b), value < 9, `zweites Ende bei ${value}: ${JSON.stringify(outcome(b))}`);
    if (value < 9) assert.ok(b.runtime.state.flags.has("k3.wahl.b"));
    if (value >= 9) assert.equal(b.rejected?.code, "command.option-locked");
  });
});
