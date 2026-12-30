// Die Dinge, die Kapitel 2 in die Räume des Grundspiels stellt: Wer einen Grundriss mit Graukasten anlegt, braucht dazu ein Modell. Fehlt es,
// steht im fertigen Raum ein grauer Klotz, und keine andere Prüfung sagt es.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import type { Condition } from "../../../src/engine/core/schema/index.ts";
import { evalCondition, initialState, subConditions } from "../../../src/engine/core/state/conditions.ts";
import { CARD } from "../../assets-src/zimmer-karte/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel2), hasModel = (id: string) => existsSync(new URL(`../../assets-src/${id}/index.ts`, import.meta.url));
/** Fertige Räume, dazu die Dinge, die dort noch als Graukasten stehen dürfen */
const ROOMS: Readonly<Record<string, readonly string[]>> = { zimmer: ["zimmer-notizbuch", "melodie"] };

const flagsOf = (cond: Condition): string[] => ("flag" in cond ? [cond.flag] : subConditions(cond).flatMap(flagsOf));
/** Unsichtbar bei jeder Mischung der Merker, die seine Bedingung liest. So stehen reine Klickkörper im Raum. */
function neverShown(room: string, part: string): boolean {
  const cond = content.rooms.get(room)!.def.parts?.[part]?.visibleIf;
  if (cond === undefined) return false;
  const flags = [...new Set(flagsOf(cond))], mixes = Array.from({ length: 2 ** flags.length }, (_, n) => new Set(flags.filter((_, i) => n & (2 ** i))));
  return mixes.every((mix) => !evalCondition(cond, { ...initialState(), flags: mix }));
}

for (const [room, open] of Object.entries(ROOMS)) test(`FA-E-32: Im Raum „${room}“ steht kein Ding aus Kapitel 2 als Graukasten`, () => {
  const things = worlds.get(room)!.assets.filter(({ grey }) => grey?.some(({ part }) => part !== undefined));
  assert.ok(things.length > open.length, "keine Beigaben gefunden");
  const grey = things.filter(({ id, grey }) => !hasModel(id) && !grey!.every(({ part }) => neverShown(room, part!)));
  assert.deepEqual(grey.map(({ id }) => id).sort(), [...open].sort());
});

test("FA-E-32: Auf der Karte im Zimmer steht, was Vita von ihr vorliest", () => {
  const [first] = content.cutscenes.get("s4w20-karte")!.steps, [name, ...lines] = CARD;
  assert.ok(first?.type === "say");
  assert.equal(first.text, `„${name}. ${lines.join(" ")}“`);
});
