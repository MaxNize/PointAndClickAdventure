// Der graue Lehrsaal des vorläufigen Spiels `kapitel1`: Jedes Ziel ist aus der Standardkamera zu treffen, hell und bei geschlossenen Läden,
// Wege und Kameras halten Abstand zu Kästen und Figuren, und wer die Tür öffnet, sieht auf den Ofen.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3, PerspectiveCamera, Raycaster, Scene, Vector3, type Mesh, type Object3D } from "three/webgpu";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import type { Point } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { playWalkthrough } from "../../../tools/content/demoPlay.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { nodeShotName, PLAYER_SPEAKER, shotName, talksOf } from "../features/director/dialogShots.ts";
import { inWall } from "../features/director/follow.ts";
import { createPick } from "../input/pick.ts";
import { createActors } from "./actors.ts";
import type { SceneEvents } from "./context.ts";
import { checkDoors } from "./doorChecks.ts";
import { doorBetween } from "./doors.ts";
import { FIGURES } from "./figures.ts";
import { loadGame } from "./loadGame.ts";
import type { NightLook } from "./nightLook.ts";
import { noCanvas } from "./noCanvas.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import { createStage } from "./stage.ts";
import { applyFov, arrivalGoal, goalAt, standardGoal, type CameraGoal } from "./viewCamera.ts";

const { content, files, errors, worlds, issues } = loadGame(GAMES.kapitel1!), ROOMS = ["lehrgang", "lehrsaal"], SAAL = "lehrsaal", TALL = 1.65;
const SCREEN = { left: 0, top: 0, width: 1920, height: 1080 }, LOOK = { rim: 1, crease: 1 };
const NIGHT = { stages: { fremd: LOOK, angesprochen: LOOK, bekannt: LOOK }, wave: { seconds: 1, edge: 0.1, glow: 1 } } as unknown as NightLook;
// Der Graukörper kennt nur die Figuren der Demo. Für die Klickprobe reicht deren Maß.
for (const id of content.characters.keys()) FIGURES[id] ??= FIGURES.vita!;

/** Der Professor ist da. Hell stehen alle Läden offen, dunkel sind alle zu. */
const LIGHT = ["lehrgang.betreten", "vorlesung.kennengelernt", "vorlesung.professor-da", "vorlesung.vorbei"], DARK = [...LIGHT, "lehrsaal.laden-1", "lehrsaal.laden-2", "lehrsaal.laden-3"];
const roomOf = (id: string) => content.rooms.get(id)!.def;

