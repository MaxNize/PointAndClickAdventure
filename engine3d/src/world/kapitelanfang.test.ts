// Der Weg über jedes Kapitelende mit dem echten Inhalt von `gesamt`: Ende, Sichern, Neuladen, Lesen, Beginn. Endstände und Wege prüfen
// durchgehendKapitel1 bis durchgehendKapitel3.test.ts, jede Abbruchstelle src/app/saving/handOver.test.ts.
import assert from "node:assert/strict";
import test from "node:test";
import { toSavedState } from "@engine/core/save/saveState.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import { placeOfStart, setBeginning, startsAnew } from "../app/beginning.ts";
import { readGameOptions } from "../app/options.ts";
import { createAutosave } from "../app/saving/autosave.ts";
import { createSession } from "../app/saving/session.ts";
import { createSlots, slotKey } from "../app/saving/slots.ts";
import { memoryStorage } from "../app/saving/testing.ts";
import { createTitleGate } from "../ui/title/gate.ts";
import { chain, chapters, fullWays, play } from "./chainTesting.ts";

const { content } = chain;
type Storage = ReturnType<typeof memoryStorage>;
/** Eine geöffnete Seite bis zum ersten Bild. `begin` ist „Fortsetzen“: Es wartet, bis der Vorspann vorbei ist. */
function open(storage: Storage, order?: string) {
  const tab = memoryStorage(order === undefined ? {} : { "kabinett3d.auftrag.gesamt": order });
  const session = createSession({ game: { id: "gesamt", chapter: "Memento Auri" }, build: "test", players: ["vita"], options: readGameOptions(""), contentOf: () => content, chapters, storage, tab, gate: createTitleGate(0), reload() {} });
  const { state: saved, opens } = session, from = saved ? { saved, opens } : {}, runtime = createRuntime(content, placeOfStart(content, from));
  if (saved) setBeginning(runtime, { flags: [], items: [], saved }, undefined);
  const loaded = toSavedState(runtime.state), scenes: string[] = [], entered: string[] = [];
  runtime.events.on("cutsceneStarted", ({ cutscene }) => scenes.push(cutscene));
  runtime.events.on("roomEntered", ({ room }) => entered.push(room));
  const host = { runtime, clock: 60_000, onCommand: () => () => {} }, game = { ctx: { host }, player: { value: "vita" } } as never;
  return {
    session, runtime, loaded, scenes, entered,
    begin() {
      const autosave = createAutosave({ host, slots: createSlots({ storage, game: "gesamt" }), wrap: (state) => session.wrap(game, state), from: saved && { state: saved, continues: true, opens } });
      if (startsAnew(from)) runtime.start();
      autosave.arm();
      assert.ok(settle(runtime, DEFAULTS));
      autosave.update(1);
    },
    end() { const handOver = session.handOver(game)!; runtime.runEffects([{ type: "endGame" }]); return handOver.view.phase; },
  };
}
const at = (storage: Storage, slot: "auto" | "anfang") => JSON.parse(storage.map.get(slotKey("gesamt", slot))!) as { opens?: boolean; label: { chapter: string; place: string }; state: SavedState };

for (let next = 1; next < chapters.length; next++) {
  const { id, name, startRoom } = chapters[next]!, before = chapters[next - 1]!;
  test(`FA-E-94, FA-E-95: „${name}“ beginnt nach dem Neuladen mit jedem Feld seines Anfangs, und sein Vorspann läuft genau einmal`, (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { startSpawn } = before, { x, y, facing } = content.rooms.get(before.startRoom)!.def.spawns[startSpawn]!, flags = chapters.slice(1, next).map(({ since }) => since!);
    // Kurz vor dem Ende des Kapitels davor. Was der Spieler mitbringt, ändert am Übergang nichts.
    const storage = memoryStorage({ [slotKey("gesamt", "auto")]: JSON.stringify({ format: 1, game: "gesamt", run: "a", figure: "vita", playedMs: 5, label: { chapter: before.name, place: "" }, state: { schemaVersion: 1, room: "zimmer", player: { x, y, facing }, inventory: [], flags } }) });
    assert.equal(open(storage).end(), "leaving");
    const text = storage.map.get(slotKey("gesamt", "anfang")), { label, state } = at(storage, "auto");
    assert.deepEqual([label.chapter, label.place, state.room, storage.map.get(slotKey("gesamt", "auto"))], [name, name, startRoom, text]);

    const first = open(storage, "auto");
    assert.deepEqual([first.loaded, first.session.opens, first.session.start.chosen], [state, true, true]);
    first.begin();
    assert.equal(first.entered.filter((room) => room === startRoom).length, 1, `onEnter von ${startRoom}`);
    assert.equal(new Set(first.scenes).size, first.scenes.length, "keine Szene doppelt");
    assert.equal("opens" in at(storage, "auto"), false);

    // „Anfang des Kapitels“ lädt später genau diesen Stand, und derselbe Vorspann läuft noch einmal.
    const again = open(storage, "anfang");
    assert.deepEqual([again.loaded, again.session.opens], [state, true]);
    again.begin();
    assert.deepEqual([again.scenes, again.entered], [first.scenes, first.entered]);
    // Fortsetzen danach nicht
    const resumed = open(storage);
    assert.equal(resumed.session.opens, false, id);
  });
}

test("FA-E-94: Fehlt die Angabe zum Kapitelanfang in einem Raum ohne Ziel, läuft der Vorspann trotzdem", () => {
  const { startRoom, startSpawn, since } = chapters.at(-1)!, { x, y, facing } = content.rooms.get(startRoom)!.def.spawns[startSpawn]!;
  const of = (room: string, more = {}) => open(memoryStorage({ [slotKey("gesamt", "auto")]: JSON.stringify({ format: 1, game: "gesamt", run: "a", figure: "vita", state: { schemaVersion: 1, room, player: { x, y, facing }, inventory: [], flags: [since] }, ...more }) }));
  assert.deepEqual([of(startRoom).session.opens, of("zimmer").session.opens], [true, false]);
  assert.equal(of(startRoom, { opens: "ja" }).session.offer && "problem" in of(startRoom, { opens: "ja" }).session.offer!, true, "kaputt lädt nicht");
});

test("FA-E-94: Auch nach dem gespielten Schluss des Prologs steht der Anfang von Kapitel 1 im Speicher", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const storage = memoryStorage(), page = open(storage), { steps } = fullWays(0)[0]!, { runtime } = play(steps, undefined);
  assert.ok(runtime.state.ended);
  // Derselbe Endstand im Spiel der Seite
  setBeginning(page.runtime, { flags: [], items: [], saved: toSavedState(runtime.state) }, undefined);
  assert.equal(page.end(), "leaving");
  assert.deepEqual(new Set(at(storage, "auto").state.flags), new Set([...runtime.state.flags, chapters[1]!.since!]));
});
