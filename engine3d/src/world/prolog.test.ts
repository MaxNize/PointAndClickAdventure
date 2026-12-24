// Der graue Prolog: Jedes Ziel ist aus der Standardkamera zu treffen, die Türen sitzen, und niemand steht in einem Möbel.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3, PerspectiveCamera, Raycaster, Scene, Vector3, type Mesh, type Object3D } from "three/webgpu";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import type { Point } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { createPick } from "../input/pick.ts";
import { createActors } from "./actors.ts";
import type { SceneEvents } from "./context.ts";
import { checkDoors } from "./doorChecks.ts";
import { FIGURES } from "./figures.ts";
import { loadGame } from "./loadGame.ts";
import type { NightLook } from "./nightLook.ts";
import { noCanvas } from "./noCanvas.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import { createStage } from "./stage.ts";
import { applyFov, arrivalGoal, goalAt, standardGoal, type CameraGoal } from "./viewCamera.ts";

const { content, errors, worlds, issues } = loadGame(GAMES.hauptspiel!), ROOMS = ["korridor", "pruefungssaal", "vorplatz", "zimmer"];
const SCREEN = { left: 0, top: 0, width: 1920, height: 1080 }, LOOK = { rim: 1, crease: 1 };
const NIGHT = { stages: { fremd: LOOK, angesprochen: LOOK, bekannt: LOOK }, wave: { seconds: 1, edge: 0.1, glow: 1 } } as unknown as NightLook;
// Der Graukörper kennt nur die Figuren der Demo. Für die Klickprobe reicht deren Maß.
for (const id of content.characters.keys()) FIGURES[id] ??= FIGURES.vita!;

/** In der Prüfung ist auch Gutta im Saal, am Abend steht die Box im Zimmer */
const DAY = ["pruefung.begonnen"], EVENING = ["pruefung.begonnen", "zimmer.gutta-draussen", "zimmer.regina-kennengelernt", "rezeptbuch.gereicht", "rezeptbuch.erhalten", "pruefung.bestanden", "tag.abend"];

function play(t: { after(fn: () => void): void }) {
  noCanvas(t);
  const { startRoom: room, startSpawn: spawn } = content.game!, host = createRuntimeHost(createRuntime(content, { room, spawn })), { runtime } = host;
  const camera = new PerspectiveCamera(34, 16 / 9, 0.1, 60), assets = new Map<string, never>();
  const stage = createStage({ scene: new Scene(), content, worlds, assets, onHit: () => undefined });
  const actors = createActors({ host, stage, events: createEventBus<SceneEvents>(), assets, players: ["vita"], figures: new Map(), nightLook: NIGHT, camera });
  const enter = (id: string, flags: readonly string[] = DAY) => { for (const f of [...DAY, ...EVENING]) if (flags.includes(f)) runtime.setFlag(f); else runtime.state.flags.delete(f); runtime.state.room = id; stage.setActive(id); stage.show([id]); stage.sync(runtime.state, { snap: true }); actors.reset(id, { player: true }); actors.refresh(); };
  const pick = createPick({ camera, rect: () => SCREEN, room: () => ({ frame: stage.active.frame, height: stage.active.world.frame.height }), actors: actors.targets, hotspots: () => stage.active.targets });
  const solid = () => {
    const out: Mesh[] = [], collect = (o: Object3D) => { if (o === actors.view("player")!.root || !o.visible) return; if ((o as Mesh).isMesh && o.userData.target === undefined && o.name !== "beschriftung") out.push(o as Mesh); o.children.forEach(collect); };
    stage.scene.updateMatrixWorld(true);
    collect(stage.scene);
    return out;
  };
  const look = ({ position, target, fov }: CameraGoal) => { applyFov(camera, fov); camera.position.copy(position); camera.lookAt(target); camera.updateMatrixWorld(true); };
  /** Was trifft ein Klick auf die Mitte des Ziels, und wie breit ist es im Bild? */
  const aim = (target: string): string => {
    const body = [...actors.targets(), ...stage.active.targets].find((o) => o.userData.target === target);
    if (!body) return "kein Klickkörper";
    body.updateWorldMatrix(true, true);
    const bounds = new Box3().setFromObject(body), middle = bounds.getCenter(new Vector3()), at = middle.clone().project(camera);
    if (Math.abs(at.x) > 1 || Math.abs(at.y) > 1) return "außerhalb des Bildes";
    const ray = new Raycaster(camera.position.clone(), middle.clone().sub(camera.position).normalize()), seen = ray.intersectObjects(solid(), false)[0]?.distance ?? Infinity;
    ray.layers.enableAll();
    if (seen < ray.intersectObject(body, true)[0]!.distance - 1e-3) return "verdeckt";
    return pick(((at.x + 1) / 2) * SCREEN.width, ((1 - at.y) / 2) * SCREEN.height)?.target ?? "nichts";
  };
  return { stage, camera, enter, look, aim, state: runtime.state };
}
const roomOf = (id: string) => content.rooms.get(id)!.def;
/** Alles, was in diesem Spielstand anzuklicken ist */
const targetsOf = (id: string, state: Parameters<typeof evalCondition>[1]) => {
  const { hotspots = {}, characters = [] } = roomOf(id), shown = ({ visibleIf }: { visibleIf?: Parameters<typeof evalCondition>[0] | undefined }) => visibleIf === undefined || evalCondition(visibleIf, state);
  return [...Object.entries(hotspots).filter(([, h]) => shown(h)).map(([h]) => h), ...characters.filter(shown).map((c) => c.character)];
};
/** Hier kommt Vita durch die Tür */
const ENTRY = { vorplatz: roomOf("vorplatz").spawns.start, zimmer: roomOf("zimmer").spawns["von-korridor"], korridor: roomOf("korridor").spawns["von-zimmer"], pruefungssaal: roomOf("pruefungssaal").spawns["von-korridor"] } as Record<string, { x: number; y: number } | undefined>;
/** Alle Stellen, an denen Vita ankommt oder handelt */
const standsOf = (id: string) => { const d = roomOf(id); return [...Object.values(d.spawns), ...Object.values(d.hotspots ?? {}).map((h) => h.walkTo), ...(d.characters ?? []).map((c) => c.walkTo)].map(({ x, y }): Point => [x, y]); };

