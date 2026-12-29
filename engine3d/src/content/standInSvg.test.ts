import assert from "node:assert/strict";
import test from "node:test";
import { validateContent } from "@engine/core/content/validate.ts";
import { readContent } from "../../../tools/content/readContent.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { withStandIns } from "./standInSvg.ts";

const demo = readContent(`${ROOT}content3d`).files, bare = Object.fromEntries(Object.entries(demo).filter(([file]) => !file.endsWith(".svg")));
const codes = (files: Record<string, unknown>) => validateContent(files).errors.map((e) => `${e.code} ${e.file}`);

test("FA-E-39: der Inhalt der Demo ohne eine einzige Zeichnung ist mit Ersatz fehlerfrei", () => {
  assert.ok(codes(bare).length > 10, "ohne Ersatz meldet der Kern die fehlenden Zeichnungen");
  assert.deepEqual(codes(withStandIns(bare)), []);
});

test("FA-E-39: vorhandene Zeichnungen und Clips bleiben, wie sie sind, in der Demo kommt nur Fehlendes dazu", () => {
  const filled = withStandIns(demo), added = Object.keys(filled).filter((file) => !(file in demo));
  for (const file of Object.keys(demo)) assert.equal(filled[file], demo[file], file);
  // Diese vier liegen nie in einem Raum, deshalb hat die Demo dafür keine Zeichnung.
  assert.deepEqual(added.sort(), ["funkenpulver", "splitter", "zahnrad-geoelt", "zahnrad"].map((id) => `content/items/${id}/world.svg`));
});

const clip = { loop: true, duration: 2, views: {} };
const figure = {
  "content/characters/gast/character.json": { schemaVersion: 1, id: "gast", name: "Gast", height: 350, speed: 200, textColor: "#ffffff", pivots: { side: {}, front: {}, back: {} } },
  "content/characters/gast/animations.json": { idle: clip, walk: clip, talk: clip },
};
const ofFigure = (files: Record<string, unknown>) => codes(files).filter((e) => e.includes("/characters/"));

test("FA-E-39: eine Figur nur für 3D besteht die Prüfung, eine fehlende Pflichtanimation fällt weiter auf", () => {
  assert.deepEqual(ofFigure(withStandIns(figure)), []);
  assert.deepEqual(ofFigure(withStandIns({ ...figure, "content/characters/gast/animations.json": { idle: clip, walk: clip } })), ["animation.required-missing content/characters/gast/animations.json"]);
  assert.deepEqual(figure["content/characters/gast/animations.json"].idle, clip);
});

test("FA-E-39: Deko und Gegenstände in Typordnern bekommen einen Ersatz, ungültiges JSON meldet weiter der Kern", () => {
  const files = {
    "content/props/moebel/stuhl/prop.json": { schemaVersion: 1, id: "stuhl", name: "Stuhl" },
    "content/items/quest/brief/item.json": { schemaVersion: 1, id: "brief", name: "Brief", description: "Ein Brief.", type: "quest", maxCount: 1 },
    "content/rooms/keller/room.json": { schemaVersion: 1, id: "keller" },
    "content/characters/niemand/character.json": 5,
  };
  assert.deepEqual([...new Set(codes(withStandIns(files)))].sort(), ["content.game-missing content/game.json", "content.schema content/characters/niemand/character.json", "content.schema content/rooms/keller/room.json"]);
});

test("FA-G-10: Ein Gegenstand ohne Zeichnung zeigt bis zu seinem Modell einen matten Ring, keine gefüllte Fläche", () => {
  const files = withStandIns({ "content/items/stein/item.json": {} }), icon = String(files["content/items/stein/icon.svg"]);
  assert.match(icon, /fill="none"/);
  assert.doesNotMatch(icon, /<rect|fill="#/);
});
