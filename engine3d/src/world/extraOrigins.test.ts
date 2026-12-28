// Funde zu einer Beigabe nennen `beigabe.json` und nicht die Dateien des Grundspiels, an denen sie im Speicher hängt.
import assert from "node:assert/strict";
import test from "node:test";
import type { Room } from "@engine/core/schema/index.ts";
import { checkGrey } from "./greyChecks.ts";
import { joinWorld } from "./layerWorld.ts";
import { composeRooms } from "./room3d.ts";
import { checkRoom } from "./roomChecks.ts";

const EXTRA = "world3d/stube/beigabe.json", BASE = "world3d/stube/base.json", RAD = "world3d/stube/rad.json";
const pose = (node: string) => ({ type: "pose", node, a: {}, b: { rz: 9 }, hz: 1, damping: 0.3 }), show = (node: string) => ({ drives: [{ do: "show", node }] });
const WORLD = {
  [BASE]: {
    schemaVersion: 1, id: "stube", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "stube-huelle", grey: [{ box: [1, 1, 1], at: [0, 0.5, 0], hotspot: "hotspot-tuer" }] }],
    cameras: { standard: { position: [0, 1, 5], target: [0, 1, 0], fov: 30 } }, hotspots: { "hotspot-tuer": { node: "hotspot:hotspot-tuer" } },
  },
  [RAD]: { schemaVersion: 1, motions: { rad: pose("pivot:rad") }, parts: { rad: show("part:rad") } },
};
type Box = { hotspot?: string; part?: string };
const extra = ({ grey = {}, ...more }: { grey?: Box; motions?: object; parts?: object; assets?: object[] } = {}) => ({
  schemaVersion: 1, assets: [{ id: "waage", at: [50, 20], grey: [{ box: [0.3, 0.7, 0.3], at: [0, 0.35, 0], part: "waage", hotspot: "hotspot-waage", ...grey }] }],
  hotspots: { "hotspot-waage": { node: "hotspot:hotspot-waage" } }, motions: { "waage-kippt": pose("pivot:balken") }, parts: { waage: show("part:waage") }, ...more,
});
const DEF = { id: "stube", parts: { rad: {}, waage: {} }, hotspots: { "hotspot-tuer": {}, "hotspot-waage": {} } } as unknown as Room;
const SHELL = ["hotspot:hotspot-tuer", "part:rad", "pivot:rad"], SCALE = ["hotspot:hotspot-waage", "part:waage", "pivot:balken"], built = (shell = SHELL, scale = SCALE) => new Map([["stube-huelle", shell], ["waage", scale]]);

/** Alle Funde als „Code Datei Schlüssel“, so wie der Prüfschritt sie sammelt */
function found(json: object, { nodes = built(), world = WORLD }: { nodes?: ReadonlyMap<string, readonly string[]>; world?: Record<string, unknown> } = {}) {
  const { files, issues, origins } = joinWorld(world, { [EXTRA]: json }), composed = composeRooms(files, origins), room = composed.rooms.get("stube")!;
  return [...issues, ...composed.issues, ...checkRoom(room, DEF, { nodes }), ...checkGrey(room, DEF, { nodes })].map((i) => `${i.code} ${i.file} ${i.path}`);
}

test("FA-E-53: Ein falscher Knoten einer Beigabe wird in `beigabe.json` gemeldet, einer des Prologs in dessen Datei", () => {
  assert.deepEqual(found(extra()), []);
  assert.deepEqual(found(extra({ motions: { "waage-kippt": pose("pivot:balcken") }, parts: { waage: show("part:wage") } })), [`room3d.node-missing ${EXTRA} parts.waage.drives[0].node`, `room3d.node-missing ${EXTRA} motions.waage-kippt.node`]);
  assert.deepEqual(found(extra(), { nodes: built(["hotspot:hotspot-tuer", "part:rad"]) }), [`room3d.node-missing ${RAD} motions.rad.node`]);
  assert.deepEqual(found(extra(), { nodes: built(["part:rad", "pivot:rad"]) }).filter((i) => !i.includes("hotspot-tuer")), []);
});

test("FA-E-53: Ein Name, den es im Prolog schon gibt, wird in `beigabe.json` gemeldet, egal in welcher Datei des Prologs er steht", () => {
  const twice = extra({ motions: { "waage-kippt": pose("pivot:balken"), rad: pose("pivot:balken") } }), { files, origins } = joinWorld(WORLD, { [EXTRA]: twice });
  assert.deepEqual(composeRooms(files, origins).issues, [{ level: "error", code: "room3d.duplicate-key", file: EXTRA, path: "motions.rad", message: `steht schon in ${RAD}. Jeder Schlüssel gehört genau einer Datei` }]);
  // Zwei Dateien des Prologs untereinander: wie bisher die spätere.
  const both = { ...WORLD, "world3d/stube/zwei.json": { schemaVersion: 1, motions: { rad: pose("pivot:rad") } } };
  assert.deepEqual(found(extra(), { world: both }), ["room3d.duplicate-key world3d/stube/zwei.json motions.rad"]);
  const inBase = { ...WORLD, [BASE]: { ...WORLD[BASE], motions: { himmel: pose("pivot:rad") } } };
  assert.deepEqual(found(extra({ motions: { himmel: pose("pivot:balken") } }), { world: inBase }), [`room3d.duplicate-key ${EXTRA} motions.himmel`]);
});

test("FA-E-53: Auch Funde zu Assets und Kästen einer Beigabe nennen `beigabe.json`, gezählt in dieser Datei", () => {
  const { assets: [scale] } = extra();
  assert.deepEqual(found(extra({ assets: [scale!, scale!] })).filter((i) => i.startsWith("room3d.duplicate-key")), [`room3d.duplicate-key ${EXTRA} assets`]);
  assert.deepEqual(found(extra({ grey: { hotspot: "hotspot-wage" } })), [`room3d.hotspot-unknown ${EXTRA} assets[0].grey[0].hotspot`]);
  assert.deepEqual(found(extra({ grey: { hotspot: "hotspot-wage" } }), { nodes: new Map() }).filter((i) => i.startsWith("room3d.grey-missing")), [`room3d.grey-missing ${EXTRA} hotspots.hotspot-waage`]);
  assert.deepEqual(found(extra(), { nodes: new Map() }), [`room3d.asset-missing ${BASE} assets`, `room3d.asset-missing ${EXTRA} assets`]);
});

test("FA-E-53: Hat das Modell einer Beigabe einen Knoten des Prologs, steht der Fund bei der Beigabe", () => {
  assert.deepEqual(found(extra(), { nodes: built(SHELL, [...SCALE, "pivot:rad"]) }), [`room3d.node-ambiguous ${EXTRA} assets.waage`]);
  assert.deepEqual(found(extra({ grey: { hotspot: "hotspot-tuer" } }), { nodes: new Map([["stube-huelle", SHELL]]) }).filter((i) => i.startsWith("room3d.node-ambiguous")), [`room3d.node-ambiguous ${EXTRA} assets.waage`]);
});
