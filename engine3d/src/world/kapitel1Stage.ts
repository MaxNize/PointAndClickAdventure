// Prüfstand für die Räume von `kapitel1`, ohne Grafik: Klickstrahl aus der Kamera, freie Sicht, Grundriss der Graukästen, Abstand der Kameras.
// Jeder Raum hat seine eigene Testdatei, sie fragt hier.
import { Box3, PerspectiveCamera, Raycaster, Scene, Vector2, Vector3, type Mesh, type Object3D } from "three/webgpu";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { placementsOf, restOf } from "@engine/core/scene/placement.ts";
import type { Point } from "@engine/core/schema/index.ts";
import { isVisible, type WorldState } from "@engine/core/state/conditions.ts";
import type { Chalk } from "../../assets-src/kit/chalk.ts";
import { PICTURES } from "../../assets-src/tafel/pictures.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { PLAYER_SPEAKER, shotName, type Talk } from "../features/director/dialogShots.ts";
import { inWall } from "../features/director/follow.ts";
import { createPick, shownHotspots } from "../input/pick.ts";
import { createActors } from "./actors.ts";
import type { SceneEvents } from "./context.ts";
import { FIGURES, type FigureSpec } from "./figures.ts";
import { loadGame } from "./loadGame.ts";
import type { NightLook } from "./nightLook.ts";
import { noCanvas } from "./noCanvas.ts";
import { createRoomFrame, METERS_PER_UNIT as U } from "./roomFrame.ts";
import { createStage } from "./stage.ts";
import { applyFov, arrivalGoal, goalAt, type CameraGoal } from "./viewCamera.ts";

/** `worlds` enthält auch die Räume des Prologs, `own` nur die des Kapitels (docs/vertrag/schicht.md). */
export const { content, files, errors, worlds, issues, own, layer } = loadGame(GAMES.kapitel1!);
/** Wie groß jemand steht und wie viel tiefer der Kopf im Sitzen liegt (m). Mit dem Skelett gerechnet: `actorRest.test.ts` */
const TALL = 1.65;
export const SEATED = 0.4;
const SCREEN = { left: 0, top: 0, width: 1920, height: 1080 }, LOOK = { rim: 1, crease: 1 };
const NIGHT = { stages: { fremd: LOOK, angesprochen: LOOK, bekannt: LOOK }, wave: { seconds: 1, edge: 0.1, glow: 1 } } as unknown as NightLook;
// Der Graukörper kennt nur die Figuren der Demo. Für die Klickprobe reichen die Maße der Person, die Mitschüler und Professoren vertritt:
// Wie viel tiefer jemand sitzt, folgt aus der Höhe der Hüfte.
const PERSON: FigureSpec = { height: 1.628, width: 0.42, neck: 1.36, shoulder: 1.3, shoulderHalf: 0.12, hip: 1.013, arm: 0.4, stride: 1.06, accent: 0x7dffb0 };
for (const id of content.characters.keys()) FIGURES[id] ??= PERSON;

/** Der Professor ist da. Hell stehen alle Läden offen, dunkel sind alle zu. */
export const LIGHT = ["zeit.s1w1", "lehrgang.betreten", "vorlesung.kennengelernt", "vorlesung.professor-da", "vorlesung.vorbei"], DARK = [...LIGHT, "lehrsaal.laden-1", "lehrsaal.laden-2", "lehrsaal.laden-3", "lehrsaal.dunkel"];
export const roomOf = (id: string) => content.rooms.get(id)!.def;

