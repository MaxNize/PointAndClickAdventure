// Galerie ohne Browser: Einfahrt der Kamera, ihr Gang auf das Gemälde zu, Blick zur Sonne, Nadel des Kompasses.
import assert from "node:assert/strict";
import test from "node:test";
import { MathUtils, Object3D, PerspectiveCamera } from "three";
import type { WorldContext } from "../../world/context.ts";
import { createRuntimeHost } from "../../app/runtimeHost.ts";
import { insideBox, PLAN, planBox } from "../../world/planWorld.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import { standardView } from "../../world/standardView.ts";
import { content, newRuntime, worlds } from "../../world/testWorld.ts";
import { standardGoal } from "../../world/viewCamera.ts";
import { createDesk, type Frame } from "./desk.ts";
import { inWall } from "./follow.ts";
import { APPROACH, createGalleryCamera, FRAME_LINE, REVEAL, SUN, SUN_LINES } from "./gallery.ts";
import { bearing, createNeedle, TREMBLE } from "./needle.ts";

const STEP = 1 / 60, world = worlds.get("galerie")!, frame = createRoomFrame(world.frame), view = standardView(world), { def } = content.rooms.get("galerie")!;
const needle = new Object3D();
needle.position.copy(frame.toWorld([765, 770], 1));
const setup = () => {
  const host = createRuntimeHost(newRuntime("galerie")), { state } = host.runtime, spawn = def.spawns["von-foyer"]!;
  [state.player.x, state.player.y] = [spawn.x, spawn.y];
  const ctx = { host, stage: { active: { id: "galerie", def, world, frame, view, node: () => needle } }, camera: new PerspectiveCamera(34, 16 / 9) } as unknown as Pick<WorldContext, "host" | "stage" | "camera">;
  const follow = () => standardGoal(frame, view, [state.player.x, state.player.y]), desk = createDesk(follow), gallery = createGalleryCamera(ctx, desk, follow);
  const run = (sec: number, each: (f: Frame) => void = () => {}) => { for (let t = 0; t < sec - 1e-6; t += STEP) { host.frame(STEP * 1000); gallery.update(STEP); each(desk.update(STEP)); } };
  return { ctx, host, state, desk, gallery, follow, run };
};
const clear = (f: Frame) => {
  const [x, y] = frame.toPlan(f.position), where = `Kamera ${x.toFixed(0)}/${y.toFixed(0)}`;
  assert.ok(!inWall(frame, view, f.position), `in der Wand: ${where}`);
  for (const [what, box] of Object.entries(PLAN.galerie!.objekte)) assert.ok(!insideBox(planBox(box), [x, y, f.position.y * 100], 15), `in „${what}“: ${where}`);
};
let calm = false;
Object.assign(globalThis, { location: { search: "" }, matchMedia: () => ({ get matches() { return calm; } }) });

test("FA-E-37: Einfahrt: beginnt weit neben der Standardansicht, rastet auf ihr ein und ruht dort", () => {
  const { gallery, desk, follow, run } = setup();
  gallery.arrive();
  assert.ok(desk.update(0).position.distanceTo(follow().position) > 2, "sonst gäbe es nichts zu gleiten");
  run(REVEAL.hold + REVEAL.glide + 0.05, clear);
  const f = desk.update(0);
  assert.ok(f.position.distanceTo(follow().position) < 1e-6 && f.target.distanceTo(follow().target) < 1e-6);
  assert.equal(desk.owner, undefined);
});

test("FA-E-37: Mit „Bewegung verringern“ steht die Kamera nach der Ankunft gleich auf der Standardansicht", () => {
  calm = true;
  try {
    const { gallery, desk, follow, run } = setup();
    gallery.arrive();
    run(REVEAL.hold + REVEAL.glide, (f) => assert.ok(f.position.distanceTo(follow().position) < 1e-6));
    assert.equal(desk.owner, undefined);
  } finally { calm = false; }
});

