// Eine Schicht löst nichts Gebackenes aus dem Spiel darunter auf (FA-E-91), Figuren und eigene Beigaben schon.
import assert from "node:assert/strict";
import test from "node:test";
import { inheritedDissolves } from "./dissolveInherited.ts";
import { joinWorlds } from "./layerWorld.ts";

const FILE = "world3d/halle/effekte.json", entry = (target: object) => ({ ...target, to: "staub", from: "oben", sec: 4 });
const below = { "world3d/halle/base.json": { assets: [{ id: "truhe" }] } }, extra = { "world3d/halle/beigabe.json": { schemaVersion: 1, assets: [{ id: "haufen", at: [300, 520] }] } };
const nodes = new Map([["truhe", ["part:truhe", "part:deckel"]], ["haufen", ["part:haufen"]]]);
const find = (dissolves: object, own: object = extra, base: object = below) => {
  const top = { ...own, [FILE]: { schemaVersion: 1, dissolves } };
  return inheritedDissolves(top, joinWorlds([base as never, top]).files, nodes).map((i) => `${i.level} ${i.code} ${i.file} ${i.path}`);
};

test("FA-E-91: In einem geerbten Raum darf sich eine Figur auflösen, deren Haufen die Schicht selbst hinstellt, und die Beigabe selbst", () => {
  assert.deepEqual(find({ mann: entry({ actor: "mann", leaves: "haufen" }), haufen: entry({ asset: "haufen" }), teil: entry({ node: "part:haufen" }) }), []);
});

test("FA-E-91: Ein geerbtes Modell und ein geerbter Knoten sind Fehler", () => {
  assert.deepEqual(find({ a: entry({ asset: "truhe" }) }), [`error dissolve.inherited ${FILE} dissolves.a.asset`]);
  assert.deepEqual(find({ b: entry({ node: "part:deckel" }) }), [`error dissolve.inherited ${FILE} dissolves.b.node`]);
});

test("FA-E-91: Was von einer Figur zurückbleibt, darf kein Modell aus dem Spiel darunter sein", () => {
  assert.deepEqual(find({ mann: entry({ actor: "mann", leaves: "truhe" }) }), [`error dissolve.inherited ${FILE} dissolves.mann.leaves`]);
});

test("FA-E-91: Im eigenen Raum der Schicht ist alles erlaubt", () => {
  assert.deepEqual(find({ a: entry({ asset: "truhe" }), b: entry({ node: "part:deckel" }) }, below, {}), []);
});
