// Vom Ende eines Kapitels ins nächste, an der Demo als erfundenem Spiel aus zwei Kapiteln. Mit dem echten Inhalt prüft es src/world/kapitelanfang.test.ts.
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { DEFAULTS, settle } from "../../../../tools/content/demoPlay.mjs";
import type { Chapter } from "../../world/chapters.ts";
import { content } from "../../world/testWorld.ts";
import { readRecord, type SaveRecord } from "./record.ts";
import type { Slot } from "./slots.ts";
import { events, open, playing, quiet, saved, type Setup } from "./testSession.ts";

const spawnOf = (room: string) => Object.keys(content.rooms.get(room)!.def.spawns)[0]!;
const chapters: readonly Chapter[] = [{ id: "eins", name: "Eins", startRoom: "werkstatt", startSpawn: spawnOf("werkstatt") }, { id: "zwei", name: "Zwei", since: "zwei.begonnen", startRoom: "foyer", startSpawn: spawnOf("foyer") }];
const LONG = 40 * 60_000, SLOTS = ["auto", "vorher", "raum", "anfang", "1"] as const;
const stand = (run: string, more = {}, state = {}) => saved(state, { run, playedMs: LONG, label: { chapter: "Eins", place: run }, ...more });
type Page = ReturnType<typeof playing>;
const start = (t: TestContext, setup: Setup) => { quiet(t); t.mock.timers.enable({ apis: ["setTimeout"] }); return playing({ chapters, ...setup }); };
const end = ({ host }: Page) => host.runtime.runEffects([{ type: "setFlag", flag: "probe.schluss" }, { type: "endGame" }]);
const record = (text: string | undefined): SaveRecord => { const read = readRecord(text ?? "", "demo"); assert.ok(read.ok, `${text}`); return read.record; };
const texts = (page: Page) => Object.fromEntries(SLOTS.flatMap((slot) => (page.at(slot) === undefined ? [] : [[slot, page.at(slot)!]]))) as Partial<Record<Slot, string>>;
/** Der Spieler tut etwas */
const act = ({ host: { runtime } }: Page) => { const { x, y } = runtime.state.player; assert.ok(runtime.dispatch({ type: "walkTo", point: [x, y] }).ok); };

test("FA-E-94: Am Kapitelende ist der neue Anfang gesichert, bevor die Seite nach dem Schleier neu lädt", (t) => {
  const old = stand("a"), page = start(t, { slots: { auto: old } });
  page.pass(1);
  assert.equal(page.handOver!.view.phase, "playing");
  end(page);
  const auto = record(page.at("auto"));
  assert.deepEqual([page.reloads, page.tab.map.size, page.handOver!.view.phase], [0, 0, "leaving"], "erst schreiben, dann der Schleier");
  assert.deepEqual([auto.opens, auto.run, auto.label, auto.state.room, auto.state.flags], [true, "a", { chapter: "Zwei", place: "Zwei" }, "foyer", ["probe.schluss", "zwei.begonnen"]]);
  assert.ok(auto.playedMs >= LONG + 1000, "die Spielzeit läuft weiter");
  assert.deepEqual([page.at("raum"), page.at("anfang"), page.at("vorher")], [old, page.at("auto"), undefined]);
  t.mock.timers.tick(799);
  assert.equal(page.reloads, 0);
  t.mock.timers.tick(1);
  assert.deepEqual([page.reloads, page.tab.map.get("kabinett3d.auftrag.demo")], [1, "auto"]);
});

test("FA-E-94: Der Übergang wirkt genau einmal, und danach sichert die alte Seite nichts mehr", (t) => {
  const page = start(t, { slots: { auto: stand("a") } });
  end(page);
  const { writes } = page.storage;
  page.handOver!.retry();
  end(page);
  // Der Spieler schließt oder verlässt die Seite im Schleier und noch einmal nach dem Auftrag zum Laden.
  const goAway = () => { page.host.runtime.setFlag("probe.a"); events.dispatchEvent(new Event("pagehide")); document.dispatchEvent(new Event("visibilitychange")); };
  goAway();
  page.pass(2);
  t.mock.timers.tick(5000);
  goAway();
  assert.deepEqual([page.reloads, page.storage.writes], [1, writes]);
});

test("FA-E-94: Wer im Schleier selbst einen Stand wählt, bekommt diesen", (t) => {
  const page = start(t, { slots: { auto: stand("a") } });
  end(page);
  page.tab.setItem("kabinett3d.auftrag.demo", "1");
  t.mock.timers.tick(800);
  assert.equal(page.tab.map.get("kabinett3d.auftrag.demo"), "1");
});

