// Fläche der Schattenbilder (FA-E-79) ohne Browser: Ablauf mit Gold, Freigabe der Zeichenflächen, Mischung, letztes Bild nach dem Ende.
import assert from "node:assert/strict";
import test from "node:test";
import { CustomBlending, Group, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor, SRGBColorSpace, Vector3, type Mesh, type MeshBasicNodeMaterial } from "three/webgpu";
import type { Shadow } from "@engine/core/epilogs/epilog.ts";
import { epilogLook } from "../../../world/epilogSchema.ts";
import type { StageRoom } from "../../../world/stage.ts";
import { createDesk } from "../desk.ts";
import { createBlend, OWN, TIMES } from "./blend.ts";
import { createEpilogs } from "./index.ts";
import { rises, type Want } from "./layout.ts";
import { litSkin } from "./litSkin.ts";
import { pen } from "./pen.fixture.ts";
import { createWall } from "./wall.ts";

const DT = 1 / 60, made: string[][] = [], VIEW = { position: [0, 2, 4], target: [0, 2, 0], fov: 40 };
(globalThis as { document?: unknown }).document = { createElement: () => { const { c, log, canvas } = pen(1, 1); made.push(log); return Object.assign(canvas, { getContext: () => c }); } };
const BOX = "M-0.2 0L0.2 0L0.2 1L-0.2 1Z", person = { shape: "mensch", height: 1.2, color: "#336699" };
const look = epilogLook.parse({ position: [0, 2, 0], size: [3, 2], camera: "wand", shapes: { mensch: BOX, bogen: BOX }, figures: { anna: person }, light: { color: "#ffb066", at: [0, 0], size: [1.3, 0.8] }, pictures: { b: { set: [{ shape: "bogen", at: [0.5, 0], height: 1 }] } } });
const one = (as: Shadow["as"], picture = "a", own = false): Want => ({ picture, figures: [{ figure: "anna", as, own }] });
const run = (step: (dt: number) => void, sec: number) => { for (let t = 0; t < sec; t += DT) step(DT); };

test("FA-E-79: Gold steigt nach dem Überblenden auf, erst danach kommt die eigene Farbe. Weiterklicken mitten im Steigen lässt das alte Bild stehen", () => {
  const blend = createBlend(() => {}, { rises }), play = (sec: number, want: Want) => run((dt) => blend.update(dt, want), sec);
  play(1, one("filled"));
  assert.equal(blend.fill, 1);
  play(TIMES.blend + TIMES.fill / 2, one("golden", "a", true));
  assert.ok(Math.abs(blend.fill - 0.5) < 0.03 && blend.own === 0, `${blend.fill}`);
  const half = blend.fill;
  play(DT, one("filled", "b"));
  assert.ok(Math.abs(blend.fillBefore - half) < 0.01 && blend.blend < 0.1 && blend.fill === 1, "altes Bild behält seinen Stand");
  play(TIMES.blend, one("filled", "b"));
  play(TIMES.blend + TIMES.fill + OWN[0] - 0.1, one("golden", "b", true));
  assert.equal(blend.own, 0);
  play(1, one("golden", "b", true));
  assert.equal(blend.own, 1);
});

for (const [name, own] of [["mit light", look], ["ohne light", epilogLook.parse({ ...look, light: undefined, pictures: undefined })]] as const) {
  test(`FA-E-79: Ist das Licht aus, sind die Zeichenflächen frei (${name}). Danach zeigt sich dasselbe Bild wieder`, () => {
    const wall = createWall(own, VIEW), play = (sec: number, want?: Want) => run((dt) => wall.update(dt, want), sec);
    play(2, one("filled")); play(6, one("golden", "b", true));
    assert.equal(wall.held, 3);
    play(TIMES.light / 2);
    assert.equal(wall.held, 3, "noch ist Licht da");
    play(TIMES.light);
    assert.equal(wall.held, 0);
    const before = made.length;
    play(1, one("golden", "b", true));
    assert.deepEqual([wall.held, made.length - before], [2, 2]);
    assert.ok(made.at(-2)!.some((l) => l.startsWith("fill ")), "neu gezeichnet");
    wall.dispose();
  });
}

