// Auflösen am Abendplatz, ohne Browser: welcher Eintrag an welchem Flag hängt, und dass jeder fertig ist, bevor die Kamera wegschneidet.
import assert from "node:assert/strict";
import test from "node:test";
import { evalCondition, type WorldState } from "@engine/core/state/conditions.ts";
import { flowsOf, markTime } from "../features/director/scenes/flow.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel3), world = worlds.get("platz-abend")!, room = content.rooms.get("platz-abend")!.def;
const FLAGS = ["b", "c", "c2", "c3", "c4", "d", "e", "f"].map((f) => `k3.platz.${f}`), ROW = ["aufloesen-2", "aufloesen-3", "aufloesen-4", "aufloesen-5"];
const stateWith = (flags: readonly string[]) => ({ flags: new Set(flags), inventory: [], visitedRooms: new Set() }) as unknown as WorldState;
/** Größter Anteil je Eintrag, der mit diesen Flags gilt */
function goals(flags: readonly string[]): Record<string, number> {
  const out: Record<string, number> = {}, state = stateWith(flags);
  for (const { when, drives } of Object.values(world.signals)) for (const d of drives) if (d.do === "dissolve" && evalCondition(when, state)) out[d.dissolve] = Math.max(out[d.dissolve] ?? 0, d.share ?? 1);
  return out;
}
/** Wann die Front eines Eintrags fertig ist, ab dem Flag und dem Anteil davor */
const doneAt = (at: number, name: string, from = 0): number => at + world.dissolves[name]!.sec * (1 - from);
const flow = (id: string) => flowsOf(content, "cutscene", id)[0]!;
const flagAt = (id: string, flag: string): number => flow(id).events.find((e) => e.kind === "set" && e.name === `k3.platz.${flag}`)!.t;
const markAt = (id: string, mark: string): number => markTime(world.scenes[id]!, mark, flow(id))!;

test("FA-E-91: Am Abendplatz hängt jedes Auflösen an seinem Flag und geht in Stufen nur weiter", () => {
  assert.deepEqual(goals([]), {});
  assert.deepEqual(goals(["a", "a2", "a3", "a4", "a5"].map((f) => `k3.platz.${f}`)), {});
  const steps = FLAGS.map((_, i) => goals(FLAGS.slice(0, i + 1)));
  steps.forEach((now, i) => { for (const [name, share] of Object.entries(steps[i - 1] ?? {})) assert.ok(now[name]! >= share, `${name} geht bei ${FLAGS[i]} zurück`); });
  assert.deepEqual(steps.map((s) => s["aufloesen-6"]), [undefined, undefined, undefined, undefined, undefined, 0.38, 0.48, 1]);
  assert.deepEqual(steps.at(-1), Object.fromEntries(Object.keys(world.dissolves).map((n) => [n, 1])), "am Ende bleibt etwas halb stehen");
});

test("FA-E-91: Am Abendplatz schaltet kein Raumteil ab, bevor der letzte seiner Einträge an der Reihe ist", () => {
  const shown = (flags: readonly string[]) => evalCondition(room.parts!["stadt-1"]!.visibleIf!, stateWith(flags));
  assert.ok(shown(FLAGS.slice(0, 4)), "verschwindet zu früh");
  assert.ok(!shown(FLAGS.slice(0, 5)));
});

test("FA-E-91: Am Abendplatz ist jedes Auflösen fertig, bevor die Kamera wegschneidet", () => {
  assert.ok(doneAt(flagAt("s6w5-b", "b"), "aufloesen-1") < markAt("s6w5-b", "m9"));
  for (const [i, name] of ROW.entries()) assert.ok(doneAt(flagAt("s6w5-b", i ? `c${i + 1}` : "c"), name) < markAt("s6w5-b", "m10"), name);
  assert.ok(flagAt("s6w5-b", "d") + world.dissolves["aufloesen-6"]!.sec * 0.38 < flow("s6w5-b").t);
  const f = flagAt("s6w5-b-still", "f"), cut = markAt("s6w5-b-still", "m2");
  assert.ok(doneAt(f, "aufloesen-7") < cut);
  assert.ok(doneAt(f, "aufloesen-6", 0.48) < cut);
});
