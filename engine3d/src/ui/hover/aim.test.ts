import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { content } from "../../world/testWorld.ts";
import { aimAt } from "./aim.ts";

const start = (room = "werkstatt") => {
  const r = createRuntime(content, { room, spawn: Object.keys(content.rooms.get(room)!.def.spawns)[0]! });
  r.setFlag("hubert.in-werkstatt");
  return r;
};
const at = (target?: string, more = {}) => ({ clockHeld: false, overRoom: true, target, ...more });

test("FA-E-38: Zeiger je Ziel: gehen, ansehen, nehmen, benutzen, reden, Ausgang", () => {
  const r = start();
  const kinds = [undefined, "oelkanne", "hotspot-spender", "hubert", "hotspot-tuer-foyer"].map((t) => aimAt(r, at(t)).cursor);
  assert.deepEqual(kinds, ["walk", "take", "use", "talk", "exit"]);
  assert.equal(aimAt(start("maschinenraum"), at("hotspot-lampen")).cursor, "look");
  assert.deepEqual(aimAt(r, at("hubert")), { cursor: "talk", target: "hubert", label: "Hubert", menu: true });
  assert.equal(aimAt(r, at(undefined, { overRoom: false })).cursor, "pointer");
});

test("FA-E-38: Mit einem Gegenstand in der Hand nennt der Zeiger beide, ohne zu verraten, ob es passt", () => {
  const r = start();
  assert.deepEqual(aimAt(r, at("hubert", { hand: "zahnrad" })), { cursor: "give", target: "hubert", label: "Zahnrad an Hubert geben" });
  assert.equal(aimAt(r, at("hotspot-fass", { hand: "zahnrad" })).label, "Zahnrad mit Funkenpulver-Fass benutzen");
  assert.deepEqual(aimAt(r, at(undefined, { hand: "zahnrad" })), { cursor: "pointer" });
});

test("FA-E-38: Beim Reden und während der Türfahrt geht es weiter, nach dem Ende nichts mehr. Dann leuchtet auch kein Ziel", () => {
  const r = start();
  assert.deepEqual(aimAt(r, at("hubert", { clockHeld: true })), { cursor: "skip" });
  r.runEffects([{ type: "say", text: "Moment." }]);
  assert.deepEqual(aimAt(r, at("hubert")), { cursor: "skip" });
  r.runEffects([{ type: "endGame" }]);
  while (!r.state.ended) r.tick(500);
  assert.deepEqual(aimAt(r, at("hubert")), { cursor: "pointer" });
});

test("FA-E-68: Am offenen Brett wartet niemand, der Zeiger zeigt keine Sanduhr", () => {
  const r = start();
  r.runEffects([{ type: "openBoard", board: "schautafel" }]);
  assert.deepEqual([r.busy, aimAt(r, at("hubert"))], [true, { cursor: "pointer" }]);
});

test("FA-E-63: Im Zeitspiel wartet niemand, der Zeiger zeigt keine Sanduhr", () => {
  const r = start();
  r.runEffects([{ type: "startTiming", timing: "sprechprobe" }]);
  r.dispatch({ type: "skip" });
  assert.deepEqual([r.busy, r.state.timing?.phase, aimAt(r, at("hubert"))], [true, "play", { cursor: "pointer" }]);
});

test("FA-E-38: Unsichtbare Ziele gibt es nicht", () => {
  const r = createRuntime(content, { room: "werkstatt", spawn: "von-foyer" });
  assert.equal(aimAt(r, at("hubert")).cursor, "walk");
});
