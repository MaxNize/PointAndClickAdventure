// Tests zum Werkzeug „Assets einsetzen“ des Testraums (FA-DEV-18): Liste mit Grund für nicht setzbare Assets,
// „Alle aufstellen“ (Anzahl Akteure = Figuren mit character.svg + Gegenstände mit world.svg), „Setzen“, „Alle
// entfernen“, Übernehmen mit verstecktem Eintrag der Spielfigur und der Schnipsel für room.json (gültig nach Schema).
// Gerechnet auf dem abgeleiteten Inhalt wie im Browser. Die Lage der Plätze testet aufstellung/aufstellung.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyContentIndex } from "../../../../../core/content/load.ts";
import { parseContent } from "../../../../../core/schema/index.ts";
import { deriveContent } from "../../../buehne/derive.ts";
import { STAGE_ID } from "../../../buehne/studio.ts";
import { captureSetup, takeOver } from "../../../setup/capture.ts";
import { emptySetup, place, setPlayer, setStage } from "../../../setup/setup.ts";
import { assetRows, lineUp, lineUpPlan, NO_CHARACTER_SVG, NO_WORLD_SVG, placeAsset, PLAYER_REASON, removeAll, snippet, stagePlacements } from "./einsetzen.ts";

const character = (name, svg = "<svg/>") => ({ def: { name, height: 300 }, ...(svg ? { svg } : {}), file: "" });
const item = (name, worldSvg) => ({ def: { name }, ...(worldSvg ? { worldSvg } : {}), file: "" });
const base = (extra = {}) => ({
  ...emptyContentIndex(),
  characters: new Map([["figur-c", character("C")], ["figur-a", character("A")], ["figur-b", character("B")]]),
  items: new Map([["trank", item("Trank")], ["kugel", item("Kugel", "<svg/>")]]),
  ...extra,
});
const state = (player) => ({ player: { ...player, path: [] }, figures: new Map() });
/** Anzahl Akteure auf der Bühne: Spielfigur (falls es eine gibt) und alle gezeigten Platzierungen. */
const actorCount = (content) => (content.game.player ? 1 : 0) + stagePlacements(content).size;

