import assert from "node:assert/strict";
import { test } from "node:test";
import { whyNot } from "./shelf.ts";
import { createSlots, slotKey, type Slot } from "./slots.ts";
import { open, pausing, playing, quiet, saved, STATE, type Setup } from "./testSession.ts";
import { memoryStorage } from "./testing.ts";

const LONG = { playedMs: 40 * 60_000 }, played = (run: string, more = {}) => saved({}, { run, ...LONG, ...more });
const names = (setup: Setup) => pausing(setup).shelf.list().map((s) => [s.slot, s.about ? "da" : "leer", s.problem !== undefined]);

test("FA-E-59: Drei Plätze mit verschiedenen Ständen laden nach dem Neuladen in jedem Feld gleich", (t) => {
  quiet(t);
  const page = pausing({ slots: { auto: saved() } }), { runtime } = page.host, wanted: unknown[] = [];
  for (const [i, flag] of (["a", "b", "c"] as const).entries()) {
    runtime.state.flags.add(`probe.${flag}`);
    runtime.state.player.x = STATE.player.x + i;
    assert.equal(page.shelf.keep(String(i + 1) as "1"), undefined);
    wanted.push({ ...STATE, player: { ...STATE.player, x: STATE.player.x + i, facing: runtime.state.player.facing }, flags: ["probe.a", "probe.b", "probe.c"].slice(0, i + 1) });
  }
  const slots = Object.fromEntries((["auto", "1", "2", "3"] as Slot[]).map((slot) => [slot, page.at(slot)!]));
  for (const [i, slot] of ["1", "2", "3"].entries()) {
    const { state, start } = open({ slots, order: slot }).session;
    assert.deepEqual([state, start.resumed?.slot], [wanted[i], slot]);
  }
});

test("FA-E-59: Die Liste nennt Kapitel, Ort und Zeit, leere Plätze als leer und den Grund, wenn ein Stand nicht lädt", () => {
  const { shelf } = pausing({ slots: { auto: played("a"), 1: played("b"), 2: "{kaputt", 3: saved({ room: "abgerissen" }, LONG) } }), list = shelf.list();
  assert.deepEqual(list.map((s) => s.name), ["Automatischer Stand", "Vorheriges Spiel", "Platz 1", "Platz 2", "Platz 3"]);
  assert.deepEqual(list[2]!.about, { where: "Demo, Werkstatt", savedAt: "2026-12-27T20:00:00.000Z", playedMs: LONG.playedMs });
  assert.deepEqual([list[1]!.about, list[1]!.problem], [undefined, undefined]);
  assert.match(list[3]!.problem ?? "", /beschädigt/);
  assert.match(list[4]!.problem ?? "", /gibt es nicht mehr/);
});

test("FA-E-59: „Vor dem letzten Raumwechsel“ steht nur da, wenn er zum selben Spiel gehört wie der automatische Stand", () => {
  const raum = (auto: string, run: string) => names({ slots: { auto: played(auto), raum: played(run) } }).some(([slot]) => slot === "raum");
  assert.deepEqual([raum("a", "a"), raum("a", "b"), raum("", "")], [true, false, false]);
});

test("FA-E-59: „Vor dem letzten Raumwechsel“ fehlt, wenn seither ein früherer Stand geladen wurde: Er läge in der Zukunft", () => {
  const shown = (auto: number, raum: number) => names({ slots: { auto: played("a", { playedMs: auto }), raum: played("a", { playedMs: raum }) } }).some(([slot]) => slot === "raum");
  assert.deepEqual([shown(60_000, 50_000), shown(60_000, 60_000), shown(30_000, 50_000)], [true, true, false]);
});

