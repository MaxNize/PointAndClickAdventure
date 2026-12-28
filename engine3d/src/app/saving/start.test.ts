import assert from "node:assert/strict";
import { setMaxListeners } from "node:events";
import test, { type TestContext } from "node:test";
import type { SavedState } from "@engine/core/schema/state.ts";
import { createTitleGate } from "../../ui/title/gate.ts";
import { content, newRuntime } from "../../world/testWorld.ts";
import { readGameOptions } from "../options.ts";
import { createRuntimeHost } from "../runtimeHost.ts";
import { createSession } from "./session.ts";
import { readRecord, type RecordResult } from "./record.ts";
import { slotKey, type Slot } from "./slots.ts";
import { opensItself } from "./start.ts";
import { memoryStorage, recordOf } from "./testing.ts";

const spawn = Object.values(content.rooms.get("galerie")!.def.spawns)[0]!;
const STATE: SavedState = { schemaVersion: 1, room: "galerie", player: { x: spawn.x, y: spawn.y, facing: "left" }, inventory: [], flags: [] };
const saved = (state: Partial<SavedState> = {}, more = {}) => JSON.stringify({ ...recordOf({ ...STATE, ...state }), ...more });

type Setup = { slots?: Partial<Record<Slot, string>>; search?: string; order?: string; known?: boolean; given?: RecordResult };
function open({ slots = {}, search = "", order, known = true, given }: Setup = {}) {
  const storage = memoryStorage(Object.fromEntries(Object.entries(slots).map(([slot, text]) => [slotKey("demo", slot as Slot), text])));
  const tab = memoryStorage(order === undefined ? {} : { "kabinett3d.auftrag.demo": order }), gate = createTitleGate(0);
  let reloads = 0;
  const session = createSession({ game: { id: "demo", title: "Demo" }, build: "test", players: ["lio", "vita"], options: readGameOptions(search), contentOf: () => (known ? content : undefined), storage, tab, gate, given, reload: () => { reloads++; } });
  return { session, storage, tab, gate, get reloads() { return reloads; } };
}
const quiet = (t: TestContext) => { for (const level of ["warn", "info"] as const) t.mock.method(console, level, () => {}); };

test("FA-E-57: Ohne Stand beginnt alles wie bisher, mit Stand in dessen Raum und mit dessen Figur", () => {
  const none = open().session;
  assert.deepEqual([none.state, none.offer, none.figure, none.canResume(), none.start.chosen], [undefined, undefined, undefined, false, false]);
  const { session, tab } = open({ slots: { auto: saved({}, { figure: "vita" }) } });
  assert.deepEqual([session.state, session.figure, session.canResume(), session.start.chosen], [STATE, "vita", true, false]);
  const { offer } = session;
  assert.ok(offer && "resume" in offer);
  assert.deepEqual([offer.chapter, offer.place, offer.note], ["Demo", "Werkstatt", undefined]);
  assert.equal(tab.map.size, 0);
});

test("FA-E-57: Eine Adresse mit eigenem Anfang liest keinen Stand und sichert keinen", () => {
  for (const search of ["?room=foyer", "?flags=a.b", "?items=kohle", "?title=0", "?ui=0"]) {
    const { session, storage } = open({ slots: { auto: saved() }, search }), host = createRuntimeHost(newRuntime());
    assert.deepEqual([session.state, session.offer, session.canResume()], [undefined, undefined, false], search);
    assert.equal(session.attach({ ctx: { host }, onFrame: () => () => {}, player: { value: "lio" } } as never), undefined, search);
    assert.equal(storage.writes, 0);
  }
});

test("FA-E-57: Ein Auftrag gilt genau einmal, auch wenn die Adresse ihn nicht braucht", () => {
  const neu = open({ slots: { auto: saved() }, order: "neu" });
  assert.deepEqual([neu.session.state, neu.session.offer, neu.session.start.chosen, neu.tab.map.size, neu.storage.writes], [undefined, undefined, true, 0, 0]);
  const load = open({ slots: { auto: saved(), raum: saved({ flags: ["a.b"] }) }, order: "raum" });
  assert.deepEqual([load.session.state?.flags, load.session.start.chosen], [["a.b"], true]);
  assert.equal(open({ order: "neu", search: "?title=0" }).tab.map.size, 0);
  assert.deepEqual(open({ slots: { auto: saved() }, order: "quatsch" }).session.state, STATE);
});

