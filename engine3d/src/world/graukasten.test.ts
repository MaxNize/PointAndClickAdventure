// Ein ganzes Spiel ohne ein einziges Modell, nur aus Daten: Jedes Ziel ist aus der Standardkamera zu treffen, der Lösungsweg
// führt zum Ende. Das Testspiel liegt in e2e/fixtures/graukasten.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { Box3, PerspectiveCamera, Raycaster, Scene, Vector3, type Mesh, type Object3D } from "three/webgpu";
import { validateContent } from "@engine/core/content/validate.ts";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { toCommand, type Walkthrough } from "@engine/core/walkthrough/steps.ts";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import { readContent } from "../../../tools/content/readContent.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { createPick, shownHotspots } from "../input/pick.ts";
import { createActors } from "./actors.ts";
import type { SceneEvents } from "./context.ts";
import { checkDoors } from "./doorChecks.ts";
import { checkGrey } from "./greyChecks.ts";
import type { NightLook } from "./nightLook.ts";
import { noCanvas } from "./noCanvas.ts";
import { composeRooms, type ComposedRoom } from "./room3d.ts";
import { checkRoom } from "./roomChecks.ts";
import type { Room3D } from "./schema.ts";
import { createStage } from "./stage.ts";
import { applyFov, goalAt, standardGoal, type CameraGoal } from "./viewCamera.ts";

const GAME = path.join(ROOT, "e2e/fixtures/graukasten"), DIELE = "probe-diele", KAMMER = "probe-kammer";
const LOOK = { rim: 1, crease: 1 }, NIGHT = { stages: { fremd: LOOK, angesprochen: LOOK, bekannt: LOOK }, wave: { seconds: 1, edge: 0.1, glow: 1 } } as unknown as NightLook;
const { files } = readContent(path.join(GAME, "content")), { content, errors: contentErrors } = validateContent(files);
/** Das Testspiel, `edit` ändert vorher seine 3D-Dateien */
function composed(edit: (file: Record<string, { assets: { id: string; grey?: object[] }[] }>) => void = () => {}): Map<string, ComposedRoom> {
  const world = readWorld(GAME);
  assert.deepEqual(world.issues, []);
  edit(world.files as never);
  const { rooms, issues } = composeRooms(world.files);
  assert.deepEqual(issues, []);
  return rooms;
}
const worldsOf = (rooms: Map<string, ComposedRoom>) => new Map<string, Room3D>([...rooms].map(([id, r]) => [id, r.room]));
const errorsOf = (rooms: Map<string, ComposedRoom>) => [
  ...[...rooms].flatMap(([id, r]) => { const { def } = content.rooms.get(id)!; return [...checkRoom(r, def), ...checkGrey(r, def)]; }),
  ...checkDoors(worldsOf(rooms), new Map([...content.rooms].map(([id, r]) => [id, r.def]))),
].filter((i) => i.level === "error").map((i) => `${i.code} ${i.path}`);

const SCREEN = { left: 0, top: 0, width: 1920, height: 1080 };
/** Bühne, Figuren und Kamera wie im Spiel, aber ohne ein einziges Asset */
function play(t: { after(fn: () => void): void }, worlds: Map<string, Room3D>) {
  noCanvas(t);
  const { startRoom: room, startSpawn: spawn } = content.game!, host = createRuntimeHost(createRuntime(content, { room, spawn })), { runtime } = host;
  const camera = new PerspectiveCamera(34, SCREEN.width / SCREEN.height, 0.1, 60), assets = new Map<string, never>(), failed: string[] = [];
  const stage = createStage({ scene: new Scene(), content, worlds, assets, onHit: () => undefined });
  const actors = createActors({ host, stage, events: createEventBus<SceneEvents>(), assets, players: ["lio"], figures: new Map(), nightLook: NIGHT, camera });
  const enter = (id: string) => { stage.setActive(id); stage.show([id]); stage.sync(runtime.state, { snap: true }); actors.reset(id, { player: true }); actors.refresh(); };
  runtime.events.on("roomEntered", (e) => enter(e.room));
  runtime.events.on("flagChanged", () => stage.sync(runtime.state));
  runtime.events.on("error", (e) => failed.push(e.code));
  for (const id of stage.rooms.keys()) enter(id);
  enter(room);
  const pick = createPick({ camera, rect: () => SCREEN, room: () => ({ frame: stage.active.frame, height: stage.active.world.frame.height }), actors: actors.targets, hotspots: () => shownHotspots(stage.active, runtime.state) });
  /** Alles, was man sieht, außer Schrift und Spielfigur */
  const solid = () => {
    const out: Mesh[] = [], collect = (o: Object3D) => { if (o === actors.view("player")!.root || !o.visible) return; if ((o as Mesh).isMesh && o.userData.target === undefined && o.name !== "beschriftung") out.push(o as Mesh); o.children.forEach(collect); };
    stage.scene.updateMatrixWorld(true);
    collect(stage.scene);
    return out;
  };
  /** Was trifft ein Klick auf die Mitte des Klickkörpers? Steht etwas davor, zählt es statt des Ziels. */
  const aim = (target: string, goal: CameraGoal): string | undefined => {
    applyFov(camera, goal.fov);
    camera.position.copy(goal.position); camera.lookAt(goal.target); camera.updateMatrixWorld(true);
    const body = [...actors.targets(), ...stage.active.targets].find((o) => o.userData.target === target);
    if (!body) return "kein Klickkörper";
    body.updateWorldMatrix(true, true);
    const middle = new Box3().setFromObject(body).getCenter(new Vector3()), at = middle.clone().project(camera);
    if (Math.abs(at.x) > 1 || Math.abs(at.y) > 1) return "außerhalb des Bildes";
    const ray = new Raycaster(camera.position.clone(), middle.clone().sub(camera.position).normalize()), seen = ray.intersectObjects(solid(), false)[0]?.distance ?? Infinity;
    ray.layers.enableAll();
    const own = ray.intersectObject(body, true)[0]!.distance;
    if (seen < own - 1e-3) return "verdeckt";
    return pick(((at.x + 1) / 2) * SCREEN.width, ((1 - at.y) / 2) * SCREEN.height)?.target;
  };
  return { host, stage, actors, failed, enter, aim, standard: () => standardGoal(stage.active.frame, stage.active.view), now: () => goalAt(stage.active.frame, stage.active.world, [runtime.state.player.x, runtime.state.player.y]) };
}
/** Alle Klickziele eines Raums: Hotspots, Figuren, Gegenstände */
const targetsOf = (id: string) => { const { def } = content.rooms.get(id)!; return [...Object.keys(def.hotspots ?? {}), ...(def.characters ?? []).map((c) => c.character), ...(def.items ?? []).map((i) => i.item)]; };
/** Ziele, die der Strahl nicht als Erstes trifft, mit dem, was stattdessen da ist */
const missed = (game: ReturnType<typeof play>, id: string) => { game.enter(id); return targetsOf(id).flatMap((h) => { const hit = game.aim(h, game.standard()); return hit === h ? [] : [`${h}: ${hit}`]; }); };