export function play(t: { after(fn: () => void): void }) {
  noCanvas(t);
  const { startRoom: room, startSpawn: spawn, player } = content.game!, host = createRuntimeHost(createRuntime(content, { room, spawn })), { runtime } = host;
  const camera = new PerspectiveCamera(34, 16 / 9, 0.1, 60), assets = new Map<string, never>();
  const stage = createStage({ scene: new Scene(), content, worlds, assets, onHit: () => undefined });
  const actors = createActors({ host, stage, events: createEventBus<SceneEvents>(), assets, players: [player], figures: new Map(), nightLook: NIGHT, camera });
  const pick = createPick({ camera, rect: () => SCREEN, room: () => ({ frame: stage.active.frame, height: stage.active.world.frame.height }), actors: actors.targets, hotspots: () => shownHotspots(stage.active, runtime.state) });
  /** Raum im Kapitel, das Flag der Schicht ist immer gesetzt */
  const enter = (id: string, flags: readonly string[] = LIGHT) => {
    runtime.state.flags.clear(); for (const f of [layer!.since, ...flags]) runtime.setFlag(f);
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
  /** Was trifft ein Klick auf die Mitte des Ziels? Bei Sitzenden auf die Brust: Tiefer verdeckt sie die Reihe dahinter */
  const aim = (target: string): string => {
    const body = bodyOf(target);
    if (!body) return "kein Klickkörper";
    body.updateWorldMatrix(true, true);
    const box = new Box3().setFromObject(body), middle = box.getCenter(new Vector3()); if (restOf(roomOf(stage.active.id), target, runtime.state)) middle.y = box.max.y - 0.45;
    const at = middle.clone().project(camera);
    if (Math.abs(at.x) > 1 || Math.abs(at.y) > 1) return "außerhalb des Bildes";
    const ray = new Raycaster(camera.position.clone(), middle.clone().sub(camera.position).normalize()), seen = ray.intersectObjects(solid(), false)[0]?.distance ?? Infinity;
    ray.layers.enableAll();
    if (seen < ray.intersectObject(body, true)[0]!.distance - 1e-3) return "verdeckt";
    return pick(((at.x + 1) / 2) * SCREEN.width, ((1 - at.y) / 2) * SCREEN.height)?.target ?? "nichts";
  };
  /** Stellen im Bild (−1 bis 1), die das Ziel überdecken: ein Raster über seinem Umriss */
  const spotsOn = (body: Object3D, many = 12): Vector2[] => {
    const { min, max } = new Box3().setFromObject(body), seen = [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new Vector3(x, y, z).project(camera))));
    const span = (v: number[], i: number) => { const [a, b] = [Math.max(-1, Math.min(...v)), Math.min(1, Math.max(...v))]; return a + ((b - a) * (i + 0.5)) / many; };
    return Array.from({ length: many * many }, (_, i) => new Vector2(span(seen.map((p) => p.x), i % many), span(seen.map((p) => p.y), Math.floor(i / many))));
  };
  /** Was verdeckt das Ziel in der Entfernung `own`? Figuren gehen beim Klick vor, auch wenn ein Hotspot davorsteht. Zu sehen ist dort aber der Hotspot */
  const coverAt = (ray: Raycaster, own: number): string => {
    const front = ray.intersectObjects(shownHotspots(stage.active, runtime.state), true)[0];
    return front && front.distance < own - 1e-3 ? String(front.object.userData.target) : "verdeckt";
  };
  /** Welcher Anteil des Ziels im Bild lässt sich anklicken? Ein Klick auf die Mitte allein übersieht, was daneben davorsteht. `instead`: `verdeckt` von Möbeln oder das Ziel, das den Klick dort bekommt */
  const clickable = (target: string): { share: number; instead: string[] } => {
    const body = bodyOf(target);
    if (!body) return { share: 0, instead: ["kein Klickkörper"] };
    body.updateWorldMatrix(true, true);
    const ray = new Raycaster(), walls = solid();
    const hits = spotsOn(body).flatMap((at) => {
      ray.setFromCamera(at, camera); ray.layers.enableAll();
      const own = ray.intersectObject(body, true)[0]?.distance;
      if (own === undefined) return [];
      const wall = ray.intersectObjects(walls, false)[0]?.distance ?? Infinity;
      const got = pick(((at.x + 1) / 2) * SCREEN.width, ((1 - at.y) / 2) * SCREEN.height)?.target ?? "nichts";
      return [got === target && wall < own - 1e-3 ? coverAt(ray, own) : got];
    });
    return { share: hits.filter((h) => h === target).length / Math.max(1, hits.length), instead: [...new Set(hits)].filter((h) => h !== target) };
  };
  return { runtime, actors, stage, camera, enter, look, aim, clickable, bodyOf, blockedAt, state: runtime.state };
}
/** Alle Ziele, die es im Zustand `state` gibt */
export const targetsOf = (id: string, state: WorldState) => {
  const def = roomOf(id);
  return [...Object.entries(def.hotspots ?? {}).filter(([, h]) => isVisible(h.visibleIf, state)).map(([name]) => name), ...placementsOf(def, state).map((c) => c.character)];
};

