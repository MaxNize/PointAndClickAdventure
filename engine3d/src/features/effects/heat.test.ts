import assert from "node:assert/strict";
import { test } from "node:test";
import type { Mesh, NodeMaterial } from "three/webgpu";
import { fragmentSchema } from "../../world/schema.ts";
import { setup } from "./testRoom.ts";

const hot = { effect: "heat", node: "emit:glut", rate: 1, size: [1, 2] };
const messages = (emitter: object) => fragmentSchema.safeParse({ schemaVersion: 1, emitters: { probe: emitter } }).error?.issues.map((i) => i.message) ?? [];

test("FA-E-36: „heat“ braucht eine Größe, und seine Felder gelten sonst nirgends", () => {
  assert.deepEqual(messages({ ...hot, offset: [0, 0, 1], rest: 0.3 }), []);
  assert.deepEqual(messages({ ...hot, size: undefined }), ["„heat“ braucht „size“: [Breite, Höhe] in Metern"]);
  assert.deepEqual(messages({ effect: "steam", node: "emit:glut", rate: 1, rest: 0.3 }), ["„size“, „offset“ und „rest“ gibt es nur für „heat“"]);
  assert.equal(messages({ ...hot, size: [1, 0] }).length, 1);
  assert.equal(messages({ ...hot, rest: 2 }).length, 1);
});

test("FA-E-36: Die Luft über dem Kessel flimmert in Ruhe schwach, mit der Maschine schwillt sie an und wieder ab", () => {
  const s = setup("maschinenraum", "heat", []);
  const shown = () => s.group.children.filter((o) => (o as Mesh<never, NodeMaterial>).material?.name === "hitze" && o.visible).length;
  s.step(1);
  assert.equal(shown(), 2, "Haube und Feuertür glühen immer, der Dampfaustritt ruht");
  assert.ok(s.effects.heat);
  s.set(["maschinenraum.laeuft"]);
  for (let i = 0; i < 30; i++) s.step(0.1);
  assert.equal(shown(), 3);
  s.set([]);
  for (let i = 0; i < 30; i++) s.step(0.5);
  assert.equal(shown(), 2);
  s.group.visible = false;
  s.step(0.1);
  assert.equal(s.effects.heat, false, "in einem unsichtbaren Raum braucht niemand die Bildkopie");
});
