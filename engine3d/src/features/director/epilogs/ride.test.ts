// Weg der Kamera zu den Schattenbildern (FA-E-79): aus dem freien Spiel eine Fahrt, aus Gespräch oder Szene ein Schnitt, auch wenn dort niemand
// die Kamera führt.
import assert from "node:assert/strict";
import test from "node:test";
import { Group, Vector3 } from "three/webgpu";
import type { Point } from "@engine/core/schema/index.ts";
import { epilogLook } from "../../../world/epilogSchema.ts";
import { METERS_PER_UNIT } from "../../../world/roomFrame.ts";
import type { StageRoom } from "../../../world/stage.ts";
import { createDesk } from "../desk.ts";
import { createEpilogs } from "./index.ts";

const DT = 1 / 60;
/** Zeichenfläche, die alles annimmt: Hier zählt nur die Kamera. */
const pen: object = new Proxy(() => pen, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : pen), set: () => true });
/** Bisher angelegte Zeichenflächen */
let drawn = 0;
(globalThis as { document?: unknown }).document = { createElement: () => { drawn++; return { getContext: () => pen }; } };
const look = epilogLook.parse({ position: [0, 2, 0], size: [3, 2], camera: "wand", shapes: { mensch: [[0, 0], [0.2, 0.5], [0, 1]] }, figures: {} });

/** Raum mit einer Ansicht bei x = 4, die Folgekamera steht bei x = 0. */
function play(running: { dialog?: object; cutscenes?: readonly object[] }) {
  const state = { ended: false, flags: new Set(), inventory: new Map(), cutscenes: [], ...running, epilog: undefined as object | undefined };
  const def = { schemaVersion: 1, id: "probe", pictures: {}, steps: [{ picture: "fehlt", text: "Text" }], after: [] };
  const room = { id: "raum", group: new Group(), frame: { toWorld: ([x, z]: Point, y: number) => new Vector3(x * METERS_PER_UNIT, y, z * METERS_PER_UNIT) }, world: { epilogs: { probe: look }, cameras: { wand: { position: [4, 0, 0], target: [4, 0, -1], fov: 30 } } } } as unknown as StageRoom;
  const desk = createDesk(() => ({ position: new Vector3(), target: new Vector3(0, 0, -1), fov: 30 }));
  const epilogs = createEpilogs({ host: { runtime: { state, content: { epilogs: new Map([["probe", { def }]]) } } }, stage: { active: room }, renderer: { initTexture() {} } } as unknown as Parameters<typeof createEpilogs>[0], desk);
  epilogs.room!(room);
  const next = () => { epilogs.update(DT); return desk.update(DT).position.x; };
  return { next, show: () => { state.epilog = { epilog: "probe", step: 0 }; }, hide: () => { state.epilog = undefined; } };
}

for (const [name, running] of [["einem Gespräch", { dialog: {} }], ["einer Szene", { cutscenes: [{}] }]] as const) {
  test(`FA-E-79: Aus ${name} ohne eigene Kamera schneidet sie zur Wand und zurück`, () => {
    const { next, show, hide } = play(running);
    assert.equal(next(), 0);
    show(); assert.equal(next(), 4);
    hide(); assert.equal(next(), 0);
  });
}

test("FA-E-79: Aus dem freien Spiel fährt sie zur Wand und zurück", () => {
  const { next, show, hide } = play({}), after = (sec: number) => { let x = 0; for (let t = 0; t < sec; t += DT) x = next(); return x; };
  next();
  show(); assert.ok(next() < 0.1); assert.equal(after(6), 4);
  hide(); assert.ok(next() > 3.9); assert.equal(after(6), 0);
});

test("FA-E-79: Schneidet sie zurück, ist das Licht an der Wand sofort aus. Fährt sie, läuft es weich aus", () => {
  // Ein Bild später noch einmal gezeigt: Nur eine dunkle Wand zeichnet neu, sonst steht das Bild noch.
  const again = (running: Parameters<typeof play>[0]) => {
    const { next, show, hide } = play(running), count = (step: () => void) => { const before = drawn; step(); next(); return drawn - before; };
    show(); for (let t = 0; t < 6; t += DT) next();
    return [count(hide), count(show)];
  };
  assert.deepEqual([again({ dialog: {} }), again({})], [[0, 1], [0, 0]]);
});