test("FA-E-58: Ein Stand, der nicht lädt, hält niemanden fest und bleibt liegen", (t) => {
  quiet(t);
  for (const [text, words] of [["{", /beschädigt/], [saved({ room: "weg" }), /gibt es nicht mehr/], [saved({}, { format: 9 }), /neueren Fassung/]] as const) {
    const page = open({ slots: { auto: text } }), { offer, state } = page.session;
    assert.ok(offer && "problem" in offer);
    assert.match(offer.problem, words);
    assert.equal(state, undefined);
    // Steht die Welt, geht es ohne Umweg hinein. Nach einer Störung hilft nur das Neuladen.
    page.gate.ready();
    offer.fresh();
    assert.deepEqual([page.gate.view.phase, page.reloads], ["opening", 0]);
    assert.equal(page.storage.map.get(slotKey("demo", "auto")), text);
    const failed = open({ slots: { auto: text } });
    failed.gate.fail("kaputt");
    failed.session.offer!.fresh();
    assert.deepEqual([failed.reloads, failed.tab.map.get("kabinett3d.auftrag.demo")], [1, "neu"]);
  }
});

test("FA-E-58: Der Titel öffnet sich nach dem Neuladen von selbst, aber nie an einem Stand vorbei, der nicht lädt", (t) => {
  quiet(t);
  const opens = (setup: Setup, players: number) => opensItself(open(setup).session.start, players), good = { slots: { vorher: saved() }, order: "vorher" };
  assert.deepEqual([opens({ order: "neu" }, 1), opens(good, 1), opens(good, 2)], [true, true, true]);
  // Ohne Auftrag hat niemand gewählt, und ein neues Spiel mit mehreren Figuren fragt noch nach ihnen.
  assert.deepEqual([opens({ slots: { auto: saved() } }, 1), opens({}, 1), opens({ order: "neu" }, 2)], [false, false, false]);
  for (const text of ["{", saved({ room: "weg" }), saved({}, { format: 9 })]) assert.equal(opens({ slots: { vorher: text }, order: "vorher" }, 1), false, text.slice(0, 40));
});

test("FA-E-58: Lädt der gewählte Stand nicht, geht es mit dem automatischen weiter, der Titel wartet und nennt den Grund", (t) => {
  quiet(t);
  const broken = saved({ room: "weg" }), given = readRecord(broken, "demo");
  for (const setup of [{ slots: { auto: saved(), 1: broken }, order: "1" }, { slots: { auto: saved(), vorher: "{" }, order: "vorher" }, { slots: { auto: saved() }, given }]) {
    const { session, storage } = open(setup), { offer } = session;
    assert.ok(offer && "resume" in offer);
    assert.match(offer.note ?? "", /(gibt es nicht mehr|beschädigt)\. Weiter geht es mit deinem automatischen Stand\.$/);
    assert.deepEqual([session.state, session.start.chosen, opensItself(session.start, 1), storage.writes], [STATE, false, false, 0]);
  }
  // Ohne brauchbaren automatischen Stand bleibt das neue Spiel, mit dem Grund des gewählten.
  for (const slots of [{}, { auto: "{" }]) {
    const { offer, start } = open({ slots, given }).session;
    assert.ok(offer && "problem" in offer);
    assert.match(offer.problem, /gibt es nicht mehr/);
    assert.equal(opensItself(start, 1), false);
  }
});

test("FA-DEV-30, FA-DEV-31: Ein mitgegebener Stand zählt wie ein neues Spiel, ein Auftrag geht ihm vor", (t) => {
  quiet(t);
  const auto = saved(), given = readRecord(saved({ flags: ["aus.datei"] }), "demo");
  const game = playing({ slots: { auto }, given }), { x, y } = game.host.runtime.state.player;
  assert.deepEqual([game.session.state?.flags, opensItself(game.session.start, 2), game.storage.writes, game.session.latest], [["aus.datei"], true, 0, undefined]);
  assert.ok(game.host.runtime.dispatch({ type: "walkTo", point: [x, y] }).ok);
  game.host.runtime.setFlag("probe.a");
  game.pass(2);
  assert.equal(game.at("vorher"), auto);
  assert.notEqual(JSON.parse(game.at("auto")!).run, "probe");
  assert.deepEqual(game.session.latest?.state.flags, ["probe.a"]);
  assert.deepEqual([open({ slots: { auto }, given, order: "neu" }).session.state, open({ slots: { auto }, given, search: "?room=foyer" }).session.state], [undefined, undefined]);
});

test("FA-E-58: Lädt der Inhalt nicht, bietet der Titel trotzdem „Neues Spiel“ an", (t) => {
  quiet(t);
  const page = open({ slots: { auto: saved() }, known: false });
  page.session.offer!.fresh();
  assert.deepEqual([page.reloads, page.storage.writes], [1, 0]);
});

const events = new EventTarget();
setMaxListeners(0, events);
/** Eine Sitzung mit laufendem Kern. `pass` rechnet Bilder zu 50 ms. */
function playing(setup: Setup) {
  Object.assign(globalThis, { addEventListener: events.addEventListener.bind(events), document: Object.assign(new EventTarget(), { hidden: true }) });
  const page = open(setup), host = createRuntimeHost(newRuntime("galerie")), frames = new Set<(t: { dt: number }) => void>();
  const autosave = page.session.attach({ ctx: { host }, onFrame: (l: (t: { dt: number }) => void) => { frames.add(l); return () => {}; }, player: { value: "lio" } } as never)!;
  autosave.arm();
  const at = (slot: Slot) => page.storage.map.get(slotKey("demo", slot));
  return { ...page, get reloads() { return page.reloads; }, host, at, pass(seconds: number) { for (let i = 0; i < seconds * 20; i++) { host.frame(50); for (const l of frames) l({ dt: 0.05 }); } } };
}

