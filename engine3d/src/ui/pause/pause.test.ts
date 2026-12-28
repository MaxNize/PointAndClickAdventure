import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { WORDS } from "../../hauptspiel/brand/words.ts";
import { backOf, entriesOf, type View } from "./entries.ts";
import { BEFORE_PAUSE, isPauseKey, listenForPause, mayPause } from "./open.ts";
import { askFresh, fateText, playedOf, whenOf } from "./words.ts";

const VIEWS: View[] = ["pause", "speichern", "laden", "ersetzen", "verlassen"], labels = (view: View, saves = true) => entriesOf(view, { saves }).map((e) => e.label);

test("FA-E-59: Das Pausenmenü bietet Weiterspielen, Speichern, Laden und Zum Hauptmenü, ohne Stände nur das Weiterspielen", () => {
  assert.deepEqual([labels("pause"), labels("pause", false)], [["Weiterspielen", "Speichern", "Laden", "Zum Hauptmenü"], ["Weiterspielen"]]);
  assert.deepEqual(entriesOf("pause", { saves: true, blocked: "Speichern geht nach dem Satz." }).map((e) => e.why), [undefined, "Speichern geht nach dem Satz.", undefined, undefined]);
  for (const view of ["ersetzen", "verlassen"] as const) assert.equal(labels(view)[0], "Abbrechen", "der harmlose Punkt steht vorn");
});

test("FA-E-59: Esc führt aus jeder Ansicht eine zurück, aus der Pause ins Spiel und aus der Liste des Titels zum Titel", () => {
  assert.deepEqual(VIEWS.map((v) => backOf(v, true)), [undefined, "pause", "pause", "speichern", "pause"]);
  assert.equal(backOf("laden", false), undefined);
});

test("FA-E-59: Esc öffnet die Pause erst, wenn sonst nichts offen ist: Fenster, Menü, Tafel, Buch, Hand und angehaltene Uhr gehen vor", () => {
  const may = (open: string | undefined, { started = true, held = false } = {}) => mayPause({ started, host: { held }, shows: (s) => s === open });
  assert.deepEqual([may(undefined), may(undefined, { started: false }), may(undefined, { held: true })], [true, false, false]);
  for (const what of BEFORE_PAUSE) assert.equal(may(what), false, what);
  // Heißt eines davon im Code einmal anders, schützte es niemand mehr.
  const code = ["../toolbar/Toolbar.tsx", "../../../../src/engine/render/ContextMenu/ContextMenu.tsx", "../../../../src/engine/render/RecipeBook/RecipeBook.tsx", "../../../../src/engine/render/Inventory/Inventory.tsx"].map((f) => fs.readFileSync(new URL(f, import.meta.url), "utf8")).join("\n");
  for (const name of BEFORE_PAUSE.flatMap((s) => s.match(/(?<=\.)[\w-]+|data-[\w-]+/g) ?? [])) assert.match(code, new RegExp(`(["\` ]${name}["\` ]|${name}=)`), name);
});

/** Eine Seite mit den zwei Wegen der Taste: erst hinunter (`capture`), dann, was offen ist, dann zurück hinauf. */
function pageOf(opened: { now: boolean }) {
  const ways: Record<"down" | "up", ((e: KeyboardEvent) => void)[]> = { down: [], up: [] };
  const page = { addEventListener: (_: string, act: (e: KeyboardEvent) => void, { capture }: { capture?: boolean }) => void ways[capture ? "down" : "up"].push(act) };
  let paused = 0, kept = 0;
  listenForPause(page as never, () => !opened.now, () => { paused++; }, new AbortController().signal);
  return { press(over = {}, between = () => {}) { const e = { key: "Escape", repeat: false, defaultPrevented: false, preventDefault: () => { kept++; }, ...over } as KeyboardEvent; for (const l of ways.down) l(e); between(); for (const l of ways.up) l(e); }, get paused() { return paused; }, get kept() { return kept; } };
}
test("FA-E-59: Schließt Esc gerade etwas, öffnet derselbe Druck nicht auch noch die Pause, der nächste schon", () => {
  const opened = { now: true }, page = pageOf(opened);
  page.press({}, () => { opened.now = false; });
  assert.equal(page.paused, 0);
  page.press({ repeat: true });
  page.press({ defaultPrevented: true });
  assert.equal(page.paused, 0, "gehalten oder schon vergeben zählt nicht");
  page.press();
  assert.deepEqual([page.paused, page.kept], [1, 1], "sonst schließt der Browser das neue Fenster mit derselben Taste");
  assert.deepEqual([isPauseKey({ key: "Escape", repeat: false, ctrlKey: true, altKey: false, metaKey: false })], [false]);
});

test("FA-E-59: Jeder Punkt des Pausenmenüs ist im Schriftzug des Spiels gezeichnet", () => {
  for (const label of VIEWS.flatMap((v) => labels(v))) assert.ok(label.toLocaleUpperCase("de") in WORDS, `${label}: in tools/brand/build.mjs ergänzen`);
});

test("FA-E-59: Zeiten lesen sich als Heute, Gestern oder mit Datum. Ohne brauchbare Zeit steht nichts da", () => {
  const now = new Date(2027, 0, 1, 9, 5);
  assert.deepEqual([new Date(2027, 0, 1, 8, 4), new Date(2026, 11, 31, 23, 59), new Date(2026, 11, 30, 7, 0)].map((d) => whenOf(d.toISOString(), now)), ["Heute, 08:04", "Gestern, 23:59", "30.12.2026, 07:00"]);
  assert.equal(whenOf("", now), "");
  assert.deepEqual([playedOf(59_000), playedOf(12 * 60_000), playedOf(125 * 60_000)], ["unter 1 Min. gespielt", "12 Min. gespielt", "2 Std. 5 Min. gespielt"]);
});

test("FA-E-59: Die Rückfrage vor einem neuen Spiel verspricht „Vorheriges Spiel“ nur, wenn der Stand dort auch hinkommt", () => {
  assert.match(askFresh({}), /bleibt als „Vorheriges Spiel“ liegen\.$/);
  assert.match(askFresh({ replaces: true }), /bleibt als „Vorheriges Spiel“ liegen und ersetzt das dortige\.$/);
  assert.match(askFresh({ isShort: true }), /unter 5 Minuten/);
  assert.doesNotMatch(askFresh({ isShort: true }), /Vorheriges Spiel/);
  assert.deepEqual((["kept", "replaces", "short", "lost"] as const).map((fate) => [/bleibt dein jetziger/.test(fateText(fate)), /ersetzt das dortige/.test(fateText(fate))]), [[true, false], [true, true], [false, false], [false, false]]);
});
