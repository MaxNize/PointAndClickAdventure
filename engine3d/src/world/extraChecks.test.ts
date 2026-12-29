// Was eine Beigabe darf: Sie bringt eigene Modelle, Bewegungen und Klänge mit, ändert nichts am Raum des Grundspiels und hängt ganz
// an Raumteilen der Schicht. Wie sie im Raum steht: extraBuild.test.ts.
import assert from "node:assert/strict";
import test from "node:test";
import { extraIssues, extraModelIssues, type GlbTree } from "./extraChecks.ts";
import { joinWorld } from "./layerWorld.ts";
import { composeRooms } from "./room3d.ts";

const EXTRA = "world3d/stube/beigabe.json", BASE = "world3d/stube/base.json", CONTENT = { "content/rooms/stube/room.json": { parts: { waage: {}, schief: {} } } };
const pose = (node: string) => ({ type: "pose", node, a: {}, b: { rz: 9 }, hz: 1, damping: 0.3 });
/** Raum des Grundspiels: ein Himmel, der sinken kann, dazu ein Klang, der immer läuft */
const WORLD = {
  [BASE]: {
    schemaVersion: 1, id: "stube", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "stube-huelle" }], cameras: { standard: { position: [0, 1, 5], target: [0, 1, 0], fov: 30 } },
    motions: { "himmel-sinkt": pose("part:himmel"), "rad-dreht": { type: "spin", node: "pivot:rad", rpm: 3, upSec: 1, downSec: 1 } }, sounds: { wind: { sound: "wind", gain: 1, loop: true } },
  },
};
const show = { do: "show", node: "part:waage" }, OWN_SOUND = { "world3d/stube/sounds.json": { schemaVersion: 1, sounds: { knarren: { sound: "knarren", gain: 1 } } } };
const extra = ({ drives = [], motions = {}, parts = {} }: { drives?: object[]; motions?: object; parts?: object } = {}) => ({
  schemaVersion: 1, assets: [{ id: "waage", at: [50, 20], grey: [{ box: [0.3, 0.7, 0.3], at: [0, 0.35, 0], part: "waage" }] }],
  motions: { "waage-kippt": pose("pivot:balken"), ...motions }, parts: { waage: { drives: [show] }, schief: { drives: [{ do: "pose", motion: "waage-kippt" }, ...drives] }, ...parts },
});
const short = (issues: readonly { code: string; path?: string }[]) => issues.map((i) => `${i.code} ${i.path}`);
const found = (json: unknown) => short(extraIssues({ [EXTRA]: json, ...OWN_SOUND }, CONTENT, {}));

const NODES = new Map([["stube-huelle", ["part:himmel", "pivot:rad"]], ["waage", ["part:waage", "pivot:balken"]]]);
/** Ein Fuß und ein Balken unter `part:waage`, daneben ein Klickkörper */
const TREE: GlbTree = { scenes: [{ nodes: [0, 3] }], nodes: [{ name: "part:waage", children: [1, 2] }, { name: "fuss", mesh: 0 }, { name: "pivot:balken", mesh: 1 }, { name: "hotspot:hotspot-waage", mesh: 2 }] };
const built = (json: unknown, tree: GlbTree | undefined = TREE, nodes: ReadonlyMap<string, readonly string[]> = NODES) => {
  const own = { [EXTRA]: json };
  return short(extraModelIssues(own, joinWorld(WORLD, own).files, { nodes, tree: () => tree }));
};

test("FA-E-53: Eine Beigabe mit Modell und eigener Bewegung besteht alle Prüfungen und kommt im Raum an", () => {
  const json = extra({ drives: [{ do: "sound", sound: "knarren" }, { do: "clip", asset: "waage", clip: "zittern", mode: "loop" }, { do: "glow", node: "pivot:balken", on: 1, off: 0, ms: 200 }] });
  const { files, issues } = joinWorld(WORLD, { [EXTRA]: json, ...OWN_SOUND }), composed = composeRooms(files), { room } = composed.rooms.get("stube")!;
  assert.deepEqual([issues, composed.issues, found(json), built(json)], [[], [], [], []]);
  assert.deepEqual([Object.keys(room.motions).sort(), Object.keys(room.parts)], [["himmel-sinkt", "rad-dreht", "waage-kippt"], ["waage", "schief"]]);
});

