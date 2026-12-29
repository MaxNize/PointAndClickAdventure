// Semester 2, Woche 10: Zwischen Plus' Bitte und der Plakettenkunde holt Vita selbst ihr Buch von der Bank und geht zur Tür.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { toSavedState } from "@engine/core/save/saveState.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { restHeight } from "./greyRoom.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel1!), WAYS = readWays(path.join(ROOT, "kapitel1/wege"));
type Step = { do: string; target?: string };
type State = Omit<SavedState, "schemaVersion">;
const OUT: Step = { do: "exit", target: "hotspot-tuer-gang" }, BOOK = { do: "interact", target: "rezeptbuch", verb: "take" };
const room = game.content.rooms.get("lehrsaal")!.def, book = room.items!.find((i) => i.item === "rezeptbuch")!;
const ENDINGS = ["w10-splitter-behalten", "w10-splitter-verliehen", "w10-kein-splitter"];
const wayOf = (name: string) => WAYS.find((w) => w.name === name)!.way as { from: object; steps: Step[]; expect: object };

/** Spielt `steps`, vom Anfang des Wegs oder vom Stand `from` wie nach dem Laden. Zurück kommt, was ein Speichern jetzt ablegte. */
function play(from: object, steps: object[]): State {
  const { state, failure, errors } = playWay(game, { schemaVersion: 1, from, steps, expect: { ended: false } });
  assert.deepEqual([failure ?? null, errors], [null, []]);
  const { room: where, player, flags, inventory } = toSavedState({ ...state!, flags: new Set(state!.flags), inventory: new Map(Object.entries(state!.inventory)) });
  return { room: where, player, flags, inventory };
}
/** Bis die Szene mit Plus vorbei ist */
const afterPlus = (name: string) => { const { from, steps } = wayOf(name); return play(from, steps.slice(0, steps.findIndex((s) => s.target === "rezeptbuch"))); };
const shown = ({ flags, inventory }: State) => evalCondition(book.visibleIf!, { flags: new Set(flags), inventory: new Map(inventory.map(({ item, count }) => [item, count])) });

for (const name of ENDINGS) test(`FA-E-50: Nach Plus' Bitte wartet das Spiel auf den Spieler, ohne Buch geht es nicht weiter (${name})`, () => {
  const free = afterPlus(name);
  assert.equal(free.room, "lehrsaal");
  assert.ok(free.flags.includes("zeit.s2w10") && free.flags.includes("k1.s2.w10-vorbei") && shown(free));
  const without = play(free, [OUT]);
  assert.equal(without.room, "lehrsaal");
  assert.ok(without.flags.includes("zeit.s2w10") && !without.flags.includes("zeit.s2w14") && shown(without));
});

for (const name of ENDINGS) test(`FA-E-50: Ein Stand aus dieser Pause geht nach dem Laden bis zum Fest weiter (${name})`, () => {
  const { steps, expect } = wayOf(name), at = steps.findIndex((s) => s.target === "rezeptbuch"), held = play(afterPlus(name), [BOOK]);
  assert.equal(shown(held), false);
  // Einmal geladen, bevor sie das Buch hat, einmal danach
  for (const [from, rest] of [[afterPlus(name), steps.slice(at)], [held, steps.slice(at + 1)]] as const) {
    const { failure, errors, state } = playWay(game, { schemaVersion: 1, from, steps: rest, expect });
    assert.deepEqual([failure ?? null, errors], [null, []]);
    assert.ok(!state!.flags.includes("k1.s2.buch"), "das Flag bleibt nicht liegen");
    assert.ok(!("rezeptbuch" in state!.inventory), "das Buch kommt nie in den Beutel");
  }
});

test("FA-E-50: Wer vor dem Hinausgehen die Läden schließt, hat die Plakettenkunde trotzdem im Hellen", () => {
  const dark = play(afterPlus(ENDINGS[0]!), [{ do: "interact", target: "hotspot-laeden", verb: "use" }, BOOK]);
  assert.ok(dark.flags.includes("lehrsaal.laden-3"));
  const later = play(dark, [OUT, { do: "choose", option: "gut" }]);
  assert.deepEqual(later.flags.filter((f) => f.startsWith("lehrsaal.")), []);
});

test("FA-E-40: Das Buch liegt nur in Woche 10 da, und zwar auf der Bank", () => {
  const during = (...flags: string[]) => evalCondition(book.visibleIf!, { flags: new Set(flags), inventory: new Map() });
  assert.deepEqual([during("zeit.s2w10"), during("zeit.s2w10", "k1.s2.buch"), during("zeit.s2w5"), during("zeit.s2w14")], [true, false, false, false]);
  assert.equal(Number(restHeight(game.worlds.get("lehrsaal")!, [book.x, book.y]).toFixed(3)), 0.79);
});
