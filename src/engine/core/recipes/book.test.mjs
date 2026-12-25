// Tests für die Seiten des Rezeptbuchs (FA-G-03, FA-G-05): Meilensteine, feste Seiten, Questgegenstände, Spielstand.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyContentIndex } from "../content/load.ts";
import { createRuntime } from "../runtime/runtime.ts";
import { memorySaveStore } from "../save/saveStore.ts";
import { bookSpreads, unlockedRecipes } from "./book.ts";

const item = (id, type) => [id, { def: { id, name: id, description: id, type, ...(type === "quest" && { maxCount: 1 }) }, file: "" }];
const recipe = (id, page, unlockedBy, result = id) => [id, { def: { id, name: id, result, unlockedBy, page, summary: `Wirkung ${id}.` }, file: "" }];

/** Wie im Spiel: Seite 1 und 2 vom Prolog, 3 und 4 mit zwei späteren Vorlesungen. Alphabetisch läge `aether` vorn. */
function content(recipes = [
  recipe("aether", 4, "vorlesung-zwei"), recipe("leim", 1, "buch"), recipe("stein", 3, "vorlesung-eins"), recipe("wasser", 2, "buch"),
]) {
  const def = {
    id: "r", walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } }, spawns: { start: { x: 300, y: 900, facing: "right" } }, hotspots: {},
  };
  return {
    ...emptyContentIndex(),
    game: { player: "figur-a", defaults: {}, text: { minMs: 1500, msPerChar: 70 } },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", name: "Figur A", speed: 300, height: 300 }, file: "" }]]),
    items: new Map([...["leim", "wasser", "stein", "aether"].map((id) => item(id, "alchemie")), item("siegel", "quest")]),
    recipes: new Map(recipes),
  };
}
const start = (c, store = memorySaveStore()) => createRuntime(c, { room: "r", spawn: "start" }, [], store);
/** Je Doppelseite `links|rechts`, leere Seiten als `-`. */
const book = (c, rt) => bookSpreads(c, rt.state).map(({ left, right }) => [left, right].map((p) => p.recipe?.id ?? "-").join("|"));

test("FA-G-03: jeder Meilenstein bringt seine Rezepte, frühere bleiben auf ihrer Seite, Lücken bleiben leer", () => {
  const c = content(), rt = start(c);
  assert.deepEqual(book(c, rt), [], "vor dem ersten Meilenstein keine Seite");
  rt.setFlag("buch");
  assert.deepEqual(book(c, rt), ["leim|wasser"]);
  rt.setFlag("vorlesung-zwei");
  assert.deepEqual(book(c, rt), ["leim|wasser", "-|aether"], "Seite 3 ist gesperrt und verrät nichts");
  rt.setFlag("vorlesung-eins");
  assert.deepEqual(book(c, rt), ["leim|wasser", "stein|aether"]);
  assert.deepEqual(unlockedRecipes(c, rt.state).map((r) => r.id), ["leim", "wasser", "stein", "aether"]);
});

test("FA-G-03: eine gesperrte Seite sieht genauso aus wie eine ohne Rezept", () => {
  const c = content(), rt = start(c);
  rt.setFlag("vorlesung-zwei");
  const [first, second] = bookSpreads(c, rt.state);
  assert.deepEqual(first, { left: { page: 1, held: 0 }, right: { page: 2, held: 0 } });
  assert.deepEqual(second.left, { page: 3, held: 0 });
});

test("FA-G-01: die Seite nennt den Bestand, nach craft einen mehr", () => {
  const c = content(), rt = start(c);
  rt.setFlag("buch");
  const held = () => bookSpreads(c, rt.state).map((s) => [s.left.held, s.right.held]);
  assert.deepEqual(held(), [[0, 0]]);
  rt.dispatch({ type: "craft", recipe: "wasser" });
  rt.dispatch({ type: "craft", recipe: "wasser" });
  assert.deepEqual(held(), [[0, 2]]);
});

test("FA-G-05: alle Rezepte freigeschaltet: 0 Questgegenstände, auch wenn ein ungültiges Rezept einen nennt", () => {
  const c = content([recipe("leim", 1, "buch"), recipe("siegel", 2, "buch"), recipe("ohne", 3, "buch", "fehlt")]), rt = start(c);
  rt.setFlag("buch");
  assert.deepEqual(book(c, rt), ["leim|-"]);
  for (const r of unlockedRecipes(c, rt.state)) assert.deepEqual(rt.dispatch({ type: "craft", recipe: r.id }), { ok: true });
});

test("FA-G-03: nach Speichern und Laden dieselben Seiten, auch in einem Stand aus der Zeit vor den Rezepten", () => {
  const c = content(), store = memorySaveStore(), rt = start(c, store);
  rt.setFlag("buch");
  rt.dispatch({ type: "craft", recipe: "leim" });
  assert.deepEqual(rt.dispatch({ type: "save" }), { ok: true });
  const later = start(c, store);
  assert.deepEqual(later.dispatch({ type: "load" }), { ok: true });
  assert.deepEqual(bookSpreads(c, later.state), bookSpreads(c, rt.state));

  const before = content([]), oldStore = memorySaveStore(), old = start(before, oldStore);
  old.setFlag("buch");
  assert.deepEqual(old.dispatch({ type: "save" }), { ok: true });
  const now = start(c, oldStore);
  assert.deepEqual(now.dispatch({ type: "load" }), { ok: true });
  assert.deepEqual(book(c, now), ["leim|wasser"]);
});
