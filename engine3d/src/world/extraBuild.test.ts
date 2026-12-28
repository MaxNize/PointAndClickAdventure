// Ein Hocker als Beigabe, vom Kit gebaut wie jedes Modell: durch den Prüfschritt `room3d` und auf die Bühne, vor und nach `since`.
import { noCanvas } from "./noCanvas.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { Group, type Mesh, type Object3D } from "three/webgpu";
import { buildAsset } from "../../assets-src/kit/export.ts";
import { defineAsset, type Kit } from "../../assets-src/kit/index.ts";
import room3d from "../../tools/check/steps/room3d.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { copyAsset, loadGlb } from "./assets.ts";
import { loadGame } from "./loadGame.ts";
import { createStage } from "./stage.ts";

const SINCE = "teil2", at = { x: 100, y: 100 }, say = [{ type: "say", text: "Ein Hocker." }];
const room = { schemaVersion: 1, name: "Stube", walkable: { outer: [[0, 0], [400, 0], [400, 400], [0, 400]] }, depth: { far: { y: 0, scale: 1 }, near: { y: 400, scale: 1 } }, spawns: { start: { ...at, facing: "front" } } };
const world = (id: string, x: number) => ({ schemaVersion: 1, id, frame: { position: [x, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: `${id}-kiste`, grey: [{ box: [1, 1, 1], at: [0, 0.5, 0] }] }], cameras: { standard: { position: [1, 1, 5], target: [1, 1, 0], fov: 30 } } });
const game = (startRoom: string) => ({ schemaVersion: 1, title: "Probe", startRoom, startSpawn: "start", player: "gast", defaults: { look: "Nichts.", useItem: "Nein.", give: "Nein.", combine: "Nein." }, text: { minMs: 100, msPerChar: 1 } });
const EXTRA = {
  schemaVersion: 1, assets: [{ id: "probe-hocker", at: [200, 200], grey: [{ box: [0.4, 0.5, 0.4], at: [0, 0.25, 0], hotspot: "hotspot-hocker", part: "hocker" }] }], hotspots: { "hotspot-hocker": { node: "hotspot:hotspot-hocker" } },
  motions: { "hocker-kippt": { type: "pose", node: "pivot:hocker-sitz", a: {}, b: { rz: 9 }, hz: 2, damping: 1 } }, parts: { hocker: { drives: [{ do: "show", node: "part:hocker" }] }, schief: { drives: [{ do: "pose", motion: "hocker-kippt" }] } },
};
const FILES = {
  "hauptspiel/content/game.json": game("stube"), "hauptspiel/content/rooms/stube/room.json": { ...room, id: "stube" }, "hauptspiel/world3d/stube/base.json": world("stube", 0),
  "kapitel1/schicht.json": { schemaVersion: 1, since: SINCE, start: { flags: [], inventory: [] } }, "kapitel1/content/game.json": game("flur"), "kapitel1/content/rooms/flur/room.json": { ...room, id: "flur" }, "kapitel1/world3d/flur/base.json": world("flur", 40),
  "kapitel1/content/rooms/stube/room.json": { schemaVersion: 1, id: "stube", parts: { hocker: { visibleIf: { flag: "hocker.da" } }, schief: { visibleIf: { flag: "hocker.schief" } } }, hotspots: { "hotspot-hocker": { name: "Hocker", walkTo: at, verbs: { look: say } } } },
  "kapitel1/world3d/stube/beigabe.json": EXTRA,
};

const box = (kit: Kit, size: readonly [number, number, number], y: number) => kit.bevelBox(...size, { bevel: 0.01 }).translate(0, y, 0);
/** `loose`: Der Fuß liegt neben dem Teil statt darin. */
const stool = (loose = false) => defineAsset({
  id: "probe-hocker", budget: { triangles: 2000, size: [0.4, 0.5, 0.4] },
  build(kit) {
    const foot = kit.mesh(box(kit, [0.3, 0.4, 0.3], 0.2), "holz-dunkel"), seat = kit.pivot("hocker-sitz", [0, 0.45, 0], kit.mesh(box(kit, [0.4, 0.1, 0.4], 0), "holz-dunkel")), body = box(kit, [0.4, 0.5, 0.4], 0.25);
    return kit.group(kit.part("hocker", ...(loose ? [seat] : [foot, seat])), ...(loose ? [foot] : []), kit.hotspot("hotspot-hocker", body));
  },
});

