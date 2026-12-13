// Tests zur Bühne des Testraums (FA-DEV-17): Das Studio ist ein vertragsgemäßer Raum, ein Raum des Inhalts wird zur
// Bühne ohne Handlung (stageRoom.ts, Grundlage für FA-DEV-24), der abgeleitete Inhalt hat genau die Bühne als Raum.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyContentIndex } from "../../../core/content/load.ts";
import { svgErrors } from "../../../core/content/svgChecks.ts";
import { parseContent } from "../../../core/schema/index.ts";
import { DEFAULT_DEPTH, emptySetup, place } from "../setup/setup.ts";
import { deriveContent, DEFAULT_GAME } from "./derive.ts";
import { stageFromRoom } from "./stageRoom.ts";
import { STAGE_ID, studioRoom, studioSvg } from "./studio.ts";

const contentWith = (rooms, extra = {}) => ({ ...emptyContentIndex(), rooms: new Map(rooms), ...extra });

test("FA-DEV-17: Studio-Raum erfüllt das Raum-Schema, abweichend nur die absichtlich ungültige ID", () => {
  const { def } = studioRoom(DEFAULT_DEPTH);
  assert.equal(def.id, STAGE_ID);
  assert.deepEqual(parseContent("room", { ...def, id: "studio" }, "studio").ok, true);
  const r = parseContent("room", def, "studio");
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors.map((e) => e.message.split(":")[0]), ["id"]);
});

