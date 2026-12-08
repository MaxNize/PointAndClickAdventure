// Tests zum Werkzeug „Assets einsetzen“ des Testraums (FA-DEV-18): Liste mit Grund für nicht setzbare Assets,
// „Alle aufstellen“ (Anzahl Akteure = Figuren + Gegenstände mit world.svg), „Setzen“, „Alle entfernen“ und der
// Schnipsel für room.json. Gerechnet auf dem abgeleiteten Inhalt wie im Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { deriveContent } from "../../../buehne/derive.ts";
import { STAGE_ID } from "../../../buehne/studio.ts";
import { emptySetup, place, setStage } from "../../../setup/setup.ts";
import { assetRows, lineUp, NO_WORLD_SVG, placeAsset, PLAYER_REASON, removeAll, slots, snippet, spanAt, stagePlacements } from "./einsetzen.ts";

const character = (name) => ({ def: { name }, svg: "<svg/>", file: "" });
const item = (name, worldSvg) => ({ def: { name }, ...(worldSvg ? { worldSvg } : {}), file: "" });
const base = (extra = {}) => ({
  rooms: new Map(), dialogs: new Map(), cutscenes: new Map(),
  characters: new Map([["figur-c", character("C")], ["figur-a", character("A")], ["figur-b", character("B")]]),
  items: new Map([["trank", item("Trank")], ["kugel", item("Kugel", "<svg/>")]]),
  ...extra,
});
/** Anzahl Akteure auf der Bühne: Spielfigur (falls es eine gibt) und alle gezeigten Platzierungen. */
const actorCount = (content) => (content.game.player ? 1 : 0) + stagePlacements(content).size;

test("FA-DEV-18: Liste: Figuren, dann Gegenstände nach ID, Spielfigur und Gegenstand ohne world.svg mit Grund", () => {
  const b = base();
  const content = deriveContent(b, place({ kind: "item", ref: "kugel", x: 500, y: 800, facing: "front" })(emptySetup("figur-b")));
  const rows = assetRows(b, content);
  assert.deepEqual(rows.map((r) => r.key), ["figur-figur-a", "figur-figur-b", "figur-figur-c", "gegenstand-kugel", "gegenstand-trank"]);
  assert.deepEqual(rows.map((r) => r.blocked), [undefined, PLAYER_REASON, undefined, undefined, NO_WORLD_SVG]);
  assert.deepEqual(rows.map((r) => r.onStage), [false, false, false, true, false]);
  assert.deepEqual(rows[3], { kind: "item", ref: "kugel", key: "gegenstand-kugel", name: "Kugel", onStage: true });
});

test("FA-DEV-18: Alle aufstellen: Anzahl Akteure = Anzahl Figuren + Anzahl Gegenstände mit world.svg", () => {
  const b = base();
  for (const player of ["figur-a", "figur-c", ""]) {
    const content = deriveContent(b, lineUp(b)(emptySetup(player)));
    assert.equal(actorCount(content), 3 + 1, `Spielfigur „${player}“`);
  }
  const ohneGegenstand = base({ items: new Map([["trank", item("Trank")]]) });
  assert.equal(actorCount(deriveContent(ohneGegenstand, lineUp(ohneGegenstand)(emptySetup("figur-a")))), 3);
});

test("FA-DEV-18: Alle aufstellen: gemeinsame Basislinie, gleichmäßig über die Breite, Spielfigur auf ihrem Platz", () => {
  const b = base();
  const next = lineUp(b)(place({ kind: "character", ref: "figur-a", x: 1, y: 1, facing: "left" })(emptySetup("figur-b")));
  // Studio: begehbar von x 40 bis 1880, Spawn start bei y 860. Vier Plätze im Abstand 460.
  assert.deepEqual(next.playerAt, { x: 730, y: 860, facing: "front" });
  assert.deepEqual(next.placed, [
    { kind: "character", ref: "figur-a", x: 270, y: 860, facing: "front" },
    { kind: "character", ref: "figur-c", x: 1190, y: 860, facing: "front" },
    { kind: "item", ref: "kugel", x: 1650, y: 860, facing: "front" },
  ]);
  assert.equal(next.placed.some((p) => p.ref === "figur-b"), false, "die Spielfigur zählt als ihr Exemplar");
});

test("FA-DEV-18: Plätze folgen der Breite der begehbaren Fläche auf Höhe der Basislinie", () => {
  const trapez = { outer: [[400, 600], [1500, 600], [1900, 1000], [0, 1000]] };
  assert.deepEqual(spanAt(trapez, 800), [200, 1700]);
  assert.deepEqual(spanAt(trapez, 600), [400, 1500]);
  assert.deepEqual(spanAt(trapez, 2000), [0, 1900], "ohne Schnitt die ganze Breite");
  const room = { walkable: trapez, depth: { far: { y: 600, scale: 0.5 }, near: { y: 1000, scale: 1 } }, spawns: { start: { x: 5, y: 800, facing: "left" } } };
  assert.deepEqual(slots(room, 2).map((p) => [p.x, p.y]), [[575, 800], [1325, 800]]);
  const raum = { def: { id: "werkstatt", ...room, schemaVersion: 1, name: "W" }, svg: "<svg/>", file: "" };
  const b = base({ rooms: new Map([["werkstatt", raum]]) });
  const next = lineUp(b)(setStage({ kind: "room", id: "werkstatt" })(emptySetup("figur-a")));
  assert.deepEqual(next.playerAt, { x: 388, y: 800, facing: "front" });
});

test("FA-DEV-18: Setzen auf den Platz aus der Aufstellung, Gegenstand ohne world.svg erscheint nicht, Alle entfernen", () => {
  const b = base();
  const s1 = placeAsset(b, "character", "figur-c")(emptySetup("figur-a"));
  assert.deepEqual(s1.placed, [{ kind: "character", ref: "figur-c", x: 1190, y: 860, facing: "front" }]);
  assert.deepEqual(placeAsset(b, "item", "trank")(s1), s1);
  const s2 = removeAll(lineUp(b)(s1));
  assert.deepEqual(s2.placed, []);
  assert.equal(s2.player, "figur-a");
  assert.equal(stagePlacements(deriveContent(b, s2)).size, 0, "zusätzliche Akteure: 0");
});

test("FA-DEV-18: Schnipsel für room.json mit ganzen Einheiten, Figur mit facing, Gegenstand ohne", () => {
  const b = base();
  const setup = [
    place({ kind: "character", ref: "figur-b", x: 300, y: 700, facing: "left" }),
    place({ kind: "item", ref: "kugel", x: 900, y: 2000, facing: "front" }),
  ].reduce((s, change) => change(s), emptySetup("figur-a"));
  const content = deriveContent(b, setup);
  assert.deepEqual(JSON.parse(snippet(content, "figur-figur-b")), { character: "figur-b", x: 300, y: 700, facing: "left" });
  // Außerhalb der begehbaren Fläche: Der Schnipsel zeigt die Stelle, an der der Gegenstand wirklich steht.
  assert.deepEqual(JSON.parse(snippet(content, "gegenstand-kugel")), { item: "kugel", x: 900, y: 1050 });
  assert.equal(snippet(content, "player"), undefined);
  assert.equal(content.rooms.get(STAGE_ID).def.items.length, 1);
});