test("FA-DEV-18: Liste: Figuren, dann Gegenstände nach ID, Spielfigur und Assets ohne SVG mit Grund", () => {
  const b = base({ characters: new Map([...base().characters, ["figur-d", character("D", null)]]) });
  const content = deriveContent(b, place({ kind: "item", ref: "kugel", x: 500, y: 800, facing: "front" })(emptySetup("figur-b")));
  const rows = assetRows(b, content);
  assert.deepEqual(rows.map((r) => r.key), ["figur-figur-a", "figur-figur-b", "figur-figur-c", "figur-figur-d", "gegenstand-kugel", "gegenstand-trank"]);
  assert.deepEqual(rows.map((r) => r.blocked), [undefined, PLAYER_REASON, undefined, NO_CHARACTER_SVG, undefined, NO_WORLD_SVG]);
  assert.deepEqual(rows.map((r) => r.onStage), [false, false, false, false, true, false]);
  assert.deepEqual(rows[4], { kind: "item", ref: "kugel", key: "gegenstand-kugel", name: "Kugel", onStage: true });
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

test("FA-DEV-18: Alle aufstellen lässt Figuren ohne character.svg aus, Setzen geht für sie nicht", () => {
  const b = base({ characters: new Map([...base().characters, ["figur-d", character("D", null)]]) });
  const next = lineUp(b)(emptySetup("figur-a"));
  assert.equal(next.placed.some((p) => p.ref === "figur-d"), false);
  assert.equal(actorCount(deriveContent(b, next)), 3 + 1);
  assert.deepEqual(placeAsset(b, "character", "figur-d")(emptySetup("figur-a")).placed, []);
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
  assert.equal(lineUpPlan(b, emptySetup("figur-b")).rows, 1);
});

test("FA-DEV-18: Alle aufstellen auf einem Raum als Bühne: Basislinie des Spawns start", () => {
  const def = {
    schemaVersion: 1, id: "werkstatt", name: "W", walkable: { outer: [[400, 600], [1500, 600], [1900, 1000], [0, 1000]] },
    depth: { far: { y: 600, scale: 0.5 }, near: { y: 1000, scale: 1 } }, spawns: { start: { x: 5, y: 800, facing: "left" } },
  };
  const b = base({ rooms: new Map([["werkstatt", { def, svg: "<svg/>", file: "" }]]) });
  const next = lineUp(b)(setStage({ kind: "room", id: "werkstatt" })(emptySetup("figur-a")));
  // Breite auf y 800: 200 bis 1700, vier Plätze im Abstand 375.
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

test("FA-DEV-18: Übernehmen nach Wechsel der Spielfigur: die bisherige steht einmal da, an ihrer aktuellen Stelle", () => {
  const b = base();
  // Spielfigur A, B setzen, B im Feld „Figur“ wählen: B bleibt versteckt in `placed`, dann läuft B woandershin.
  let s = placeAsset(b, "character", "figur-b")(emptySetup("figur-a"));
  s = setPlayer("figur-b")(captureSetup(s, state({ x: 960, y: 860, facing: "front" })));
  assert.equal(stagePlacements(deriveContent(b, s)).has("figur-figur-b"), false, "versteckt");
  assert.equal(s.placed.length > 0, true, "„Alle entfernen“ bleibt aktiv, solange etwas in placed steht");
  const walked = state({ x: 1500, y: 950, facing: "right" });
  s = placeAsset(b, "character", "figur-a")(captureSetup(s, walked));
  const next = takeOver(captureSetup(s, walked), "figur-a", walked);
  assert.equal(next.player, "figur-a");
  assert.deepEqual(next.placed.filter((p) => p.ref === "figur-b"), [{ kind: "character", ref: "figur-b", x: 1500, y: 950, facing: "right" }]);
  assert.deepEqual(stagePlacements(deriveContent(b, next)).get("figur-figur-b"), { kind: "character", ref: "figur-b", x: 1500, y: 950, facing: "right" });
  assert.deepEqual(removeAll(s).placed, [], "Alle entfernen nimmt auch den versteckten Eintrag mit");
});

test("FA-DEV-18: Schnipsel für room.json besteht das Raum-Schema, ganze Einheiten, Position wie auf der Bühne", () => {
  const b = base();
  const setup = [
    place({ kind: "character", ref: "figur-b", x: 300, y: 700, facing: "left" }),
    place({ kind: "item", ref: "kugel", x: 900, y: 2000, facing: "front" }),
  ].reduce((s, change) => change(s), emptySetup("figur-a"));
  const content = deriveContent(b, setup);
  const figure = JSON.parse(snippet(content, "figur-figur-b"));
  const ball = JSON.parse(snippet(content, "gegenstand-kugel"));
  assert.deepEqual(figure, { character: "figur-b", x: 300, y: 700, facing: "left", walkTo: { x: 300, y: 700 }, verbs: { look: [] } });
  // Außerhalb der begehbaren Fläche: Der Schnipsel zeigt die Stelle, an der der Gegenstand wirklich steht.
  assert.deepEqual(ball, { item: "kugel", x: 900, y: 1050, walkTo: { x: 900, y: 1050 } });
  const room = {
    schemaVersion: 1, id: "raum", name: "Raum", walkable: { outer: [[0, 600], [1920, 600], [1920, 1080]] },
    depth: { far: { y: 600, scale: 0.5 }, near: { y: 1040, scale: 1 } }, spawns: { start: { x: 960, y: 860, facing: "front" } },
    characters: [figure], items: [ball],
  };
  assert.deepEqual(parseContent("room", room, "room.json").errors ?? [], []);
  assert.equal(snippet(content, "player"), undefined);
  assert.equal(content.rooms.get(STAGE_ID).def.items.length, 1);
});
