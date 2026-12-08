// Tests zum Werkzeug „Animation auslösen“ des Testraums (FA-DEV-19): Liste mit fehlenden Teilen, Hinweise, Einstellung
// der Schleife aus der URL, Effekt für „Einmal“ und Blickrichtung über das Setup.
import test from "node:test";
import assert from "node:assert/strict";
import { emptySetup } from "../../../setup/setup.ts";
import { animationNote, animationRows, formatSeconds, loopState, loopText, missingParts, parseLoop, playOnce, turnTo } from "./animation.ts";

const track = (part) => ({ part, keyframes: [{ t: 0, rotate: 0 }] });
const ANIMATIONS = {
  idle: { loop: true, duration: 2, views: { side: { tracks: [track("kopf")] }, front: { tracks: [track("kopf")] }, back: { tracks: [] } } },
  wink: { loop: false, duration: 0.8, views: { side: { tracks: [track("arm"), track("hand"), track("arm")] } } },
};
const PARTS = { side: new Set(["kopf"]), front: new Set(["kopf"]), back: new Set() };

test("FA-DEV-19: je Animation Dauer, Schleife laut Datei, definierte Ansichten und fehlende Teile", () => {
  assert.deepEqual(animationRows(ANIMATIONS, (v) => PARTS[v]), [
    { name: "idle", duration: 2, loop: true, views: ["side", "front", "back"], missing: [] },
    { name: "wink", duration: 0.8, loop: false, views: ["side"], missing: [{ view: "side", parts: ["arm", "hand"] }] },
  ]);
  assert.deepEqual(animationRows(undefined, () => new Set()), []);
});

test("FA-DEV-19: fehlende Teile nur aus der Ansicht, sortiert und ohne Doppelte", () => {
  assert.deepEqual(missingParts(ANIMATIONS.wink, "side", new Set(["hand"])), ["arm"]);
  assert.deepEqual(missingParts(ANIMATIONS.wink, "back", new Set()), []);
  assert.deepEqual(missingParts(ANIMATIONS.idle, "front", new Set(["kopf"])), []);
});

test("FA-DEV-19: Hinweis ohne Akteur, für Gegenstände und ohne animations.json", () => {
  const entry = { def: {}, file: "", animations: ANIMATIONS };
  assert.equal(animationNote({ kind: "character", ref: "a" }, entry), undefined);
  assert.match(animationNote(undefined, undefined), /Kein Akteur/);
  assert.match(animationNote({ kind: "item", ref: "x" }, undefined), /Gegenstände/);
  assert.match(animationNote({ kind: "character", ref: "a" }, { ...entry, animations: undefined }), /Keine animations\.json/);
});

test("FA-DEV-19: Einstellung der Schleife nur als { actor, name } mit Text", () => {
  assert.deepEqual(parseLoop({ actor: "player", name: "walk" }), { actor: "player", name: "walk" });
  assert.deepEqual(parseLoop({ actor: "player", name: "walk", extra: 1 }), { actor: "player", name: "walk" });
  for (const bad of [undefined, null, "walk", 3, [], {}, { actor: "player" }, { actor: "", name: "walk" }, { actor: "player", name: 1 }])
    assert.equal(parseLoop(bad), undefined, JSON.stringify(bad));
});

test("FA-DEV-19: „Einmal“ ist playAnimation, für die Spielfigur ohne character", () => {
  assert.deepEqual(playOnce("player", { kind: "character", ref: "figur-a" }, "walk"), { type: "playAnimation", animation: "walk" });
  assert.deepEqual(playOnce("figur-figur-b", { kind: "character", ref: "figur-b" }, "talk"), {
    type: "playAnimation", animation: "talk", character: "figur-b",
  });
});

test("FA-DEV-19: Blickrichtung ändert nur facing, für Spielfigur und gesetzte Figur", () => {
  const setup = {
    ...emptySetup("figur-a"),
    playerAt: { x: 100, y: 900, facing: "right" },
    placed: [{ kind: "character", ref: "figur-b", x: 500, y: 800, facing: "front" }],
  };
  assert.deepEqual(turnTo("player", "back")(setup).playerAt, { x: 100, y: 900, facing: "back" });
  assert.deepEqual(turnTo("figur-figur-b", "left")(setup).placed, [{ kind: "character", ref: "figur-b", x: 500, y: 800, facing: "left" }]);
  assert.equal(turnTo("figur-unbekannt", "left")(setup), setup);
  const noPose = emptySetup("figur-a");
  assert.equal(turnTo("player", "left")(noPose), noPose);
});

test("FA-DEV-19: Dauer mit Dezimalkomma", () => {
  assert.equal(formatSeconds(0.8), "0,8 s");
  assert.equal(formatSeconds(2), "2 s");
});

test("FA-DEV-19: Schleife nur erzwungen, wenn es Akteur und Animation gibt, sonst sagt das Feld warum", () => {
  const loop = { actor: "player", name: "wink" };
  const ref = { kind: "character", ref: "figur-a" };
  assert.equal(loopState(undefined, ref, ANIMATIONS), "none");
  assert.equal(loopState(loop, undefined, ANIMATIONS), "off-stage");
  assert.equal(loopState(loop, ref, { idle: ANIMATIONS.idle }), "missing");
  assert.equal(loopState(loop, ref, undefined), "missing");
  assert.equal(loopState(loop, ref, ANIMATIONS), "running");
  assert.equal(loopText(undefined, "none"), "Keine Schleife.");
  assert.equal(loopText(loop, "running"), "Schleife: wink (player)");
  assert.match(loopText(loop, "missing"), /Animation fehlt/);
  assert.match(loopText(loop, "off-stage"), /nicht auf der Bühne/);
});