test("FA-E-79: Beim Freigeben liegt der Platzhalter schon da, wenn die alte Zeichnung geht, im selben Farbraum", () => {
  const wall = createWall(look, VIEW), skin = litSkin(look, () => 1, () => false);
  assert.deepEqual((["before", "now", "own"] as const).map((s) => skin.maps[s].value.colorSpace), [NoColorSpace, NoColorSpace, SRGBColorSpace]);
  assert.deepEqual((["before", "now", "own"] as const).map((s) => skin.blank(s).colorSpace), [NoColorSpace, NoColorSpace, SRGBColorSpace]);
  const seen: boolean[] = [];
  run((dt) => wall.update(dt, one("golden", "a", true)), 1);
  for (const node of Object.values(wall.maps)) { const t = node.value; t.addEventListener("dispose", () => seen.push(node.value !== t)); }
  run((dt) => wall.update(dt, undefined), 2);
  assert.deepEqual(seen, [true, true]);
});

test("FA-E-79: Gemischt wird vormultipliziert, Normale und Bewegung der Wand bleiben stehen", () => {
  const m = createWall(look, VIEW).mesh.material as MeshBasicNodeMaterial;
  assert.deepEqual([m.blending, m.blendSrc, m.blendDst, m.blendSrcAlpha, m.blendDstAlpha, m.premultipliedAlpha, m.depthWrite], [CustomBlending, OneFactor, OneMinusSrcAlphaFactor, OneFactor, OneMinusSrcAlphaFactor, false, false]);
  assert.ok(m.outputNode && m.mrtNode?.has("normal") && m.mrtNode.has("velocity"));
});

test("FA-E-79: „Bewegung verringern“ lässt Gold und Bild sofort stehen", () => {
  const skin = litSkin(look, () => 1, () => true);
  assert.equal(skin.rules!.rises!(one("golden"), undefined), false);
  assert.equal(litSkin(look, () => 1, () => false).rules!.rises!(one("golden"), undefined), true);
});

test("FA-E-79: Nach endGame bleibt das letzte Bild mit seiner Kulisse stehen", () => {
  const state = { ended: false, flags: new Set(), inventory: new Map(), cutscenes: [], epilog: { epilog: "probe", step: 0 } as object | undefined };
  const def = { schemaVersion: 1, id: "probe", pictures: { b: { figures: [{ figure: "anna", shades: [{ as: "filled" }] }] } }, steps: [{ picture: "b", text: "Text" }], after: [] };
  const room = { id: "raum", group: new Group(), frame: { toWorld: () => new Vector3(0, 2, 4) }, world: { epilogs: { probe: look }, cameras: { wand: VIEW } } } as unknown as StageRoom;
  const renderer = { getDrawingBufferSize: (v: { set(x: number, y: number): unknown }) => v.set(2560, 1440), initTexture() {} };
  const epilogs = createEpilogs({ host: { runtime: { state, content: { epilogs: new Map([["probe", { def }]]) } } }, stage: { active: room }, renderer } as unknown as Parameters<typeof createEpilogs>[0], createDesk(() => ({ position: new Vector3(0, 2, 5), target: new Vector3(0, 2, 0), fov: 40 })));
  epilogs.room!(room);
  const count = made.length;
  run((dt) => epilogs.update(dt), 1);
  assert.equal((room.group.children[0] as Mesh).name, "schattenbild");
  state.ended = true; state.epilog = undefined;
  run((dt) => epilogs.update(dt), 3);
  // Fehlte der Name des Bilds, wäre es ein anderes und würde neu gezeichnet, ohne Kulisse.
  assert.deepEqual([made.length - count, made.at(-1)!.filter((l) => l === "fillStyle=#ff0000").length], [1, 1]);
});