test("FA-E-94: Abbruch vor dem Schreiben, danach und beim Laden: Kein Stand geht verloren", (t) => {
  const old = stand("a"), other = stand("b"), page = start(t, { slots: { auto: old, vorher: other } });
  assert.deepEqual([page.at("auto"), open({ slots: texts(page), chapters }).session.opens], [old, false], "vor dem Schreiben");
  end(page);
  // Der Auftrag fehlt: Die Seite wurde im Schleier geschlossen, beim Laden oder erst im Vorspann. Jedes Mal beginnt das Kapitel von vorn.
  let slots = texts(page);
  for (const at of ["nach dem Schreiben", "beim Laden", "im Vorspann"]) {
    const next = open({ slots, chapters }), { offer, opens, state } = next.session;
    assert.deepEqual([opens, state], [true, record(slots.auto).state], at);
    assert.ok(offer && "resume" in offer && offer.chapter === "Zwei", at);
    slots = Object.fromEntries([...next.storage.map].map(([key, text]) => [key.split(".").at(-1)!, text]));
  }
  assert.deepEqual([slots.raum, slots.vorher], [old, other]);
});

test("FA-E-94: Voller Speicher: keinmal neu geladen, einmal `stand.storage`, alle Stände wie vorher. Noch ein Versuch gelingt, sobald Platz ist", (t) => {
  const slots = { auto: stand("a"), vorher: stand("b"), raum: stand("a", { playedMs: 5 }), 1: stand("c") }, full = Object.entries(slots).reduce((n, [slot, text]) => n + `kabinett3d.stand.demo.${slot}`.length + text.length, 0);
  const page = start(t, { slots, limit: full }), { warn } = console as unknown as { warn: { mock: { calls: { arguments: string[] }[] } } };
  end(page);
  t.mock.timers.tick(5000);
  const { view } = page.handOver!;
  assert.deepEqual([view.phase === "failed" && view.error.code, page.reloads, texts(page)], ["stand.storage", 0, slots]);
  assert.equal(warn.mock.calls.filter(({ arguments: [text] }) => text!.startsWith("stand.storage")).length, 1);
  page.storage.removeItem("kabinett3d.stand.demo.1");
  page.handOver!.retry();
  t.mock.timers.tick(800);
  assert.deepEqual([page.handOver!.view.phase, page.reloads, record(page.at("auto")).opens], ["leaving", 1, true]);
});

test("FA-E-94: Passt nur die Zugabe nicht mehr hinein, geht es ohne sie weiter", (t) => {
  const auto = stand("a"), page = start(t, { slots: { auto }, limit: 2 * auto.length + 150 });
  end(page);
  t.mock.timers.tick(800);
  assert.deepEqual([page.reloads, record(page.at("auto")).opens, page.at("anfang")], [1, true, undefined]);
});

test("FA-E-94: Ohne Raum für das nächste Kapitel lädt nichts neu, `stand.chapter-start` nennt den Grund", (t) => {
  const old = stand("a"), page = start(t, { slots: { auto: old }, chapters: [chapters[0]!, { ...chapters[1]!, startRoom: "weg" }] });
  end(page);
  t.mock.timers.tick(5000);
  const { view } = page.handOver!;
  assert.deepEqual([view.phase === "failed" && view.error.code, page.reloads, texts(page)], ["stand.chapter-start", 0, { auto: old }]);
});

test("FA-E-94: Ein anderes Spiel in `auto` bleibt als `vorher`, ob ein Platz, eine Szene oder eine Datei der Anfang war", (t) => {
  const b = stand("b"), a = stand("a", {}, { flags: ["probe.a"] });
  for (const setup of [{ slots: { auto: b, 1: a }, order: "1" }, { slots: { auto: b }, given: readRecord(a, "demo") }]) {
    quiet(t);
    const page = playing({ chapters, ...setup });
    end(page);
    assert.deepEqual([page.at("vorher"), page.at("raum"), page.at("1")], [b, undefined, setup.order && a]);
    assert.ok(record(page.at("auto")).state.flags.includes("probe.a"));
  }
});

test("FA-E-94: Spielte ein zweiter Tab weiter, liegt dessen Stand danach in `vorher`", (t) => {
  const old = stand("a"), other = stand("b"), page = start(t, { slots: { auto: old } });
  page.storage.setItem("kabinett3d.stand.demo.auto", other);
  end(page);
  assert.deepEqual([page.at("vorher"), page.at("raum"), record(page.at("auto")).run], [other, old, "a"]);
});

