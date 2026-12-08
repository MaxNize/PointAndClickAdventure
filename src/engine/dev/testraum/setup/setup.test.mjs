// Tests zum Setup des Testraums (FA-DEV-17): reine Änderungen und das Übernehmen der Posen aus der Laufzeit vor einem
// Neuaufbau (`captureSetup`, `takeOver` für FA-DEV-18).
import test from "node:test";
import assert from "node:assert/strict";
import { captureSetup, placedKey, takeOver } from "./capture.ts";
import { DEFAULT_DEPTH, emptySetup, movePlaced, place, removePlaced, sameStructure, setPlayer, setPlayerAt, setStage, setStudioDepth, setTool } from "./setup.ts";

const depth = { far: { y: 500, scale: 0.4 }, near: { y: 1000, scale: 1.2 } };
const state = (player, figures = []) => ({ player: { ...player, path: [] }, figures: new Map(figures) });

test("FA-DEV-17: Änderungen am Setup sind rein und ersetzen je kind und ref höchstens einen Eintrag", () => {
  const s0 = emptySetup("figur-a");
  const s1 = place({ kind: "character", ref: "figur-b", x: 1, y: 2, facing: "left" })(s0);
  const s2 = place({ kind: "character", ref: "figur-b", x: 3, y: 4, facing: "right" })(s1);
  assert.deepEqual(s0.placed, []);
  assert.deepEqual(s2.placed, [{ kind: "character", ref: "figur-b", x: 3, y: 4, facing: "right" }]);
  assert.deepEqual(movePlaced("character", "figur-b", { x: 9, y: 9, facing: "back" })(s2).placed, [{ kind: "character", ref: "figur-b", x: 9, y: 9, facing: "back" }]);
  assert.deepEqual(removePlaced("character", "figur-b")(s2).placed, []);
  assert.equal(setPlayer("figur-c")(s0).player, "figur-c");
  assert.deepEqual(setPlayerAt({ x: 5, y: 6, facing: "front" })(s0).playerAt, { x: 5, y: 6, facing: "front" });
  assert.equal("playerAt" in setPlayerAt(undefined)(setPlayerAt({ x: 5, y: 6, facing: "front" })(s0)), false);
});

test("FA-DEV-17: Bühne und Tiefe des Studios, Werkzeug-Einstellungen setzen und entfernen", () => {
  const s0 = emptySetup();
  assert.deepEqual(s0.stage, { kind: "studio", depth: DEFAULT_DEPTH });
  assert.deepEqual(setStudioDepth(depth)(s0).stage, { kind: "studio", depth });
  const room = setStage({ kind: "room", id: "testraum" })(s0);
  assert.deepEqual(setStudioDepth(depth)(room).stage, { kind: "room", id: "testraum" });
  const withTool = setTool("zeit", { tempo: 0.5 })(s0);
  assert.deepEqual(withTool.tools, { zeit: { tempo: 0.5 } });
  assert.deepEqual(setTool("zeit", undefined)(withTool).tools, {});
});

test("FA-DEV-17: sameStructure unterscheidet Aufstellung von Werkzeug-Einstellungen", () => {
  const s0 = emptySetup("figur-a");
  assert.equal(sameStructure(s0, setTool("zeit", 1)(s0)), true);
  assert.equal(sameStructure(s0, setPlayer("figur-b")(s0)), false);
  assert.equal(sameStructure(s0, setStudioDepth(depth)(s0)), false);
  assert.equal(sameStructure(s0, place({ kind: "item", ref: "kugel", x: 1, y: 1, facing: "front" })(s0)), false);
});

test("FA-DEV-17: captureSetup übernimmt die gerundete Pose der Spielfigur und bewegter gesetzter Figuren", () => {
  const s0 = place({ kind: "character", ref: "figur-b", x: 100, y: 700, facing: "front" })(emptySetup("figur-a"));
  const moved = { x: 300.4, y: 710.6, facing: "left", path: [], character: "figur-b" };
  const captured = captureSetup(s0, state({ x: 812.5, y: 900.2, facing: "right" }, [[placedKey({ kind: "character", ref: "figur-b" }), moved]]));
  assert.deepEqual(captured.playerAt, { x: 813, y: 900, facing: "right" });
  assert.deepEqual(captured.placed, [{ kind: "character", ref: "figur-b", x: 300, y: 711, facing: "left" }]);
  assert.equal("playerAt" in captureSetup(emptySetup(""), state({ x: 1, y: 1, facing: "front" })), false);
});

test("FA-DEV-17: takeOver (Grundlage für FA-DEV-18) macht eine gesetzte Figur zur Spielfigur, die bisherige steht an ihrer Stelle", () => {
  const s0 = place({ kind: "character", ref: "figur-b", x: 100, y: 700, facing: "left" })(emptySetup("figur-a"));
  const next = takeOver(s0, "figur-b", state({ x: 900, y: 800, facing: "front" }));
  assert.equal(next.player, "figur-b");
  assert.deepEqual(next.playerAt, { x: 100, y: 700, facing: "left" });
  assert.deepEqual(next.placed, [{ kind: "character", ref: "figur-a", x: 900, y: 800, facing: "front" }]);
  assert.equal(takeOver(s0, "figur-x", state({ x: 1, y: 2, facing: "front" })).player, "figur-a");
});