/** Zwei Spiele übereinander in einem Temp-Ordner, dazu das gebaute Modell */
async function project(t: TestContext, loose = false, files: Readonly<Record<string, unknown>> = FILES) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "beigabe-")), write = (file: string, data: string | Uint8Array) => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), data); };
  t.after(() => fs.rmSync(root, { recursive: true }));
  for (const [file, json] of Object.entries(files)) write(file, JSON.stringify(json));
  const { glb, report } = await buildAsset(stool(loose));
  write("assets-out/probe-hocker.glb", glb);
  write("assets-out/probe-hocker.report.json", JSON.stringify(report));
  return { root, glb };
}
const shownIn = (o: Object3D): boolean => o.visible && (!o.parent || shownIn(o.parent));

test("FA-E-53: Der Prüfschritt `room3d` liest das Modell einer Beigabe und meldet ein Netz neben seinem Raumteil", async (t) => {
  const codes = async (loose: boolean) => room3d.run({ root: (await project(t, loose)).root }).errors.filter((e) => e.includes("beigabe.json")).map((e) => /\(([a-z0-9.-]+)\)$/.exec(e)?.[1]);
  assert.deepEqual([await codes(false), await codes(true)], [[], ["room3d.extra-part"]]);
});

test("FA-E-53: Ein Tippfehler im Knoten einer Beigabe steht im Prüfschritt `room3d` bei Kapitel 1 und nicht beim Prolog", async (t) => {
  const wrong = { ...EXTRA, motions: { "hocker-kippt": { ...EXTRA.motions["hocker-kippt"], node: "pivot:hocker-sitzt" } } };
  const { errors, warnings } = room3d.run({ root: (await project(t, false, { ...FILES, "kapitel1/world3d/stube/beigabe.json": wrong })).root }), found = [...errors, ...warnings].filter((e) => e.includes("room3d.node-missing"));
  assert.equal(found.length, 1);
  assert.ok(found[0]!.startsWith("kapitel1: world3d/stube/beigabe.json › motions.hocker-kippt.node: "), found[0]);
});

test("FA-E-53: Ein gebautes Modell folgt seinem Raumteil, vorher ist es unsichtbar", async (t) => {
  noCanvas(t);
  const { root, glb } = await project(t), { content, worlds } = loadGame(GAMES.kapitel1, root), loaded = await loadGlb("/probe-hocker.glb", { get: () => Promise.resolve(new Uint8Array(glb).buffer) });
  const stage = createStage({ scene: new Group() as never, content, worlds, assets: new Map([["probe-hocker", copyAsset(loaded)]]), rooms: ["stube"], onHit() {} }), model = stage.room("stube").asset("probe-hocker")!;
  stage.show(["stube"]);
  const { state } = createRuntime(content, { room: "stube", spawn: "start" }), seat = model.node("pivot:hocker-sitz")!, meshes: Mesh[] = [];
  model.root.traverse((o) => { if ((o as Mesh).isMesh && o.userData.target === undefined) meshes.push(o as Mesh); });
  const look = (...flags: string[]) => { stage.sync({ ...state, flags: new Set(flags) }, { snap: true }); stage.update(0, 0); return [meshes.map(shownIn), Math.round(seat.rotation.z * 180 / Math.PI)]; };
  assert.equal(meshes.length, 2);
  assert.deepEqual(look("hocker.da"), [[false, false], 0], "im Grundspiel, auch wenn seine Bedingung schon gilt");
  assert.deepEqual(look(SINCE), [[false, false], 0]);
  assert.deepEqual(look(SINCE, "hocker.da"), [[true, true], 0]);
  assert.deepEqual(look(SINCE, "hocker.da", "hocker.schief"), [[true, true], 9]);
  assert.ok(meshes.every((m) => m.castShadow && m.receiveShadow));
});