test("FA-E-94: Nach dem ersten Sichern gilt der Anfang nicht mehr, und `raum` hält noch das Ende des Kapitels davor", (t) => {
  const old = stand("a"), page = start(t, { slots: { auto: old } });
  end(page);
  const next = playing({ slots: texts(page), order: "auto", chapters });
  assert.equal(next.session.opens, true);
  // Der Vorspann führt in einen anderen Raum, erst dort ruht das Spiel.
  settle(next.host.runtime, DEFAULTS);
  next.host.runtime.runEffects([{ type: "changeRoom", room: "werkstatt", spawn: spawnOf("werkstatt") }]);
  settle(next.host.runtime, DEFAULTS);
  next.pass(2);
  assert.deepEqual([record(next.at("auto")).opens, record(next.at("auto")).state.room, next.at("raum")], [undefined, "werkstatt", old]);
  next.host.runtime.runEffects([{ type: "changeRoom", room: "galerie", spawn: spawnOf("galerie") }]);
  settle(next.host.runtime, DEFAULTS);
  next.pass(2);
  assert.equal(record(next.at("raum")).state.room, "werkstatt");
  // Auch wenn der Raum gar nichts ändert, bleibt `opens` nicht stehen.
  const quietRoom = [chapters[0]!, { ...chapters[1]!, startRoom: "galerie", startSpawn: spawnOf("galerie") }], other = playing({ slots: { auto: stand("a", {}, { flags: ["galerie.besucht", "hubert.in-werkstatt"] }) }, chapters: quietRoom });
  end(other);
  const still = playing({ slots: texts(other), chapters: quietRoom });
  assert.equal(still.session.opens, true);
  settle(still.host.runtime, DEFAULTS);
  still.pass(1);
  assert.deepEqual([record(still.at("auto")).opens, record(still.at("auto")).state], [undefined, record(other.at("auto")).state]);
});

test("FA-E-94: Einzelspiele, das letzte Kapitel und Adressen mit eigenem Anfang enden wie bisher", (t) => {
  quiet(t);
  const slots = { auto: stand("a") }, single = playing({ slots }), last = playing({ slots: { auto: stand("a", {}, { flags: ["zwei.begonnen"] }) }, chapters });
  for (const page of [single, last]) {
    const before = texts(page);
    end(page);
    assert.deepEqual([page.handOver?.view.phase, texts(page), page.reloads], [page === single ? undefined : "playing", before, 0]);
  }
  for (const search of ["?title=0", "?flags=a.b"]) assert.equal(open({ slots, search, chapters }).session.handOver({} as never), undefined, search);
});

test("FA-E-94: Ohne Speicher sagt der Titel vorher, dass es nach dem Kapitel nicht weitergeht", () => {
  const warnings = [open({ chapters }), open({ chapters, limit: 0 }), open(), open({ chapters, search: "?title=0" })].map(({ session }) => session.warning);
  assert.deepEqual(warnings, [undefined, undefined, undefined, undefined], "ein voller Speicher ist nicht gesperrt");
  const blocked = open({ chapters, blocked: true }).session.warning;
  assert.equal(blocked, "Dieser Browser lässt kein Speichern zu. Nach „Eins“ geht es deshalb nicht weiter.");
});

test("FA-E-95: „Anfang des Kapitels“ steht nur da, wenn er zu diesem Durchgang und zu diesem Kapitel gehört", (t) => {
  quiet(t);
  const second = { flags: ["zwei.begonnen"], room: "foyer" }, anfang = stand("a", { playedMs: LONG }, second);
  const shown = (auto: string, more: Setup = {}) => {
    const page = playing({ slots: { auto, anfang }, chapters, ...more }), shelf = page.session.shelf({ ctx: { host: page.host }, player: { value: "lio" } } as never)!;
    return shelf.list().filter(({ slot }) => slot === "anfang").map(({ name }) => name);
  };
  assert.deepEqual(shown(stand("a", { playedMs: LONG + 1 }, second)), ["Anfang des Kapitels"]);
  assert.deepEqual(shown(stand("b", { playedMs: LONG + 1 }, second)), [], "anderer Durchgang");
  assert.deepEqual(shown(stand("a", { playedMs: LONG - 1 }, second)), [], "seither ein früherer Stand geladen");
  assert.deepEqual(shown(stand("a", { playedMs: 3 * LONG })), [], "ein Platz aus dem Kapitel davor, darin lange gespielt");
  const single = playing({ slots: { auto: stand("a", { playedMs: LONG + 1 }, second), anfang } });
  assert.deepEqual(single.session.shelf({ ctx: { host: single.host }, player: { value: "lio" } } as never)!.list().map(({ slot }) => slot), ["auto", "vorher", "1", "2", "3"], "Einzelspiel");
});

test("FA-E-95: Der Kapitelanfang lädt beliebig oft, der laufende Stand geht nach `vorher`", (t) => {
  const page = start(t, { slots: { auto: stand("a") } });
  end(page);
  const { anfang } = texts(page), later = stand("a", { playedMs: 3 * LONG }, { flags: ["zwei.begonnen", "probe.spaeter"] });
  const again = playing({ slots: { auto: later, anfang: anfang! }, order: "anfang", chapters });
  assert.deepEqual([again.session.opens, again.session.state], [true, record(anfang).state]);
  settle(again.host.runtime, DEFAULTS);
  again.pass(1);
  assert.equal(again.at("auto"), later, "noch nichts getan");
  act(again);
  again.pass(2);
  assert.deepEqual([again.at("vorher"), again.at("anfang"), record(again.at("auto")).opens, record(again.at("auto")).run], [later, anfang, undefined, "a"]);
});
