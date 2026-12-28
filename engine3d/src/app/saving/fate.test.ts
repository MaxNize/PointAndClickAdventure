import assert from "node:assert/strict";
import { test } from "node:test";
import { slotKey } from "./slots.ts";
import { pausing, quiet, saved } from "./testSession.ts";

const LONG = 40 * 60_000, played = (run: string, more = {}) => saved({}, { run, playedMs: LONG, ...more });
type Page = ReturnType<typeof pausing>;
const act = ({ host: { runtime } }: Page) => { const { x, y } = runtime.state.player; assert.ok(runtime.dispatch({ type: "walkTo", point: [x, y] }).ok); };
/** Ab jetzt ist der Speicher voll. */
const fill = (page: Page) => { page.storage.setItem = () => { throw Object.assign(new Error("voll"), { name: "QuotaExceededError" }); }; };
const inScene = ({ host }: Page) => { host.runtime.state.cutscenes.push({} as never); };

test("FA-E-59: Scheiterte das Sichern zuletzt, gilt das Spiel auch mitten in einer Szene nicht als gesichert", (t) => {
  quiet(t);
  for (const order of [undefined, "1"]) {
    const page = pausing({ slots: { auto: played("a"), 1: played("b") }, ...(order && { order }) });
    act(page);
    page.host.runtime.setFlag("probe.gesichert");
    page.pass(2);
    assert.equal(page.shelf.fate(true), order ? "short" : "kept");
    fill(page);
    page.host.runtime.setFlag("probe.fehlt");
    page.pass(2);
    assert.equal(page.shelf.fate(true), "lost", "in Ruhe");
    inScene(page);
    assert.equal(page.shelf.fate(true), "lost", "in der Szene");
  }
  // Ohne Fehlschlag genügt dort der Stand davor.
  const page = pausing({ slots: { auto: played("a") } });
  act(page);
  page.host.runtime.setFlag("probe.gesichert");
  page.pass(2);
  inScene(page);
  page.host.runtime.setFlag("probe.szene");
  assert.equal(page.shelf.fate(true), "kept");
});

test("FA-E-59: Geht das Sichern nach einem Fehlschlag wieder, gilt das Spiel wieder als gesichert", (t) => {
  quiet(t);
  const page = pausing({ slots: { auto: played("a") } }), { setItem } = page.storage;
  act(page);
  fill(page);
  page.host.runtime.setFlag("probe.a");
  page.pass(2);
  page.storage.setItem = setItem;
  page.pass(12);
  inScene(page);
  assert.equal(page.shelf.fate(true), "kept");
});

test("FA-E-59: Ein geladener Platz, auf dem noch nichts geschah, ist nicht in Gefahr: Er liegt ja noch dort", (t) => {
  quiet(t);
  // Auch wenn der automatische Stand dieselbe Nummer trägt, weil beide aus einem Durchgang stammen.
  for (const run of ["a", "b"]) {
    const page = pausing({ slots: { auto: saved({ flags: ["weiter"] }, { run: "a", playedMs: LONG }), 1: played(run) }, order: "1" });
    page.pass(2);
    assert.equal(page.shelf.fate(true), undefined);
    act(page);
    page.host.runtime.setFlag("probe.neu");
    assert.equal(page.shelf.fate(true), "lost", "noch nicht geschrieben");
    page.pass(2);
    assert.equal(page.shelf.fate(true), "short");
  }
  // Ein alter automatischer Stand ohne Nummer liegt genauso sicher.
  assert.equal(pausing({ slots: { auto: played("") } }).shelf.fate(true), "kept");
});

test("FA-E-59: Das Menü nennt es, wenn der jetzige Stand ein anderes „Vorheriges Spiel“ verdrängt", (t) => {
  quiet(t);
  const of = (vorher?: string, auto = played("a")) => {
    const page = pausing({ slots: { auto, ...(vorher && { vorher }) } }), { offer } = page.session;
    return [page.shelf.fate(false), page.session.replaces(), offer && "resume" in offer && offer.replaces === true];
  };
  assert.deepEqual([of(), of(played("b")), of("{kaputt"), of(played("a"))], [["kept", false, false], ["replaces", true, true], ["kept", false, false], ["kept", false, false]]);
  assert.deepEqual(of(JSON.stringify({ format: 9 })), ["replaces", true, true], "eine neuere Fassung ist auch etwas wert");
  assert.deepEqual(of(played("b"), saved({}, { run: "a" })), ["short", false, false]);
});

test("FA-E-59: Ein Platz, den ein anderer Tab seit dem Öffnen der Liste belegt hat, gilt beim Klick als belegt", () => {
  const { shelf, storage } = pausing({ slots: { auto: played("a") } });
  assert.deepEqual([shelf.list().find((s) => s.slot === "2")?.about, shelf.taken("2")], [undefined, false]);
  storage.setItem(slotKey("demo", "2"), played("b"));
  assert.equal(shelf.taken("2"), true);
  storage.setItem(slotKey("demo", "2"), "{kaputt");
  assert.equal(shelf.taken("2"), true, "auch wenn er sich nicht lesen lässt");
});
