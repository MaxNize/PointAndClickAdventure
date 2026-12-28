import assert from "node:assert/strict";
import test from "node:test";
import type { SavedState } from "@engine/core/schema/state.ts";
import type { Game } from "../app/game.ts";
import { readGameOptions } from "../app/options.ts";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { memoryStorage, recordOf } from "../app/saving/testing.ts";
import { createTitleGate } from "../ui/title/gate.ts";
import { content, newRuntime } from "../world/testWorld.ts";
import { currentRecord, fileName } from "./file.ts";
import { takeGiven } from "./given.ts";
import { createTools, watchGame } from "./tools.ts";

const spawn = Object.values(content.rooms.get("galerie")!.def.spawns)[0]!;
const STATE: SavedState = { schemaVersion: 1, room: "galerie", player: { x: spawn.x, y: spawn.y, facing: "left" }, inventory: [{ item: [...content.items.keys()][0]!, count: 1 }], flags: ["a.b"] };

function open({ begun = true, latest = undefined as SavedState | undefined, tab = memoryStorage() as ReturnType<typeof memoryStorage> | undefined } = {}) {
  const host = createRuntimeHost(newRuntime("galerie")), files: [string, string][] = [], opened: string[] = [], copied: string[] = [];
  const tools = createTools({
    game: { id: "demo" }, players: ["lio", "vita"], marks: async () => [], contentOf: () => content, tab,
    saves: { wrap: (_, state) => recordOf(state), latest: latest && recordOf(latest) },
    running: () => ({ game: { ctx: { host }, player: { value: "vita" } } as unknown as Game, begun }),
    page: { search: "?room=foyer&gfx=x", open: (s) => opened.push(s), download: (...file) => files.push(file), copy: async (text) => { copied.push(text); } },
  });
  return { tools, host, files, opened, copied, tab };
}
const begins = (tab: ReturnType<typeof memoryStorage> | undefined) => takeGiven({ game: { id: "demo", title: "Demo" }, build: "", figure: "", tab, search: "", replace: () => {}, marks: async () => [] });

test("FA-DEV-31: Gesichert und geladen ist in jedem Feld derselbe Stand, und er gilt für genau ein Neuladen", async () => {
  const from = open({ begun: false, latest: STATE }), to = open();
  from.tools.save();
  const [name, text] = from.files[0]!;
  assert.equal(name, "stand-demo-galerie-2026-12-27-200000.json");
  assert.equal(to.tools.load(text), undefined);
  assert.deepEqual(to.opened, ["?gfx=x"]);
  const given = await begins(to.tab);
  assert.deepEqual(given, { ok: true, record: recordOf(STATE) });
  assert.equal(await begins(to.tab), undefined);
  assert.equal(await from.tools.copy(), true);
  assert.deepEqual(from.copied, [text]);
});

test("FA-DEV-31: Eine ungültige Datei nennt ihren Code und ändert nichts", () => {
  const good = recordOf(STATE);
  for (const [text, code] of [["{", "stand.unreadable"], ["[]", "stand.unreadable"], [JSON.stringify({ ...good, state: undefined }), "stand.unreadable"], [JSON.stringify({ ...good, format: 9 }), "stand.newer"], [JSON.stringify({ ...good, format: 0 }), "stand.older"], [JSON.stringify({ ...good, game: "kapitel1" }), "stand.other-game"], [JSON.stringify(recordOf({ ...STATE, room: "weg" })), "stand.room-gone"]] as const) {
    const { tools, tab, opened } = open();
    assert.equal(tools.load(text)?.code, code, text.slice(0, 40));
    assert.deepEqual([tab!.writes, opened], [0, []]);
  }
  const locked = open({ tab: memoryStorage({}, 10) });
  assert.deepEqual([locked.tools.load(JSON.stringify(good))?.code, locked.opened], ["stand.storage", []]);
});

test("FA-DEV-31: Mitten im Weg, im Titel und nach dem Ende gilt der letzte automatische Stand, ohne ihn gibt es keinen", () => {
  const calm = open({ latest: STATE });
  assert.deepEqual([calm.tools.current()?.now, calm.tools.current()?.record.state.flags], [true, []]);
  const { x, y } = calm.host.runtime.state.player;
  assert.ok(calm.host.runtime.dispatch({ type: "walkTo", point: [x + 60, y] }).ok);
  assert.deepEqual(calm.tools.current(), { record: recordOf(STATE), now: false });
  assert.equal(open({ begun: false, latest: STATE }).tools.current()?.now, false);
  const none = open({ begun: false });
  none.tools.save();
  assert.deepEqual([none.tools.current(), none.files], [undefined, []]);
});

test("FA-DEV-30, FA-DEV-31: Der Sprung behält die Spielfigur, das Fenster hält die Uhr an, ein Stand ohne Zeit hat trotzdem einen Namen", () => {
  const { tools, opened, host } = open();
  tools.jump("applaus");
  assert.deepEqual(opened, ["?gfx=x&szene=applaus&figur=vita"]);
  const release = tools.hold();
  assert.equal(host.held, true);
  release();
  assert.equal(host.held, false);
  assert.equal(fileName({ ...recordOf(STATE), savedAt: "" }), "stand-demo-galerie.json");
});

test("FA-DEV-31: Ohne Titel lässt sich der Stand sofort sichern, mit Titel erst nach „Eintreten“", async () => {
  const game = { ctx: { host: createRuntimeHost(newRuntime("galerie")) }, player: { value: "lio" } } as unknown as Game;
  for (const [search, begins] of [["?room=galerie", true], ["?room=galerie&flags=a.b", true], ["?title=0", true], ["?ui=0", true], ["", false], ["?szene=applaus", false]] as const) {
    const gate = createTitleGate(0), running = watchGame(readGameOptions(search), gate, Promise.resolve(game)), found = () => { const { game: g, begun } = running(); return currentRecord({ wrap: (_, state) => recordOf(state), latest: undefined }, g, begun)?.now; };
    assert.equal(found(), undefined, "Das Spiel steht noch nicht");
    await Promise.resolve();
    assert.equal(found(), begins || undefined, search);
    gate.ready();
    gate.enter();
    await gate.entered;
    await Promise.resolve();
    assert.equal(found(), true, search);
  }
});
