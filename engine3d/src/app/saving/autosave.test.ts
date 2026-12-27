import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { toSavedState } from "@engine/core/save/saveState.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { content, newRuntime } from "../../world/testWorld.ts";
import { createRuntimeHost } from "../runtimeHost.ts";
import { createAutosave, RETRY } from "./autosave.ts";
import { createSlots, slotKey } from "./slots.ts";
import { memoryStorage, recordOf } from "./testing.ts";

type Options = { storage?: ReturnType<typeof memoryStorage>; room?: string; from?: (state: SavedState) => { state: SavedState; continues: boolean } };
const OLD = JSON.stringify(recordOf({ schemaVersion: 1, room: "foyer", player: { x: 1, y: 1, facing: "left" }, inventory: [], flags: ["alt.stand"] }));

function game({ storage = memoryStorage({ [slotKey("demo", "auto")]: OLD }), room = "werkstatt", from }: Options = {}) {
  const host = createRuntimeHost(newRuntime(room)), { runtime } = host, slots = createSlots({ storage, game: "demo" });
  const autosave = createAutosave({ host, slots, wrap: recordOf, from: from?.(toSavedState(runtime.state)) });
  const text = (slot: "auto" | "vorher" | "raum") => storage.map.get(slotKey("demo", slot));
  return {
    host, runtime, autosave, storage, text,
    saved: () => { const read = slots.read("auto"); return read?.ok ? read.record.state : undefined; },
    now: () => toSavedState(runtime.state),
    /** Bilder zu 50 ms, wie in startGame.ts: erst der Kern, dann das Sichern */
    pass(seconds: number) { for (let i = 0; i < seconds * 20; i++) { host.frame(50); autosave.update(0.05); } },
  };
}

test("FA-E-56: Im Titel und in der Eröffnung sichert nichts, auch nicht beim Verlassen der Seite", () => {
  const g = game();
  g.runtime.setFlag("probe.a");
  g.pass(2);
  g.autosave.flush();
  assert.equal(g.storage.writes, 0);
  // Ist das neue Spiel gerade erst losgegangen, ersetzt es den alten Stand noch nicht.
  g.autosave.arm();
  g.pass(2);
  g.autosave.flush();
  assert.deepEqual([g.storage.writes, g.text("auto")], [0, OLD]);
});

test("FA-E-56: Der erste Stand eines neuen Spiels legt den alten nach „vorher“, danach stimmt jedes Feld spätestens nach 1 s", () => {
  const g = game();
  g.autosave.arm();
  g.runtime.setFlag("probe.a");
  g.pass(0.05);
  assert.deepEqual([g.saved(), g.text("vorher")], [g.now(), OLD]);
  const { writes } = g.storage;
  for (const flag of ["probe.b", "probe.c", "probe.d"]) { g.runtime.setFlag(flag); g.pass(0.2); }
  assert.equal(g.storage.writes, writes, "höchstens einmal je Sekunde");
  g.pass(1);
  assert.deepEqual([g.storage.writes, g.saved()], [writes + 1, g.now()]);
  assert.equal(g.text("vorher"), OLD);
});

test("FA-E-56: Ein Weg sichert erst am Ziel, samt Standort und ohne Zeichen", () => {
  const g = game({ from: (state) => ({ state, continues: true }) }), { x, y } = g.runtime.state.player;
  g.autosave.arm();
  assert.ok(["-", "+"].some((sign) => g.runtime.dispatch({ type: "walkTo", point: [x + Number(`${sign}150`), y] }).ok));
  g.pass(0.1);
  assert.ok(g.runtime.state.player.path.length > 0);
  g.autosave.flush();
  assert.equal(g.storage.writes, 0);
  g.pass(6);
  assert.deepEqual([g.storage.writes, g.saved(), g.autosave.view.saved], [1, g.now(), 0]);
  assert.notEqual(g.now().player.x, x);
  assert.equal(g.text("vorher"), undefined, "fortgesetzt aus auto");
});

test("FA-E-56: Während Gespräch und Zwischensequenz entsteht kein Stand", () => {
  const dialog = game({ from: (state) => ({ state, continues: true }) });
  dialog.autosave.arm();
  dialog.runtime.startDialogAt([...content.dialogs.keys()][0]!);
  dialog.runtime.setFlag("probe.dialog");
  dialog.pass(3);
  assert.ok(dialog.runtime.state.dialog);
  const scene = game({ room: "buehne", from: (state) => ({ state, continues: true }) });
  scene.autosave.arm();
  scene.runtime.startCutsceneAt("applaus", 0);
  scene.runtime.setFlag("probe.szene");
  scene.pass(0.2);
  assert.ok(scene.runtime.state.cutscenes.length);
  for (const g of [dialog, scene]) { g.autosave.flush(); assert.equal(g.storage.writes, 0); }
});

test("FA-E-56: Nach dem Spielende bleibt der Stand davor", () => {
  const g = game({ from: (state) => ({ state, continues: true }) });
  g.autosave.arm();
  g.runtime.state.ended = true;
  g.runtime.setFlag("probe.ende");
  g.pass(2);
  g.autosave.flush();
  assert.equal(g.text("auto"), OLD);
});

test("FA-E-56: Der Stand vor dem Raumwechsel bleibt, bis der nächste Raum wechselt", () => {
  const g = game({ from: (state) => ({ state, continues: true }) });
  g.autosave.arm();
  g.runtime.setFlag("probe.a");
  g.pass(2);
  const before = g.text("auto");
  g.runtime.runEffects([{ type: "changeRoom", room: "galerie", spawn: Object.keys(content.rooms.get("galerie")!.def.spawns)[0]! }]);
  g.pass(1);
  assert.equal(g.saved()?.room, "werkstatt", "beim Betreten spricht jemand, also ruht das Spiel noch nicht");
  for (let i = 0; i < 20 && g.runtime.busy; i++) g.runtime.dispatch({ type: "skip" });
  g.pass(2);
  assert.deepEqual([g.saved()?.room, g.text("raum")], ["galerie", before]);
  g.runtime.setFlag("probe.c");
  g.pass(2);
  assert.equal(g.text("raum"), before);
});

test("FA-E-56: Voller Speicher: Der alte Stand bleibt, die Meldung kommt einmal, danach versucht es das Spiel wieder", (t: TestContext) => {
  const warn = t.mock.method(console, "warn", () => {}), g = game({ storage: memoryStorage({ [slotKey("demo", "auto")]: OLD }, OLD.length + 60) });
  g.autosave.arm();
  g.runtime.setFlag("probe.a");
  g.pass(RETRY * 2.5);
  assert.deepEqual([g.text("auto"), g.text("vorher"), g.autosave.view.problem?.code, warn.mock.callCount()], [OLD, undefined, "stand.storage", 1]);
});

test("FA-E-56: Ein Stand, den das Laden ablehnt, ersetzt keinen guten", (t: TestContext) => {
  t.mock.method(console, "warn", () => {});
  const g = game({ from: (state) => ({ state, continues: true }) });
  g.autosave.arm();
  g.runtime.state.player.x = -9000;
  g.runtime.setFlag("probe.a");
  g.pass(2);
  assert.equal(g.text("auto"), OLD);
});
