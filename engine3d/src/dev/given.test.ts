import assert from "node:assert/strict";
import test from "node:test";
import { readRecord } from "../app/saving/record.ts";
import { SHORT_GAME_MS, SLOTS, type Slot } from "../app/saving/slots.ts";
import { playing, quiet, saved, STATE, type Setup } from "../app/saving/testSession.ts";
import { memoryStorage, type recordOf } from "../app/saving/testing.ts";
import { afterLoss, passFile, takeGiven } from "./given.ts";

type Slots = Partial<Record<Slot, string>>;
const HOUR = 3_600_000, own = saved({ flags: ["eigenes.spiel"] }, { run: "eigen", playedMs: HOUR });
const scene = (search = "?szene=probe", tab = memoryStorage(), replace = (_: string) => {}) => takeGiven({ game: { id: "demo", title: "Demo" }, build: "", figure: "lio", tab, search, replace, marks: async () => [{ id: "probe", group: "", label: "", step: 0, state: STATE }] });
const runIn = (text: string | undefined) => (JSON.parse(text!) as ReturnType<typeof recordOf>).run;

/** Öffnet die Seite, spielt länger als ein kurzes Spiel und gibt zurück, was danach auf den Plätzen liegt. */
function play(slots: Slots, setup: Setup = {}): Slots {
  const game = playing({ ...setup, slots }), { x, y } = game.host.runtime.state.player;
  assert.ok(game.host.runtime.dispatch({ type: "walkTo", point: [x, y] }).ok);
  game.pass(SHORT_GAME_MS / 1000);
  game.host.runtime.setFlag("probe.a");
  game.pass(2);
  assert.ok((JSON.parse(game.at("auto")!) as ReturnType<typeof recordOf>).playedMs > SHORT_GAME_MS);
  return Object.fromEntries(SLOTS.flatMap((slot) => { const text = game.at(slot); return text === undefined ? [] : [[slot, text]]; }));
}

test("FA-DEV-30, FA-E-56: Neuladen an einer Szene und weitere Sprünge kosten nie den eigenen Stand", async (t) => {
  quiet(t);
  const file = readRecord(saved({}, { playedMs: 2 * HOUR }), "demo");
  let slots = play({ auto: own }, { given: await scene() });
  assert.equal(slots.vorher, own);
  assert.match(runIn(slots.auto), /^test-[a-z0-9]{6,}$/);
  // Erst F5 an derselben Szene, dann eine Datei mit viel Spielzeit, dann wieder ein Sprung.
  for (const given of [await scene(), file, await scene()]) {
    const before = runIn(slots.auto);
    slots = play(slots, { given });
    assert.equal(slots.vorher, own);
    assert.match(runIn(slots.auto), /^test-/);
    assert.notEqual(runIn(slots.auto), before);
  }
  // Ein normales Spiel danach ebenso wenig, und der Auftrag `vorher` bringt den eigenen Stand zurück.
  const normal = play(slots, { order: "neu" });
  assert.deepEqual([normal.vorher, runIn(normal.auto).startsWith("test-")], [own, false]);
  const back = play(slots, { order: "vorher" });
  assert.deepEqual([back.vorher, runIn(back.auto)], [own, "eigen"]);
});

test("FA-DEV-30, FA-E-56: Nach einem Test zählt das normale Spiel wieder wie immer", async (t) => {
  quiet(t);
  const tested = play({}, { given: await scene() }), normal = play(tested, { order: "neu" });
  // War `vorher` leer, darf auch der Versuch dorthin. Das normale Spiel verdrängt ihn beim nächsten neuen.
  assert.equal(normal.vorher, tested.auto);
  assert.equal(play(normal, { given: await scene() }).vorher, normal.auto);
});

test("FA-DEV-30: Ein Auftrag nimmt die Szene aus der Adresse, ein einfaches Neuladen behält sie", async () => {
  const key = "kabinett3d.auftrag.demo", address = "?gfx=x&szene=probe&figur=vita";
  for (const order of ["neu", "vorher", "auto"]) {
    const tab = memoryStorage({ [key]: order }), replaced: string[] = [];
    assert.equal(await scene(address, tab, (s) => { replaced.push(s); }), undefined, order);
    // Der Auftrag selbst bleibt für die Sitzung liegen.
    assert.deepEqual([replaced, tab.map.get(key)], [["?gfx=x&figur=vita"], order]);
  }
  const never = () => assert.fail("Die Adresse bleibt");
  assert.ok((await scene(address, memoryStorage(), never))?.ok);
  assert.ok((await scene(address, memoryStorage({ [key]: "quatsch" }), never))?.ok);
  assert.equal(await scene("?gfx=x", memoryStorage({ [key]: "neu" }), never), undefined);
});

test("FA-DEV-30: Nach dem Verlust der Grafikkarte verspricht die Meldung an einer Szene nicht den letzten Stand", async (t) => {
  quiet(t);
  const at = "?szene=probe", tab = memoryStorage();
  assert.match(afterLoss(at, await scene(at)) ?? "", /wieder an der Szene/);
  // Eine Szene, die es nicht gibt, führt zum automatischen Stand, eine Datei gilt nur für ein Neuladen.
  assert.equal(afterLoss("?szene=quatsch", await scene("?szene=quatsch")), undefined);
  passFile(tab, "demo", own);
  assert.equal(afterLoss("", await scene("", tab)), undefined);
  assert.equal(afterLoss("", undefined), undefined);
});
