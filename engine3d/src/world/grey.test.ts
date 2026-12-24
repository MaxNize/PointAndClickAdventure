import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Object3D } from "three";
import { copyAsset, indexNodes, loadBuilt, type LoadedAsset } from "./assets.ts";
import { clampTurn, wrapAngle, yawTo } from "./follow.ts";
import { FIGURES, poseOf } from "./figures.ts";
import { buildParts } from "./greyAsset.ts";
import { createGait } from "./gait.ts";
import { ASSET_BOXES, greyBoxes } from "./greybox.ts";
import { GREY_FIXED, GREY_PARTS, pressStroke, REPLACED_BOXES } from "./greyParts.ts";
import { partNames } from "./roomChecks.ts";
import { content } from "./testWorld.ts";
import plan from "../../tools/content3d/grundriss.json" with { type: "json" };

for (const id of content.rooms.keys()) test(`FA-E-31: ${id}: jedes Raumteil aus room.json ist im Graukasten zu sehen, jeder Name stimmt`, () => {
  const shown = GREY_PARTS[id]!.flatMap((p) => [p.when, ...(p.drives ? [p.drives.pair] : [])]).filter((w) => typeof w === "string").sort();
  assert.deepEqual(shown, partNames(content.rooms.get(id)!.def).sort());
  for (const { asset } of [...GREY_PARTS[id]!, ...(GREY_FIXED[id] ?? [])]) assert.ok(ASSET_BOXES[id]![asset], `Asset ${asset}`);
  const boxes = greyBoxes(id).map((b) => b.name);
  for (const name of REPLACED_BOXES[id] ?? []) assert.ok(boxes.includes(name), name);
});

test("FA-E-31: Tor und Vorhang fahren in 1,8 s auf und zurück, nach dem Betreten stehen sie sofort", () => {
  for (const [room, asset, open] of [["foyer", "tor", "tor-offen"], ["buehne", "vorhang", "vorhang-offen"]] as const) {
    const part = GREY_PARTS[room]!.find((p) => p.when === open)!, levels: number[] = [];
    assert.equal(part.asset, asset);
    const { grey } = buildParts([{ ...part, build: () => new Group(), move: (_o, _t, level) => void levels.push(level) }]);
    const state = (on: boolean) => ({ visible: new Map([[open, on]]), world: { flags: new Set<string>(), inventory: new Map() } });
    let t = 0;
    const run = (sec: number) => { for (let i = 0; i < sec * 50; i++) grey.update((t += 0.02)); return levels.at(-1)!; };
    grey.sync(state(false), { snap: true });
    assert.equal(run(0.1), 0);
    grey.sync(state(true));
    assert.ok(Math.abs(run(0.9) - 0.5) < 0.05);
    assert.equal(run(1), 1);
    grey.sync(state(false));
    assert.ok(run(0.9) > 0.4 && run(1) === 0);
    grey.sync(state(true), { snap: true });
    assert.equal(run(0.02), 1);
  }
});

test("FA-E-31: Pressenhub folgt den Keyframes aus room.json", () => {
  const { keyframes } = content.rooms.get("werkstatt")!.def.animations!.find((a) => a.part === "presse-laeuft")!;
  for (const k of keyframes) assert.ok(Math.abs(pressStroke(k.t) - (k.y ?? 0) / 60) < 1e-9, `t = ${k.t}`);
});

test("FA-E-31: Figurenhöhen wie im Grundriss, jede besondere Animation hat eine eigene Haltung", () => {
  for (const [id, c] of Object.entries(plan.werkstatt.characters)) assert.equal(FIGURES[id]!.height * 100, c.hoehe_cm);
  const names = [...content.characters.values()].flatMap((c) => Object.keys(c.animations ?? {})), poses = [...new Set(names)].map((n) => JSON.stringify(poseOf(n, 0.6, 0.2)));
  assert.equal(new Set(poses).size, poses.length);
  const unknown = JSON.stringify(poseOf("gibt-es-nicht", 0.6, 0.2));
  assert.ok(!poses.includes(unknown), "eine Animation hat keine eigene Haltung");
});

test("FA-E-31: Schritte zählen nach Strecke, unabhängig von der Bildrate", () => {
  for (const step of [0.001, 0.0267, 0.7]) {
    const gait = createGait(1.15), feet: string[] = [];
    for (let i = 0; i < Math.round(11.5 / step); i++) gait.advance(step, (f) => feet.push(f));
    assert.ok(Math.abs(feet.length - 20) <= 1, `${feet.length} Schritte bei ${step}`);
    assert.ok(feet.every((f, i) => i === 0 || f !== feet[i - 1]));
  }
});

test("FA-E-31: Drehung nimmt den kurzen Weg und hält ihre Grenze", () => {
  assert.ok(Math.abs(wrapAngle(3 * Math.PI) - Math.PI) < 1e-9);
  assert.ok(Math.abs(clampTurn(3, -3, 1) - (2 * Math.PI - 6)) < 1e-9);
  assert.equal(clampTurn(0, 2, 0.5), 0.5);
  assert.equal(yawTo(1, 0), Math.PI / 2);
});

test("FA-E-31: Kopie eines Assets hat eigene Knoten und Materialien, das Original bleibt unberührt", () => {
  const root = new Group(), wing = new Mesh(new BoxGeometry(), new MeshBasicMaterial({ name: "glas" })), body = new Mesh(wing.geometry, new MeshBasicMaterial({ name: "mat:messing" }));
  wing.userData.name = "part:fluegel"; body.userData.name = "part:rumpf";
  root.add(wing, body);
  const copy = copyAsset({ root, node: indexNodes(root), clips: [] }), other = copy.node("part:fluegel") as typeof wing;
  other.position.x = 5;
  assert.equal(wing.position.x, 0);
  assert.equal(other.geometry, wing.geometry);
  assert.notEqual(other.material, wing.material);
  assert.equal((copy.node("part:rumpf") as typeof body).material, body.material);
  assert.equal(root.children.length, 2);
});

test("FA-E-31: GLB: Knoten über userData.name, fehlende und kaputte Assets fehlen einzeln", async (t) => {
  const errors = t.mock.method(console, "error", () => {});
  const load = async (url: string): Promise<LoadedAsset> => {
    if (url === "/kaputt.glb") throw new Error("kein glTF");
    const root = new Group(), rad = new Object3D();
    rad.name = "partrad";
    rad.userData.name = "part:rad";
    root.add(rad);
    return { root, node: indexNodes(root), clips: [] };
  };
  const got = await loadBuilt(["pult", "kaputt", "fehlt", "pult"], ["pult", "kaputt", "fremd"], load);
  assert.deepEqual([...got.keys()], ["pult"]);
  assert.equal(got.get("pult")!.node("part:rad")?.name, "partrad");
  assert.equal(got.get("pult")!.node("partrad"), undefined);
  assert.equal(errors.mock.callCount(), 1);
});