type Footprint = { asset: string; mid: Point; half: Point; from: number; to: number };
/** Kästen eines Raums im Grundriss (Einheiten) mit Unter- und Oberkante (m), mit dem Asset gedreht. Einzeln gedrehte zählen mit ihrem Umkreis. Ohne Flächen auf dem Boden */
const boxesOf = (id: string): Footprint[] => worlds.get(id)!.assets.flatMap((a) => { const yaw = ((a.rotationY ?? 0) * Math.PI) / 180, c = Math.cos(yaw), s = Math.sin(yaw); return (a.grey ?? []).flatMap((g) => {
  const from = (a.elevation ?? 0) + g.at[1] - g.box[1] / 2, round = g.turn === undefined ? undefined : Math.hypot(g.box[0], g.box[2]) / 2, [w, d] = [round ?? g.box[0] / 2, round ?? g.box[2] / 2], [x, , z] = g.at;
  return from + g.box[1] < 0.05 ? [] : [{ asset: a.id, mid: [a.at![0] + (x * c + z * s) / U, a.at![1] + (z * c - x * s) / U] as Point, half: [(Math.abs(c) * w + Math.abs(s) * d) / U, (Math.abs(s) * w + Math.abs(c) * d) / U] as Point, from, to: from + g.box[1] }];
}); });
const crosses = ([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) => (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax;
const inside = (p: Point, ring: readonly Point[]) => ring.filter((a, i) => crosses(p, a, ring[(i + 1) % ring.length]!)).length % 2 === 1;
/** Raster über der Grundfläche, alle 2,5 cm */
const gridOf = ({ mid, half }: Footprint): Point[] => {
  const along = (k: 0 | 1) => Array.from({ length: Math.floor((2 * half[k]) / 5) + 1 }, (_, i) => mid[k] - half[k] + 5 * i);
  return along(0).flatMap((x) => along(1).map((y): Point => [x, y]));
};

export const speakersOf = (dialog: string) => [...new Set([PLAYER_SPEAKER, ...Object.values(content.dialogs.get(dialog)!.nodes).flatMap((n) => n.lines.map((l) => l.speaker))])];
export type Game = ReturnType<typeof play>;
/** Woran jede benannte Kamera des aktiven Raums zu nah steht */
export function crowded({ stage: { active: { frame, view, world } } }: Game, id: string): string[] {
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
export function badShot(game: Game, id: string, { dialog, partner, stand, at: own }: Talk, speaker: string): string[] {
  const { frame, world } = game.stage.active, { position, target, fov } = world.cameras[shotName(dialog, speaker)]!, place = roomOf(id).characters!.find((c) => c.character === speaker), at: Point = speaker === partner ? own : place ? [place.x, place.y] : stand;
  const from = frame.toWorld([position[0] / U, position[2] / U], position[1]), face = frame.toWorld(at, TALL * 0.88 - (place?.rest === undefined ? 0 : SEATED)), free = game.blockedAt(from, face.clone().lerp(from, 0.35 / from.distanceTo(face)));
  game.look({ position: from, target: frame.toWorld([target[0] / U, target[2] / U], target[1]), fov });
  const seen = face.project(game.camera), wrong = {
    "falsche Seite": position[2] / U < at[1] + 60, [`nach ${free?.toFixed(1)} m verdeckt`]: free !== undefined,
    [`Gesicht bei ${seen.x.toFixed(2)}/${seen.y.toFixed(2)} im Bild`]: Math.abs(seen.x) > 0.6 || Math.abs(seen.y - 0.225) > 0.275,
  };
  return Object.entries(wrong).filter(([, bad]) => bad).map(([what]) => `${dialog}, ${speaker}: ${what}`);
}

/** Wo Vita im aktiven Raum aus dem Bild ragt: an jedem Ziel und Einstieg, bei der Einfahrt über `spawn` mit dem Kopf */
export function leavesPicture(game: Game, id: string, spawn: string): string[] {
  const { frame, view, world } = game.stage.active, { spawns, hotspots = {}, characters = [] } = roomOf(id), entry = spawns[spawn]!, out: string[] = [];
  const check = (goal: CameraGoal, { x, y }: { x: number; y: number }, name: string, heights = [0.02, 1.6]) => {
    game.look(goal);
    for (const h of heights) { const p = frame.toWorld([x, y], h).project(game.camera); if (Math.abs(p.x) > 0.98 || Math.abs(p.y) > 1) out.push(`${id} ${name} [${x}, ${y}] Höhe ${h}: ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`); }
  };
  for (const p of [...Object.values(spawns), ...Object.values(hotspots).map((h) => h.walkTo), ...characters.map((c) => c.walkTo)]) check(goalAt(frame, world, [p.x, p.y]), p, "Folgekamera");
  check(arrivalGoal(frame, view, world, [entry.x, entry.y]), entry, "Einfahrt", [1.2, 1.6]);
  return out;
}
/** Kästen auf dem Weg, Figuren in Kästen und Laufziele, die weniger als 5 cm im Weg liegen. Wer sitzt, sitzt mitten auf einem Kasten, dessen Oberkante so hoch liegt wie sein Ruheplatz */
export function blockedFloor(id: string): string[] {
  const { walkable: { outer, holes = [] }, hotspots = {}, characters = [] } = roomOf(id), walk = (p: Point) => inside(p, outer) && !holes.some((h) => inside(p, h));
  const low = boxesOf(id).filter((b) => b.from < 1.7);
  const goals = [...Object.entries(hotspots).map(([name, h]) => [name, h.walkTo] as const), ...characters.map((c) => [c.character, c.walkTo] as const)];
  const { rests, frame } = worlds.get(id)!, seatOf = ({ x, y, rest }: { x: number; y: number; rest?: string }) => {
    if (rest === undefined) return undefined;
    const top = createRoomFrame(frame).toWorld([x, y]).y + rests[rest]!.height;
    return low.find((f) => Math.abs(x - f.mid[0]) < f.half[0] && Math.abs(y - f.mid[1]) < 2 && Math.abs(f.to - top) < 0.01);
  };
  return [
    ...characters.filter((c) => c.rest !== undefined && !seatOf(c)).map((c) => `${id}: ${c.character} sitzt neben dem Sitz`),
    ...new Set(low.filter((f) => gridOf(f).some(walk)).map((f) => `${id}: ${f.asset} auf dem Weg`)),
    ...low.flatMap((f) => characters.filter((c) => seatOf(c) !== f && Math.abs(c.x - f.mid[0]) < f.half[0] + 20 && Math.abs(c.y - f.mid[1]) < f.half[1] + 20).map((c) => `${id}: ${c.character} an ${f.asset}`)),
    ...goals.filter(([, { x, y }]) => [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]].some(([dx, dy]) => !walk([x + dx!, y + dy!]))).map(([name]) => `${id}: Laufziel von ${name}`),
  ];
}

/** Was mit Kreide geschrieben ist, ohne die Striche zu bauen */
export function writtenOn(part: string): string[] {
  const out: string[] = [], c = new Proxy({}, { get: (_, key) => (text: unknown) => { if (key === "write") out.push(String(text)); return 0; } }) as Chalk;
  PICTURES[part.replace("tafel-", "") as keyof typeof PICTURES](c);
  return out;
}