test("FA-DEV-17: Studio-SVG besteht die Raum-SVG-Prüfung mit 0 Fehlern, ohne <text> und <style>", () => {
  const entry = studioRoom(DEFAULT_DEPTH);
  assert.deepEqual(svgErrors(contentWith([[STAGE_ID, entry]])), []);
  assert.doesNotMatch(studioSvg(), /<text|<style/);
  assert.match(studioSvg(), /viewBox="0 0 1920 1080"/);
  assert.deepEqual([...studioSvg().matchAll(/<g id="([^"]+)"/g)].map((m) => m[1]), ["layer-background"]);
});

test("FA-DEV-17: Studio übernimmt die Tiefe aus dem Setup", () => {
  const depth = { far: { y: 620, scale: 0.3 }, near: { y: 1000, scale: 1.4 } };
  assert.deepEqual(studioRoom(depth).def.depth, depth);
});

test("FA-DEV-17: stageFromRoom entfernt Hotspots, Ausgänge, onEnter und Platzierungen, Spawn start ist immer da", () => {
  const def = {
    schemaVersion: 1, id: "werkstatt", name: "Werkstatt", walkable: { outer: [[0, 600], [1000, 600], [1000, 1000], [0, 1000]] },
    depth: DEFAULT_DEPTH, spawns: { tuer: { x: 100, y: 900, facing: "right" } }, layers: { "layer-mid-tisch": { baseline: 800 } },
    hotspots: { "hotspot-tuer": { name: "Tür", walkTo: { x: 10, y: 900 }, exit: { room: "flur", spawn: "a" }, verbs: { look: [] } } },
    onEnter: [{ type: "setFlag", flag: "x" }], items: [{ item: "kugel", x: 1, y: 1, walkTo: { x: 1, y: 1 } }],
    characters: [{ character: "figur-a", x: 1, y: 1, facing: "front", walkTo: { x: 1, y: 1 }, verbs: { look: [] } }],
  };
  const stage = stageFromRoom({ def, svg: "<svg/>", file: "content/rooms/werkstatt/room.json" });
  assert.equal(stage.def.id, STAGE_ID);
  for (const key of ["hotspots", "onEnter", "items", "characters"]) assert.equal(key in stage.def, false, key);
  assert.deepEqual(stage.def.spawns.start, { x: 100, y: 900, facing: "right" });
  assert.deepEqual(stage.def.layers, def.layers);
  assert.equal(stage.svg, "<svg/>");
  const noSpawn = stageFromRoom({ def: { ...def, spawns: {} }, svg: "", file: "" });
  assert.deepEqual(noSpawn.def.spawns.start, { x: 500, y: 800, facing: "front" });
});

test("FA-DEV-17: abgeleiteter Inhalt hat nur die Bühne, die gewählte Figur als Spielfigur und game.json-Ersatz", () => {
  const base = contentWith([["testraum", { def: { id: "testraum" }, svg: "", file: "" }]], {
    characters: new Map([["figur-a", { def: { id: "figur-a" }, file: "" }]]),
  });
  const derived = deriveContent(base, emptySetup("figur-a"));
  assert.deepEqual([...derived.rooms.keys()], [STAGE_ID]);
  assert.deepEqual(derived.game, { ...DEFAULT_GAME, player: "figur-a" });
  assert.equal(derived.characters, base.characters);
  assert.equal(deriveContent(base, emptySetup("fehlt")).game.player, "");
  const game = { ...DEFAULT_GAME, title: "Eigenes", startRoom: "testraum", player: "figur-b" };
  assert.deepEqual(deriveContent({ ...base, game }, emptySetup("figur-a")).game, { ...game, startRoom: STAGE_ID, startSpawn: "start", player: "figur-a" });
  assert.equal(deriveContent(base, { ...emptySetup("figur-a"), stage: { kind: "room", id: "fehlt" } }).rooms.get(STAGE_ID).file, "testraum/studio");
});

test("FA-DEV-17: Platzierungen gefiltert, playerAt in die begehbare Fläche geholt, Werkzeug-Schritte angehängt", () => {
  const base = contentWith([], {
    characters: new Map([["figur-a", { def: {}, file: "" }], ["figur-b", { def: {}, file: "" }]]),
    items: new Map([["kugel", { def: {}, worldSvg: "<svg/>", file: "" }], ["trank", { def: {}, file: "" }]]),
  });
  const at = (ref, kind = "character") => ({ kind, ref, x: 500, y: 800, facing: "front" });
  const setup = [at("figur-a"), at("figur-b"), at("figur-b"), at("figur-x"), at("kugel", "item"), at("trank", "item")].reduce((s, p) => ({ ...s, placed: [...s.placed, p] }), emptySetup("figur-a"));
  const room = deriveContent(base, { ...setup, playerAt: { x: 960, y: 100, facing: "left" } }).rooms.get(STAGE_ID).def;
  assert.deepEqual(room.characters.map((c) => c.character), ["figur-b"]);
  assert.deepEqual(room.items.map((i) => i.item), ["kugel"]);
  assert.deepEqual(room.spawns.start, { x: 960, y: 600, facing: "left" });
  const step = (content, s) => ({ ...content, game: { ...content.game, title: `Schritt ${s.player}` } });
  assert.equal(deriveContent(base, place(at("kugel", "item"))(setup), [step]).game.title, "Schritt figur-a");
});

test("FA-DEV-17: gesetzte Assets außerhalb der begehbaren Fläche stehen am nächsten Punkt darin", () => {
  const base = contentWith([], {
    characters: new Map([["figur-a", { def: {}, file: "" }], ["figur-b", { def: {}, file: "" }]]),
    items: new Map([["kugel", { def: {}, worldSvg: "<svg/>", file: "" }]]),
  });
  const setup = { ...emptySetup("figur-a"), placed: [
    { kind: "character", ref: "figur-b", x: 960, y: 100, facing: "left" },
    { kind: "item", ref: "kugel", x: 2500, y: 800, facing: "front" },
  ] };
  const room = deriveContent(base, setup).rooms.get(STAGE_ID).def;
  assert.deepEqual(room.characters.map(({ x, y, walkTo }) => [x, y, walkTo]), [[960, 600, { x: 960, y: 600 }]]);
  assert.deepEqual(room.items.map(({ x, y, walkTo }) => [x, y, walkTo]), [[1880, 800, { x: 1880, y: 800 }]]);
});