function play(t: { after(fn: () => void): void }) {
  noCanvas(t);
  const { startRoom: room, startSpawn: spawn, player } = content.game!, host = createRuntimeHost(createRuntime(content, { room, spawn })), { runtime } = host;
  const camera = new PerspectiveCamera(34, 16 / 9, 0.1, 60), assets = new Map<string, never>();
  const stage = createStage({ scene: new Scene(), content, worlds, assets, onHit: () => undefined });
  const actors = createActors({ host, stage, events: createEventBus<SceneEvents>(), assets, players: [player], figures: new Map(), nightLook: NIGHT, camera });
  const pick = createPick({ camera, rect: () => SCREEN, room: () => ({ frame: stage.active.frame, height: stage.active.world.frame.height }), actors: actors.targets, hotspots: () => stage.active.targets });
  const enter = (id: string, flags: readonly string[] = LIGHT) => {
    for (const f of DARK) if (flags.includes(f)) runtime.setFlag(f); else runtime.state.flags.delete(f);
    runtime.state.room = id; stage.setActive(id); stage.show([id]); stage.sync(runtime.state, { snap: true }); actors.reset(id, { player: true }); actors.refresh();
  };
  /** Alles Sichtbare, das den Blick aufhält. Ohne die Spielfigur, Klickkörper und Beschriftungen */
  const solid = () => {
    const out: Mesh[] = [], collect = (o: Object3D) => { if (o === actors.view("player")!.root || !o.visible) return; if ((o as Mesh).isMesh && o.userData.target === undefined && o.name !== "beschriftung") out.push(o as Mesh); o.children.forEach(collect); };
    stage.scene.updateMatrixWorld(true);
    collect(stage.scene);
    return out;
  };
  /** Freie Sicht von `from` nach `to`? Sonst der Abstand zum ersten Hindernis */
  const blockedAt = (from: Vector3, to: Vector3) => new Raycaster(from.clone(), to.clone().sub(from).normalize(), 0.01, from.distanceTo(to)).intersectObjects(solid(), false)[0]?.distance;
  const look = ({ position, target, fov }: CameraGoal) => { applyFov(camera, fov); camera.position.copy(position); camera.lookAt(target); camera.updateMatrixWorld(true); };
  const bodyOf = (target: string) => [...actors.targets(), ...stage.active.targets].find((o) => o.userData.target === target);
  /** Was trifft ein Klick auf die Mitte des Ziels? */
  const aim = (target: string): string => {
    const body = bodyOf(target);
    if (!body) return "kein Klickkörper";
    body.updateWorldMatrix(true, true);
    const middle = new Box3().setFromObject(body).getCenter(new Vector3()), at = middle.clone().project(camera);
    if (Math.abs(at.x) > 1 || Math.abs(at.y) > 1) return "außerhalb des Bildes";
    const ray = new Raycaster(camera.position.clone(), middle.clone().sub(camera.position).normalize()), seen = ray.intersectObjects(solid(), false)[0]?.distance ?? Infinity;
    ray.layers.enableAll();
    if (seen < ray.intersectObject(body, true)[0]!.distance - 1e-3) return "verdeckt";
    return pick(((at.x + 1) / 2) * SCREEN.width, ((1 - at.y) / 2) * SCREEN.height)?.target ?? "nichts";
  };
  return { stage, camera, enter, look, aim, bodyOf, blockedAt, state: runtime.state };
}
const targetsOf = (id: string, state: Parameters<typeof evalCondition>[1]) => {
  const { hotspots = {}, characters = [] } = roomOf(id);
  return [...Object.keys(hotspots), ...characters.filter((c) => !c.visibleIf || evalCondition(c.visibleIf, state)).map((c) => c.character)];
};

test("FA-E-40: Kapitel 1 ist gültig: Kern, zwei Räume, Tür an derselben Stelle, der Lösungsweg erreicht das Ende", () => {
  assert.deepEqual([errors, issues], [[], []]);
  assert.deepEqual([...worlds.keys()].sort(), ROOMS);
  assert.deepEqual(checkDoors(worlds, new Map([...content.rooms].map(([id, r]) => [id, r.def]))), []);
  const { failure, errors: broken } = playWalkthrough(files as never, files["content/walkthrough.json"] as never);
  assert.deepEqual([failure ?? null, broken], [null, []]);
});

test("FA-E-40: Im Lehrsaal trifft ein Klick aus der Standardkamera jedes der 13 Ziele und jede Figur, hell und dunkel", (t) => {
  const game = play(t);
  for (const id of ROOMS) for (const [when, flags] of [["hell", LIGHT], ["dunkel", DARK]] as const) {
    game.enter(id, flags);
    game.look(standardGoal(game.stage.active.frame, game.stage.active.view));
    const targets = targetsOf(id, game.state);
    assert.equal(targets.length, id === SAAL ? 13 + 3 : 2);
    assert.deepEqual(targets.flatMap((h) => { const hit = game.aim(h); return hit === h ? [] : [`${h}: ${hit}`]; }), [], `${id} ${when}`);
  }
});

test("FA-E-40: Vita bleibt an jedem Ziel ganz im Bild, bei der Einfahrt mit dem Kopf", (t) => {
  const game = play(t), out: string[] = [];
  for (const [id, spawn] of [["lehrgang", "von-lehrsaal"], [SAAL, "von-lehrgang"]] as const) {
    game.enter(id);
    const { frame, view, world } = game.stage.active, { spawns, hotspots = {}, characters = [] } = roomOf(id), entry = spawns[spawn]!;
    const check = (goal: CameraGoal, { x, y }: { x: number; y: number }, name: string, heights = [0.02, 1.6]) => {
      game.look(goal);
      for (const h of heights) { const p = frame.toWorld([x, y], h).project(game.camera); if (Math.abs(p.x) > 0.98 || Math.abs(p.y) > 1) out.push(`${id} ${name} [${x}, ${y}] Höhe ${h}: ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`); }
    };
    for (const p of [...Object.values(spawns), ...Object.values(hotspots).map((h) => h.walkTo), ...characters.map((c) => c.walkTo)]) check(goalAt(frame, world, [p.x, p.y]), p, "Folgekamera");
    check(arrivalGoal(frame, view, world, [entry.x, entry.y]), entry, "Einfahrt", [1.2, 1.6]);
  }
  assert.deepEqual(out, []);
});