test("FA-E-40: das Testspiel ist gültig: Kern, Räume, Kästen und Türen ohne Fehler", () => {
  assert.deepEqual(contentErrors, []);
  const rooms = composed();
  assert.deepEqual([...rooms.keys()], [DIELE, KAMMER]);
  assert.deepEqual(errorsOf(rooms), []);
});

test("FA-E-40: ohne ein einziges Modell trifft ein Strahl aus der Standardkamera jedes Ziel als Erstes", (t) => {
  const game = play(t, worldsOf(composed()));
  assert.equal(targetsOf(DIELE).length + targetsOf(KAMMER).length, 7);
  for (const id of [DIELE, KAMMER]) assert.deepEqual(missed(game, id), [], id);
});

test("FA-E-40: der Lösungsweg führt mit Klicks auf die Kästen bis zum Ende, die Kästen folgen dem Spielstand", (t) => {
  const game = play(t, worldsOf(composed())), { runtime } = game.host, visited = new Set<string>();
  const lid = (part: string) => { let on: boolean | undefined; game.stage.room(DIELE).group.traverse((o) => { if (o.userData.name === `grau:${part}`) on = o.visible; }); return on; };
  assert.deepEqual([lid("truhe-zu"), lid("truhe-auf")], [true, false]);
  runtime.start();
  for (const step of (files["content/walkthrough.json"] as Walkthrough).steps) {
    if (typeof step.target === "string") assert.equal(game.aim(step.target, game.now()), step.target, JSON.stringify(step));
    visited.add(runtime.state.room);
    const mapped = toCommand(step);
    assert.ok(mapped.ok && runtime.dispatch(mapped.command).ok, JSON.stringify(step));
    assert.ok(settle(runtime, DEFAULTS), `kommt nicht zur Ruhe: ${JSON.stringify(step)}`);
  }
  assert.ok(runtime.state.ended, "Ende erreicht");
  assert.deepEqual([...visited], [DIELE, KAMMER]);
  assert.deepEqual([lid("truhe-zu"), lid("truhe-auf")], [false, true]);
  assert.deepEqual(game.failed, []);
});

test("FA-E-40: der Schlüssel liegt auf dem Tisch, nicht auf dem Boden und nicht auf der Lampe", (t) => {
  const { actors } = play(t, worldsOf(composed()));
  assert.ok(Math.abs(actors.view("gegenstand-probe-schluessel", DIELE)!.root.position.y - 0.78) < 1e-6);
});

test("FA-E-40: die Schrift über einem Gegenstand ohne GLB zeigt auch in gedrehten Räumen zur Standardkamera", (t) => {
  for (const rotationY of [0, 90, -152]) {
    const rooms = worldsOf(composed());
    rooms.get(DIELE)!.frame.rotationY = rotationY;
    const { actors, standard } = play(t, rooms);
    const { root } = actors.view("gegenstand-probe-schluessel", DIELE)!, words: Object3D[] = [], { position, target } = standard();
    root.updateWorldMatrix(true, true);
    root.traverse((o) => { if (o.name === "beschriftung") words.push(o); });
    assert.equal(words.length, 1);
    const toCamera = position.clone().sub(target).setY(0).normalize();
    assert.ok(words[0]!.getWorldDirection(new Vector3()).dot(toCamera) > 0.9, `Raum um ${rotationY}° gedreht`);
  }
});

test("FA-E-40: Gegenprobe: Ein Kasten vor der Truhe und ein Hotspot ohne Kasten fallen auf", (t) => {
  const assets = (f: Parameters<NonNullable<Parameters<typeof composed>[0]>>[0]) => f[`world3d/${DIELE}/base.json`]!.assets;
  const blocked = play(t, worldsOf(composed((f) => assets(f).push({ id: "probe-schrank", at: [780, 330], grey: [{ box: [1.2, 1.2, 0.3], at: [0, 0.6, 0] }] } as never))));
  assert.deepEqual(missed(blocked, DIELE), ["hotspot-truhe: verdeckt"]);
  const without = composed((f) => { delete assets(f).find((a) => a.id === "probe-truhe")!.grey; });
  assert.deepEqual(errorsOf(without), ["room3d.grey-missing hotspots.hotspot-truhe"]);
});
