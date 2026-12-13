// Tests zur Asset-Galerie (FA-DEV-23): Einstellungen in `w.galerie` prüfen und speichern, Filter nach ID und Typ.
import test from "node:test";
import assert from "node:assert/strict";
import { emptySetup, setTool } from "../../../../setup/setup.ts";
import { activeItemType, changeSettings, DEFAULT_SETTINGS, filterGroups, itemTypes, parseSettings, storeSettings } from "./filter.ts";

test("FA-DEV-23: ohne w.galerie gilt die Vorgabe, ohne Fehler", () => {
  assert.deepEqual(parseSettings(undefined), { settings: DEFAULT_SETTINGS });
});

test("FA-DEV-23: gültige Einstellung wird gelesen und ohne Verlust wieder gespeichert", () => {
  const stored = { open: true, bg: "schach", size: "gross", q: "fig", typ: "quest" };
  const { settings, error } = parseSettings(stored);
  assert.equal(error, undefined);
  assert.deepEqual(settings, { open: true, background: "schach", size: "gross", query: "fig", itemType: "quest" });
  assert.deepEqual(storeSettings(settings), stored);
  assert.equal(storeSettings(DEFAULT_SETTINGS), undefined);
});

test("FA-DEV-23: falsche Form ergibt Vorgabe und Meldung", () => {
  for (const raw of [null, 3, "x", [], { bg: "rot" }, { open: "ja" }, { size: 2 }, { q: 1 }, { unbekannt: 1 }, { toString: 1 }, { constructor: {} }, JSON.parse('{"__proto__":1}'), JSON.parse('{"hasOwnProperty":"x"}')]) {
    const parsed = parseSettings(raw);
    assert.deepEqual(parsed.settings, DEFAULT_SETTINGS, JSON.stringify(raw));
    assert.equal(typeof parsed.error, "string", JSON.stringify(raw));
  }
});

test("FA-DEV-23: changeSettings ändert das aktuelle Setup, ohne Abweichung fehlt w.galerie", () => {
  const s = setTool("anderes", 1)(emptySetup("a"));
  const open = changeSettings({ open: true })(s);
  assert.deepEqual(open.tools, { anderes: 1, galerie: { open: true } });
  assert.deepEqual(changeSettings({ background: "dunkel" })(open).tools.galerie, { open: true, bg: "dunkel" });
  assert.deepEqual(changeSettings({ open: false })(open).tools, { anderes: 1 });
  // Eine ungültige Einstellung wird beim nächsten Ändern ersetzt.
  assert.deepEqual(changeSettings({ size: "klein" })(setTool("galerie", { bg: 1 })(s)).tools.galerie, { size: "klein" });
});

const tile = (kind, id, itemType) => ({ kind, key: `${kind}:${id}`, id, svg: "", file: "", errors: [], ...(itemType ? { itemType } : {}) });
const groups = [
  { group: "items", title: "", tiles: [tile("icon", "kugel", "quest"), tile("world", "kugel", "quest"), tile("icon", "trank", "alchemie")] },
  { group: "rooms", title: "", tiles: [tile("room", "kugelraum"), tile("room", "flur")] },
];
const ids = (gs) => gs.flatMap((g) => g.tiles.map((t) => t.key));

test("FA-DEV-23: Textfilter auf die ID ohne Groß- und Kleinschreibung, Typ nur für Gegenstände", () => {
  assert.deepEqual(ids(filterGroups(groups, { query: "", itemType: "" })), ids(groups));
  assert.deepEqual(ids(filterGroups(groups, { query: " KUGEL ", itemType: "" })), ["icon:kugel", "world:kugel", "room:kugelraum"]);
  assert.deepEqual(ids(filterGroups(groups, { query: "", itemType: "alchemie" })), ["icon:trank", "room:kugelraum", "room:flur"]);
  assert.deepEqual(filterGroups(groups, { query: "nichts", itemType: "" }).map((g) => g.tiles.length), [0, 0]);
  assert.deepEqual(itemTypes(groups), ["alchemie", "quest"]);
});

test("FA-DEV-23: Typ ohne passenden Gegenstand gilt als „alle“, statt alles wegzufiltern", () => {
  assert.equal(activeItemType(groups, "werkzeug"), "");
  assert.equal(activeItemType(groups, "quest"), "quest");
  assert.deepEqual(ids(filterGroups(groups, { query: "", itemType: "werkzeug" })), ids(groups));
});

test("FA-DEV-25: der Textfilter findet Props auch über Kategorie und Tags", () => {
  const prop = (id, category, tags) => ({ ...tile("prop", id), category, tags });
  const gs = [{ group: "props", title: "", tiles: [prop("hocker", "moebel", ["testraum", "Holz"]), prop("farn", "pflanzen", [])] }];
  assert.deepEqual(ids(filterGroups(gs, { query: "moebel", itemType: "" })), ["prop:hocker"]);
  assert.deepEqual(ids(filterGroups(gs, { query: " HOLZ ", itemType: "" })), ["prop:hocker"]);
  assert.deepEqual(ids(filterGroups(gs, { query: "pflanz", itemType: "" })), ["prop:farn"]);
  assert.deepEqual(ids(filterGroups(gs, { query: "farn", itemType: "alchemie" })), ["prop:farn"]);
  assert.deepEqual(ids(filterGroups(gs, { query: "nichts", itemType: "" })), []);
});