type Footprint = { asset: string; mid: Point; half: Point; from: number; to: number };
/** Kästen eines Raums im Grundriss (Einheiten) mit Unter- und Oberkante (m), gedrehte nur mit ihrem Umkreis. Ohne Flächen auf dem Boden */
const boxesOf = (id: string): Footprint[] => worlds.get(id)!.assets.flatMap((a) => (a.grey ?? []).flatMap((g) => {
  const from = (a.elevation ?? 0) + g.at[1] - g.box[1] / 2, round = g.turn === undefined ? undefined : Math.hypot(g.box[0], g.box[2]) / 2;
  return from + g.box[1] < 0.05 ? [] : [{ asset: a.id, mid: [a.at![0] + g.at[0] / U, a.at![1] + g.at[2] / U] as Point, half: [(round ?? g.box[0] / 2) / U, (round ?? g.box[2] / 2) / U] as Point, from, to: from + g.box[1] }];
}));
const crosses = ([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) => (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax;
const inside = (p: Point, ring: readonly Point[]) => ring.filter((a, i) => crosses(p, a, ring[(i + 1) % ring.length]!)).length % 2 === 1;
/** Raster über der Grundfläche, alle 2,5 cm */
const gridOf = ({ mid, half }: Footprint): Point[] => {
  const along = (k: 0 | 1) => Array.from({ length: Math.floor((2 * half[k]) / 5) + 1 }, (_, i) => mid[k] - half[k] + 5 * i);
  return along(0).flatMap((x) => along(1).map((y): Point => [x, y]));
};

test("FA-E-40: Laufflächen und Figuren bleiben von den Kästen weg, und jedes Laufziel liegt 5 cm im Weg", () => {
  const near = ROOMS.flatMap((id) => {
    const { walkable: { outer, holes = [] }, hotspots = {}, characters = [] } = roomOf(id), walk = (p: Point) => inside(p, outer) && !holes.some((h) => inside(p, h));
    const low = boxesOf(id).filter((b) => b.from < 1.7);
    const goals = [...Object.entries(hotspots).map(([name, h]) => [name, h.walkTo] as const), ...characters.map((c) => [c.character, c.walkTo] as const)];
    return [
      ...low.filter((f) => gridOf(f).some(walk)).map((f) => `${id}: ${f.asset} auf dem Weg`),
      ...low.flatMap((f) => characters.filter((c) => Math.abs(c.x - f.mid[0]) < f.half[0] + 20 && Math.abs(c.y - f.mid[1]) < f.half[1] + 20).map((c) => `${id}: ${c.character} an ${f.asset}`)),
      ...goals.filter(([, { x, y }]) => [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]].some(([dx, dy]) => !walk([x + dx!, y + dy!]))).map(([name]) => `${id}: Laufziel von ${name}`),
    ];
  });
  assert.deepEqual(near, []);
});

test("FA-E-31: Wer die Tür zum Lehrsaal öffnet, sieht auf das Feuer im Ofen, nicht auf eine leere Wand", (t) => {
  const game = play(t);
  game.enter(SAAL, []);
  const door = doorBetween(worlds, "lehrgang", SAAL)!, eye = door.position.clone().addScaledVector(door.into, Math.sign(door.into.x) * -0.6).setY(1.6), oven = game.bodyOf("hotspot-athanor");
  assert.ok(oven, "ohne Ofen ist die Wand gegenüber leer");
  oven.updateWorldMatrix(true, true);
  const fire = new Box3().setFromObject(oven), at = fire.getCenter(new Vector3()).setX(fire.max.x).setY(0.8), ahead = at.clone().sub(eye);
  assert.ok((ahead.angleTo(new Vector3(-1, 0, 0)) * 180) / Math.PI < 8, "der Ofen liegt nicht gegenüber der Tür");
  assert.ok(ahead.length() > 9, `nur ${ahead.length().toFixed(1)} m weit`);
  const blocked = game.blockedAt(eye, at);
  assert.ok(blocked === undefined || blocked > ahead.length() - 0.15, `nach ${blocked?.toFixed(1)} m verdeckt`);
});

const speakersOf = (dialog: string) => [...new Set([PLAYER_SPEAKER, ...Object.values(content.dialogs.get(dialog)!.nodes).flatMap((n) => n.lines.map((l) => l.speaker))])];
const TALKS = ROOMS.flatMap((id) => talksOf(roomOf(id)).map((talk) => ({ id, talk })));

test("FA-E-37: Jedes Gespräch hat je Sprecher eine Ansicht, und jede Gesprächsansicht zeigt jemanden", () => {
  assert.deepEqual([...new Set(TALKS.map(({ talk }) => talk.dialog))].sort(), [...content.dialogs.keys()].sort());
  const wanted = new Set(TALKS.flatMap(({ talk: { dialog } }) => speakersOf(dialog).map((s) => shotName(dialog, s)))), nodes = new Set(TALKS.flatMap(({ talk: { dialog } }) => Object.keys(content.dialogs.get(dialog)!.nodes).map((n) => nodeShotName(dialog, n))));
  const there = ROOMS.flatMap((id) => Object.keys(worlds.get(id)!.cameras)).filter((name) => name.startsWith("gespraech-"));
  assert.deepEqual([...wanted].filter((name) => !there.includes(name)), []);
  assert.deepEqual(there.filter((name) => !wanted.has(name) && !nodes.has(name)), []);
});

type Game = ReturnType<typeof play>;
/** Woran jede benannte Kamera des aktiven Raums zu nah steht */
function crowded({ stage: { active: { frame, view, world } } }: Game, id: string): string[] {
  const boxes = boxesOf(id), { characters = [] } = roomOf(id);
  return Object.entries(world.cameras).filter(([name]) => name !== "standard").flatMap(([name, { position: [mx, y, mz] }]) => {
    const [x, z]: Point = [mx / U, mz / U], over = (b: Footprint) => Math.abs(x - b.mid[0]) < b.half[0] + 30 && Math.abs(z - b.mid[1]) < b.half[1] + 30;
    return [
      ...(inWall(frame, view, frame.toWorld([x, z], y)) ? [`${name} in der Wand`] : []),
      ...boxes.filter((b) => over(b) && y > b.from - 0.15 && y < b.to + 0.15).map((b) => `${name} an ${b.asset}`),
      ...characters.filter((c) => Math.hypot(c.x - x, c.y - z) * U < 0.9).map((c) => `${name} an ${c.character}`),
    ];
  });
}
/** Was an der Ansicht eines Sprechers nicht stimmt. Alle stehen in einer Reihe: Jede Ansicht bleibt auf der Seite der Standardkamera. */
function badShot(game: Game, id: string, { dialog, stand }: { dialog: string; stand: Point }, speaker: string): string[] {
  const { frame, world } = game.stage.active, { position, target, fov } = world.cameras[shotName(dialog, speaker)]!, place = roomOf(id).characters!.find((c) => c.character === speaker), at: Point = place ? [place.x, place.y] : stand;
  const from = frame.toWorld([position[0] / U, position[2] / U], position[1]), face = frame.toWorld(at, TALL * 0.88), free = game.blockedAt(from, face.clone().lerp(from, 0.35 / from.distanceTo(face)));
  game.look({ position: from, target: frame.toWorld([target[0] / U, target[2] / U], target[1]), fov });
  const seen = face.project(game.camera), wrong = {
    "falsche Seite": position[2] / U < at[1] + 60, [`nach ${free?.toFixed(1)} m verdeckt`]: free !== undefined,
    [`Gesicht bei ${seen.x.toFixed(2)}/${seen.y.toFixed(2)} im Bild`]: Math.abs(seen.x) > 0.6 || Math.abs(seen.y - 0.225) > 0.275,
  };
  return Object.entries(wrong).filter(([, bad]) => bad).map(([what]) => `${dialog}, ${speaker}: ${what}`);
}

test("FA-E-37: Keine Ansicht steht in Wand, Kasten oder Figur, und jedes Gesicht im Gespräch ist frei und auf derselben Seite", (t) => {
  const game = play(t);
  const out = ROOMS.flatMap((id) => {
    game.enter(id);
    return [...crowded(game, id), ...TALKS.filter((k) => k.id === id).flatMap(({ talk }) => speakersOf(talk.dialog).flatMap((speaker) => badShot(game, id, talk, speaker)))];
  });
  assert.deepEqual([...new Set(out)], []);
});