test("FA-E-59: Speichern geht nur in Ruhe und sagt sonst kurz, warum nicht. Ein belegter Platz bleibt dann, wie er war", () => {
  const { shelf, host: { runtime }, at } = pausing({ slots: { auto: saved(), 1: played("a") } }), { state } = runtime, before = at("1");
  const now = (change: object) => whyNot({ busy: false, approaching: false, state: { ...state, ...change } as never });
  assert.deepEqual([now({}), now({ ended: true }), now({ dialog: {} }), now({ cutscenes: [{}] }), now({ board: {} }), now({ timing: {} })],
    [undefined, "Das Spiel ist zu Ende.", "Speichern geht nach dem Gespräch.", "Speichern geht nach der Szene.", "Speichern geht, sobald du das Brett weglegst.", "Speichern geht nach diesem Spiel."]);
  assert.deepEqual([whyNot({ state, busy: true, approaching: false }), whyNot({ state, busy: false, approaching: true })], ["Speichern geht gleich wieder.", "Speichern geht, sobald du stehst."]);
  state.player.path = [[1, 1]] as never;
  assert.deepEqual([shelf.keep("1")?.code, shelf.blocked(), at("1")], ["save.busy", "Speichern geht, sobald du stehst.", before]);
});

test("FA-E-59: Voller Speicher: Der Platz behält seinen Stand, und das Spiel sagt es", () => {
  const old = played("a"), storage = memoryStorage({ [slotKey("demo", "1")]: old }, old.length + 60), slots = createSlots({ storage, game: "demo" });
  const error = slots.put("1", { ...JSON.parse(old), label: { chapter: "x".repeat(200), place: "" } });
  assert.deepEqual([error?.code, storage.map.get(slotKey("demo", "1"))], ["stand.storage", old]);
  assert.equal(createSlots({ storage: undefined, game: "demo" }).put("1", JSON.parse(old))?.code, "stand.storage");
});

test("FA-E-59: Was aus dem jetzigen Stand wird, sagt das Menü so, wie es kommt: Er bleibt, ist zu kurz oder nicht gesichert", (t) => {
  quiet(t);
  const slots = { auto: played("a"), vorher: played("b") }, short = { ...slots, auto: saved({}, { run: "a" }) };
  const fates = [slots, short].map((s) => { const p = pausing({ slots: s }); return [p.shelf.fate(false), p.shelf.fate(true), p.session.isShort()]; });
  assert.deepEqual(fates, [["replaces", "replaces", false], ["short", "short", true]]);
  const page = pausing({ slots });
  page.host.runtime.state.flags.add("probe.neu");
  assert.deepEqual([page.shelf.fate(true), pausing({}).shelf.fate(true), pausing({}).shelf.fate(false)], ["lost", "lost", undefined]);
  // Und so kommt es: Platz 1 laden, etwas tun, dann liegt der lange Stand in „vorher“, ein kurzer nicht.
  for (const [setup, kept] of [[slots, slots.auto], [short, short.vorher]] as const) {
    const next = playing({ slots: { ...setup, 1: played("c") }, order: "1" });
    const { runtime } = next.host, { x, y } = runtime.state.player;
    assert.ok(runtime.dispatch({ type: "walkTo", point: [x, y] }).ok);
    runtime.setFlag("probe.neu");
    next.pass(2);
    assert.equal(next.at("vorher"), kept);
  }
});

test("FA-E-59: Laden gibt den Auftrag und lädt neu, das Hauptmenü lädt ohne Auftrag neu", () => {
  const page = pausing({ slots: { auto: saved(), 2: played("a") } });
  page.shelf.leave();
  assert.deepEqual([page.reloads, page.tab.map.size], [1, 0]);
  page.shelf.load("2");
  assert.deepEqual([page.reloads, page.tab.map.get("kabinett3d.auftrag.demo")], [2, "2"]);
});

test("FA-E-59: „Laden“ gibt es im Titel erst mit einem weiteren Stand, der lädt, und nie mit eigenem Anfang in der Adresse", (t) => {
  quiet(t);
  const has = (setup: Setup) => open(setup).session.loadable, slots = { auto: saved(), 1: saved() };
  assert.deepEqual([has({}), has({ slots: { auto: saved() } }), has({ slots }), has({ slots: { auto: "{", 1: saved() } }), has({ slots: { auto: saved(), 1: "{" } }), has({ slots, search: "?flags=a" })], [false, false, true, true, false, false]);
  const { session } = open({ slots, search: "?title=0" });
  assert.equal(session.shelf({} as never), undefined);
});