test("FA-E-56: Nur ein unverändert fortgesetzter Stand macht in „auto“ weiter, jeder andere Anfang hebt ihn auf", (t) => {
  quiet(t);
  const auto = saved(), other = saved({ flags: ["anderes.spiel"] }), lossy = saved({ inventory: [{ item: "weg", count: 1 }] });
  for (const [setup, vorher] of [[{ slots: { auto } }, undefined], [{ slots: { auto, 1: other }, order: "1" }, auto], [{ slots: { auto, vorher: other }, order: "vorher" }, auto], [{ slots: { auto }, order: "neu" }, auto], [{ slots: { auto: lossy } }, lossy]] as const) {
    const game = playing(setup), { x, y } = game.host.runtime.state.player;
    assert.ok(game.host.runtime.dispatch({ type: "walkTo", point: [x, y] }).ok);
    game.host.runtime.setFlag("probe.a");
    game.pass(2);
    assert.equal(game.at("vorher"), vorher, JSON.stringify(setup).slice(0, 60));
    assert.match(game.at("auto")!, /probe\.a/);
  }
});

test("FA-E-56: Beim Verlassen der Seite kommt der letzte Schritt noch in den Speicher, mit Ort, Codestand und Spielzeit", () => {
  const game = playing({ slots: { auto: saved() } });
  game.host.frame(500);
  game.host.runtime.setFlag("probe.a");
  events.dispatchEvent(new Event("pagehide"));
  const { state, build, figure, label, playedMs } = JSON.parse(game.at("auto")!) as ReturnType<typeof recordOf>;
  assert.deepEqual([state.flags, build, figure, label, playedMs], [["probe.a"], "test", "lio", { chapter: "Demo", place: content.rooms.get("galerie")!.def.name }, 1500]);
});

test("FA-E-57: Hat ein anderer Tab weitergespielt, lädt „Fortsetzen“ dessen Stand, genau einmal, und die alte Seite sichert nichts mehr", () => {
  const same = open({ slots: { auto: saved() } }), go = ({ session: { offer } }: ReturnType<typeof open>) => { assert.ok(offer && "resume" in offer); offer.resume(); };
  go(same);
  assert.deepEqual([same.reloads, same.tab.map.size], [0, 0]);

  const old = playing({ slots: { auto: saved() } }), hour = saved({ flags: ["stunde.spaeter"] });
  old.storage.map.set(slotKey("demo", "auto"), hour);
  go(old);
  old.host.runtime.setFlag("probe.a");
  old.pass(2);
  events.dispatchEvent(new Event("pagehide"));
  assert.deepEqual([old.reloads, old.tab.map.get("kabinett3d.auftrag.demo"), old.at("auto"), old.at("vorher")], [1, "auto", hour, undefined]);
  const next = open({ slots: { auto: hour }, order: "auto" });
  go(next);
  assert.deepEqual([next.session.state?.flags, next.session.start.chosen, next.reloads], [["stunde.spaeter"], true, 0]);

  // Ein anderer Platz bleibt gewählt, und ohne Stand oder mit gesperrtem Speicher gibt es nichts neu zu laden.
  const chosen = open({ slots: { auto: saved(), 1: saved() }, order: "1" }), gone = open({ slots: { auto: saved() } }), locked = open({ slots: { auto: saved() } });
  chosen.storage.map.set(slotKey("demo", "auto"), hour);
  gone.storage.map.clear();
  locked.storage.getItem = () => { throw new Error("gesperrt"); };
  for (const page of [chosen, gone, locked]) { go(page); assert.equal(page.reloads, 0); }
});

test("FA-E-56: Die Nummer des Durchgangs bleibt beim Fortsetzen gleich und ist bei jedem neuen Spiel eine andere", () => {
  const runOf = (setup: Setup) => {
    const game = playing(setup), { x, y } = game.host.runtime.state.player;
    assert.ok(game.host.runtime.dispatch({ type: "walkTo", point: [x, y] }).ok);
    game.host.runtime.setFlag("probe.a");
    game.pass(2);
    return (JSON.parse(game.at("auto")!) as ReturnType<typeof recordOf>).run;
  };
  assert.equal(runOf({ slots: { auto: saved() } }), "probe");
  const fresh = [runOf({}), runOf({ slots: { auto: saved() }, order: "neu" }), runOf({ slots: { auto: saved({}, { run: undefined }) } })];
  for (const run of fresh) assert.match(run, /^[a-z0-9]{6,}$/);
  assert.equal(new Set([...fresh, "probe"]).size, 4);
});