test("FA-E-37: Kolbens Zeile gibt es wörtlich, die Kamera geht dazu auf das Gemälde zu und zurück", () => {
  const lines = JSON.stringify(def.onEnter).match(/"text":"[^"]+/g)!.map((s) => s.slice(8));
  const text = lines.find((s) => s.startsWith(FRAME_LINE));
  assert.ok(text, "Die Zeile fehlt in content3d, die Fahrt käme nie");
  const { state, desk, follow, run } = setup(), home = follow().position;
  state.speech = { actor: "figur-kolben", character: "kolben", text: text!, durationMs: 9e3, textColor: "#fff" };
  let most = 0, aside = 0; const [x0] = frame.toPlan(home);
  run(APPROACH.sec + 0.05, (f) => { clear(f); most = Math.max(most, f.position.distanceTo(home)); aside = Math.max(aside, Math.abs(frame.toPlan(f.position)[0] - x0)); });
  assert.ok(Math.abs(most - APPROACH.by) < 0.01 && aside < 1, `${most.toFixed(2)} m heran, ${aside.toFixed(1)} Einheiten zur Seite`);
  assert.equal(desk.owner, undefined);
  assert.ok(desk.update(0).position.distanceTo(home) < 1e-6);
});

test("FA-E-37: Beim zweiten Wanderer schneidet die Kamera zur Sonne, Lio und der Wanderer stehen links und rechts davon", () => {
  const { host, state, desk, follow, run } = setup(), { verbs, walkTo } = def.hotspots!["hotspot-wanderer-mitte"]!, spoken = JSON.stringify(verbs);
  for (const line of SUN_LINES) assert.ok(spoken.includes(line), `„${line}“ fehlt in content3d`);
  [state.player.x, state.player.y] = [walkTo.x, walkTo.y];
  host.runtime.runEffects(verbs!.talk!);
  run(1);
  assert.equal(desk.owner, "sonne");
  const f = desk.update(0), camera = new PerspectiveCamera(SUN.fov, 16 / 9, 0.1, 60);
  camera.position.copy(f.position);
  camera.lookAt(f.target);
  camera.updateMatrixWorld(true);
  const across = (x: number, z: number) => frame.toWorld([x, z], 1.5).project(camera).x, [lio, walker, sun] = [across(walkTo.x, walkTo.y), across(1440, -2100), across(960, -8000)];
  assert.ok(lio > -0.9 && lio < sun - 0.1 && walker > sun + 0.1 && walker < 0.9, `Lio ${lio.toFixed(2)}, Sonne ${sun.toFixed(2)}, Wanderer ${walker.toFixed(2)}`);
  for (let i = 0; host.runtime.busy && i < 20; i++) run(1);
  assert.equal(desk.owner, undefined);
  assert.ok(desk.update(0).position.distanceTo(follow().position) < 1e-6);
});

test("FA-E-37: Ein Klick bricht die Einfahrt ab", () => {
  const { host, gallery, desk, follow, run } = setup();
  gallery.arrive();
  run(0.8);
  host.runtime.dispatch({ type: "skip" });
  assert.equal(desk.owner, undefined);
  run(0.5);
  assert.ok(desk.update(0).position.distanceTo(follow().position) < 1e-6);
});

test("FA-E-37: Kompassnadel: zeigt zur nächsten Ecke des Wegs, nicht zum Ziel, und zittert in Ruhe", () => {
  assert.equal(bearing([0, 0], [0, -1]), 0);
  assert.ok(Math.abs(bearing([0, 0], [-1, 0]) - Math.PI / 2) < 1e-9, "links ist 90° gegen den Uhrzeigersinn");
  const { ctx, state } = setup(), compass = createNeedle(ctx), run = (sec: number) => { let far = 0; const at = needle.rotation.z; for (let t = 0; t < sec; t += STEP) { compass.update(STEP); far = Math.max(far, Math.abs(needle.rotation.z - at)); } return far * MathUtils.RAD2DEG; };
  state.player.path = [[1065, 770], [1065, 200]];
  run(6);
  assert.ok(Math.abs(needle.rotation.z * MathUtils.RAD2DEG + 90) < 1, `${needle.rotation.z * MathUtils.RAD2DEG}°, die erste Ecke liegt genau rechts`);
  state.player.path = [];
  run(4);
  const far = run(4);
  assert.ok(far > 1 && far < 3.5 * TREMBLE, `${far.toFixed(1)}°`);
});