test("FA-E-40: der Prolog ist gültig: Kern, vier Räume, Türen an derselben Stelle", () => {
  assert.deepEqual([errors, issues], [[], []]);
  assert.deepEqual([...worlds.keys()].sort(), ROOMS);
  assert.deepEqual(checkDoors(worlds, new Map([...content.rooms].map(([id, r]) => [id, r.def]))), []);
});

test("FA-E-40: im Prolog trifft ein Klick aus der Standardkamera jedes Ziel, am Tag und am Abend", (t) => {
  const game = play(t);
  for (const [time, flags] of [["am Tag", DAY], ["am Abend", EVENING]] as const) for (const id of ROOMS) {
    game.enter(id, flags);
    game.look(standardGoal(game.stage.active.frame, game.stage.active.view));
    assert.deepEqual(targetsOf(id, game.state).flatMap((h) => { const hit = game.aim(h); return hit === h ? [] : [`${h}: ${hit}`]; }), [], `${id} ${time}`);
  }
});

test("FA-E-40: im Prolog bleibt Vita an jedem Ziel ganz im Bild, bei der Einfahrt mit dem Kopf", (t) => {
  const game = play(t), out: string[] = [];
  for (const id of ROOMS) {
    game.enter(id);
    const { frame, view, world } = game.stage.active;
    const check = (goal: CameraGoal, [x, y]: Point, name: string, heights = [0.02, 1.6]) => {
      game.look(goal);
      for (const h of heights) { const p = frame.toWorld([x, y], h).project(game.camera); if (Math.abs(p.x) > 0.98 || Math.abs(p.y) > 1) out.push(`${id} ${name} [${x}, ${y}] Höhe ${h}: ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`); }
    };
    for (const p of standsOf(id)) check(goalAt(frame, world, p), p, "Folgekamera");
    const [x, y] = [ENTRY[id]!.x, ENTRY[id]!.y];
    check(arrivalGoal(frame, view, world, [x, y]), [x, y], "Einfahrt", [1.2, 1.6]);
  }
  assert.deepEqual(out, []);
});

const crosses = ([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) => (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax;
const inside = (p: Point, ring: readonly Point[]) => ring.filter((a, i) => crosses(p, a, ring[(i + 1) % ring.length]!)).length % 2 === 1;
/** Schweben nur während der Übergabe zwischen zwei Händen */
const HANDED = ["rezeptbuch", "splitter"];
/** Grundfläche eines Kastens in Einheiten. Ohne Teppich und Dinge über Kopf, gedrehte Kästen stehen nur außerhalb der Lauffläche. */
const footprints = (id: string) => worlds.get(id)!.assets.filter((a) => !HANDED.includes(a.id)).flatMap((a) => (a.grey ?? []).flatMap((g) => {
  const base = (a.elevation ?? 0) + g.at[1] - g.box[1] / 2;
  return base + g.box[1] < 0.05 || base > 1.7 ? [] : [{ asset: a.id, mid: [a.at![0] + g.at[0] / U, a.at![1] + g.at[2] / U] as Point, half: [g.box[0] / 2 / U, g.box[2] / 2 / U] as Point }];
}));
type Footprint = ReturnType<typeof footprints>[number];
/** Raster über der Grundfläche, alle 2,5 cm */
const gridOf = ({ mid, half }: Footprint): Point[] => {
  const along = (k: 0 | 1) => Array.from({ length: Math.floor((2 * half[k]) / 5) + 1 }, (_, i) => mid[k] - half[k] + 5 * i);
  return along(0).flatMap((x) => along(1).map((y): Point => [x, y]));
};

test("FA-E-40: im Prolog bleiben Laufflächen und Figuren von den Möbeln weg", () => {
  const near = ROOMS.flatMap((id) => {
    const { walkable: { outer, holes = [] }, characters = [] } = roomOf(id);
    const walk = (p: Point) => inside(p, outer) && !holes.some((h) => inside(p, h));
    return footprints(id).flatMap((f) => [
      ...(gridOf(f).some(walk) ? [`${id} ${f.asset}`] : []),
      ...characters.filter((c) => Math.abs(c.x - f.mid[0]) < f.half[0] + 40 && Math.abs(c.y - f.mid[1]) < f.half[1] + 30).map((c) => `${id} ${c.character} an ${f.asset}`),
    ]);
  });
  assert.deepEqual(near, []);
});
