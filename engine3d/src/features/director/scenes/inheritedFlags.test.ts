// Ein Tippfehler in einer neu gesetzten Bedingung (`inheritedSignals`) nennt die Datei der Schicht, in der er steht, nicht die des
// Grundspiels, an der das Signal im Speicher hängt. Beide Prüfungen fragen dafür signalHome.ts.
import assert from "node:assert/strict";
import test from "node:test";
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Condition } from "@engine/core/schema/index.ts";
import { joinWorlds } from "../../../world/layerWorld.ts";
import { composeRooms } from "../../../world/room3d.ts";
import { checkScenes } from "./check.ts";
import { checkFlags } from "./checkFlags.ts";

const map = (o: object = {}) => new Map(Object.entries(o));
/** Eine Stube, deren Sequenz alle richtigen Flags setzt */
const content = {
  rooms: map({ stube: { def: { spawns: {} }, file: "content/rooms/stube/room.json" } }), cutscenes: map({ gruss: { steps: ["a.an", "b.an", "gut"].map((flag) => ({ type: "setFlag", flag })) } }),
  boards: map(), epilogs: map(), rounds: map(), timings: map(), dialogs: map(), items: map(), recipes: map(), counters: map(), clocks: map(), scales: map(), characters: map(), game: { player: "vita", text: { minMs: 1500, msPerChar: 70 } },
} as unknown as ContentIndex;
const flag = (name: string): Condition => ({ flag: name }), GOOD = flag("gut");
const layer = (when: Condition) => ({ "world3d/stube/effekte.json": { schemaVersion: 1, inheritedSignals: { regen: { when } } } });

/** Funde beider Prüfungen. `below`: Bedingung im Grundspiel, `middle` und `top`: die der zwei Schichten */
function found(below: Condition, middle: Condition, top: Condition) {
  const bottom = {
    "world3d/stube/base.json": { schemaVersion: 1, id: "stube", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "kiste" }] },
    "world3d/stube/sounds.json": { schemaVersion: 1, signals: { regen: { when: below, drives: [{ do: "sound", sound: "wind" }] } } },
  };
  const { files, issues, origins } = joinWorlds([bottom, layer(middle), layer(top)], [{ since: "a.an", world: "a/world3d" }, { since: "b.an" }]), composed = composeRooms(files, origins);
  assert.deepEqual([issues, composed.issues], [[], []]);
  return [...checkFlags(composed.rooms, content), ...checkScenes(composed.rooms, content)].map((i) => `${i.code} ${i.file} ${i.path}`);
}
const TOP = "world3d/stube/effekte.json", MIDDLE = "a/world3d/stube/effekte.json", BELOW = "world3d/stube/sounds.json";

test("FA-E-87: Richtige Bedingungen auf allen Ebenen sind kein Fund", () => assert.deepEqual(found(GOOD, GOOD, GOOD), []));

test("FA-E-87: room3d.flag-never nennt die Schicht mit dem Tippfehler, auch wenn eine andere dasselbe Signal setzt", () => {
  const typo: Condition = { not: flag("gutt") }, own = "inheritedSignals.regen.when";
  assert.deepEqual(found(GOOD, GOOD, typo), [`room3d.flag-never ${TOP} ${own}`]);
  assert.deepEqual(found(GOOD, typo, GOOD), [`room3d.flag-never ${MIDDLE} ${own}`]);
  assert.deepEqual(found(typo, GOOD, GOOD), [`room3d.flag-never ${BELOW} signals.regen.when`]);
});

test("FA-E-87: scene.mark-missing nennt die Schicht mit der falschen Marke und die Stelle in ihrer Datei", () => {
  const typo: Condition = { any: [GOOD, { not: flag("szene.gruss.blitz") }] }, own = "inheritedSignals.regen.when.any[1].not";
  assert.deepEqual(found(GOOD, GOOD, typo), [`scene.mark-missing ${TOP} ${own}`]);
  assert.deepEqual(found(GOOD, typo, GOOD), [`scene.mark-missing ${MIDDLE} ${own}`]);
  assert.deepEqual(found(typo, GOOD, GOOD), [`scene.mark-missing ${BELOW} signals.regen.when.any[1].not`]);
});