test("FA-E-53: Eine gebaute Beigabe braucht ein Raumteil der Schicht", () => {
  assert.deepEqual(built({ ...extra(), parts: {} }), ["room3d.extra-part assets.waage"], "niemand schaltet `part:waage`");
  assert.deepEqual(built({ ...extra(), parts: { waage: { drives: [{ do: "glow", node: "part:waage", on: 1, off: 0, ms: 0 }] } } }), ["room3d.extra-part assets.waage"], "Leuchten macht nichts unsichtbar");
  assert.deepEqual(found(extra({ parts: { tag: { drives: [show] } } })), ["room3d.extra-part parts.tag"], "ein Raumteil des Grundspiels gälte auch dort");
});

test("FA-E-53: Kein Netz einer gebauten Beigabe liegt außerhalb eines geschalteten `part:`", () => {
  const outside = { nodes: [...TREE.nodes!, { name: "schale", mesh: 3 }], scenes: [{ nodes: [0, 3, 4] }] };
  assert.deepEqual(built(extra(), outside), ["room3d.extra-part assets.waage"]);
  const second = { nodes: [...TREE.nodes!, { name: "part:schale", mesh: 3 }], scenes: [{ nodes: [0, 3, 4] }] };
  assert.deepEqual(built(extra(), second), ["room3d.extra-part assets.waage"], "ein Teil ohne Schalter stünde immer da");
  assert.deepEqual(built(extra({ drives: [{ do: "show", node: "part:schale" }] }), second), []);
  // Ohne Modell zählen die Kästen, ohne Datei zum Bericht ist der Bau unvollständig.
  assert.deepEqual(built(extra(), outside, new Map()), []);
  assert.deepEqual(short(extraModelIssues({ [EXTRA]: extra() }, WORLD, { nodes: NODES, tree: () => undefined })), ["room3d.report-invalid "]);
});

test("FA-E-53: Antriebe einer Beigabe bewegen nur ihre eigenen Knoten, Bewegungen, Clips und Klänge", () => {
  assert.deepEqual(built(extra({ drives: [{ do: "show", node: "part:himmel" }, { do: "glow", node: "pivot:rad", on: 1, off: 0, ms: 0 }], motions: { fremd: pose("part:himmel") } })),
    ["parts.schief.drives[1].node", "parts.schief.drives[2].node", "motions.fremd.node"].map((path) => `room3d.extra-node ${path}`));
  assert.deepEqual(built(extra({ drives: [{ do: "show", node: "part:himmel" }] }), TREE, new Map([["stube-huelle", ["part:himmel"]]])), ["room3d.extra-node parts.schief.drives[1].node"], "auch solange das eigene Modell fehlt");
  assert.deepEqual(found(extra({ drives: [{ do: "pose", motion: "himmel-sinkt" }] })), ["room3d.extra-node parts.schief.drives[1].motion"]);
  assert.deepEqual(found(extra({ drives: [{ do: "clip", asset: "stube-huelle", clip: "x", mode: "loop" }] })), ["room3d.extra-node parts.schief.drives[1].asset"]);
  assert.deepEqual(found(extra({ drives: [{ do: "sound", sound: "wind" }] })), ["room3d.extra-node parts.schief.drives[1].sound"], "der Wind hinge sonst auch vor dem Kapitel am Raumteil");
  assert.deepEqual(found(extra({ motions: { mit: { type: "geared", node: "pivot:balken", from: "rad-dreht", ratio: 2 } } })), ["room3d.extra-node motions.mit.from"]);
});

test("FA-E-53: `light`, `emit` und alles, was nicht zum eigenen Modell gehört, gibt es in einer Beigabe nicht", () => {
  const join = (json: unknown) => short(joinWorld(WORLD, { [EXTRA]: json }).issues);
  const drives = [{ do: "light", light: "lampe" }, { do: "emit", emitter: "funken" }, { do: "mood", mood: "abend", ms: 0 }, { do: "change", change: "gold" }, { do: "liquid", liquid: "trank", fill: 1, ms: 0 }];
  assert.deepEqual(join(extra({ drives })), drives.map((_, i) => `room3d.invalid parts.schief.drives[${i + 1}].do`));
  assert.deepEqual(join(extra({ motions: { rad: { type: "spin", node: "pivot:balken", rpm: 1, phase: "takt" }, hub: { type: "cycle", node: "pivot:balken", phase: "takt", channel: "y", keys: [[0, 0], [1, 0]] } } })), ["room3d.invalid motions.rad.phase", "room3d.invalid motions.hub.phase"]);
  assert.deepEqual(join({ ...extra(), phases: {} }), ["room3d.invalid "]);
});
