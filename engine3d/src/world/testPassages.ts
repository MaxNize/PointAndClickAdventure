// Nur für Tests: das Testspiel mit zwei Räumen ohne Tür (e2e/fixtures/durchgaenge), ohne ein einziges Modell. Jedes Asset ist
// ein Kasten mit dem Klickkörper seines Hotspots. `edit` ändert vorher die 3D-Dateien.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { BoxGeometry, Group, Mesh, MeshStandardNodeMaterial, PerspectiveCamera, Scene } from "three/webgpu";
import { validateContent } from "@engine/core/content/validate.ts";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { readContent } from "../../../tools/content/readContent.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { createActors } from "./actors.ts";
import type { LoadedAsset } from "./assets.ts";
import type { FigureSpec } from "./characterRig.ts";
import type { SceneEvents, ViewState } from "./context.ts";
import { composeEffects } from "./effects.ts";
import { FIGURES } from "./figures.ts";
import type { NightLook } from "./nightLook.ts";
import { noCanvas } from "./noCanvas.ts";
import { composeRooms } from "./room3d.ts";
import type { Room3D } from "./schema.ts";
import { createStage } from "./stage.ts";
import { createTravel } from "./travel.ts";
import { createViewCamera, goalAt } from "./viewCamera.ts";

export const HOF = "probe-hof", STUBE = "probe-stube";
const GAME = path.join(ROOT, "e2e/fixtures/durchgaenge"), files = () => readContent(path.join(GAME, "content")).files, loaded = validateContent(files());
export const { content } = loaded, contentErrors = loaded.errors;
const LOOK = { rim: 1, crease: 1 }, NIGHT = { stages: { fremd: LOOK, angesprochen: LOOK, bekannt: LOOK }, wave: { seconds: 1, edge: 0.1, glow: 1 } } as unknown as NightLook;

export type BaseFile = { frame: Room3D["frame"]; passages?: Record<string, object>; doors?: Record<string, object>; cameras: Record<string, object>; assets: { id: string; at: number[] }[]; walkers?: Record<string, object>; signals?: Record<string, object> };
const STUFFS = "world3d/effekte/aufloesungen.json", stuffs = composeEffects({ [STUFFS]: JSON.parse(readFileSync(path.join(ROOT, STUFFS), "utf8")) as unknown }).effects.dissolves;
/** `scenes` und `effects`: je Raum der Inhalt seiner szenen.json und effekte.json */
export function compose(edit: (hof: BaseFile, stube: BaseFile) => void = () => {}, scenes: Readonly<Record<string, object>> = {}, effects: Readonly<Record<string, object>> = {}) {
  const { files, issues } = readWorld(GAME), of = (id: string) => files[`world3d/${id}/base.json`] as BaseFile;
  assert.deepEqual(issues, []);
  edit(of(HOF), of(STUBE));
  const composed = composeRooms({ ...files, ...Object.fromEntries(Object.entries({ szenen: scenes, effekte: effects }).flatMap(([file, rooms]) => Object.entries(rooms).map(([id, own]) => [`world3d/${id}/${file}.json`, { schemaVersion: 1, ...own }]))) });
  return { issues: composed.issues, worlds: new Map([...composed.rooms].map(([id, r]) => [id, r.room])) };
}

function box(id: string): LoadedAsset {
  const root = new Group(), node = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardNodeMaterial()), hotspot = `hotspot:hotspot-${id.slice("probe-".length)}`;
  node.name = node.userData.name = hotspot;
  root.name = root.userData.name = `part:${id}`;
  root.add(node);
  return { root, node: (name) => (name === hotspot ? node : undefined), clips: [] };
}

type Play = { /** Räume, die schon vorgewärmt sind */ ready?: string[]; edit?: Parameters<typeof compose>[0]; scenes?: Parameters<typeof compose>[1]; effects?: Parameters<typeof compose>[2]; /** Weitere Dateien des Inhalts, Pfad ab `content/`, SVG als Text */ more?: Readonly<Record<string, object | string>>; /** Modell und Angaben je Figur, sonst steht dort ein Graukasten */ bodies?: Readonly<Record<string, { asset: LoadedAsset; spec: FigureSpec }>> };
/** Inhalt des Testspiels mit weiteren Dateien */
function contentWith(more: NonNullable<Play["more"]>) {
  const { content: wider, errors } = validateContent({ ...files(), ...Object.fromEntries(Object.entries(more).map(([at, file]) => [`content/${at}`, typeof file === "string" ? file : { schemaVersion: 1, ...file }])) });
  assert.deepEqual(errors, []);
  return wider;
}

type World = { content: typeof content; worlds: Map<string, Room3D>; /** Ohne Eintrag steht dort ein Graukasten. */ assets: Map<string, LoadedAsset>; players: string[]; /** Angaben je Figur, ihre Modelle stehen unter `assets` */ figures?: ReadonlyMap<string, FigureSpec>; ready?: string[]; scene?: Scene; };
/** Welt, Figur und Raumwechsel wie in startGame.ts, ohne Bild */
export function playWorld(t: { after(fn: () => void): void }, { content, worlds, assets, players, figures = new Map(), ready = [...worlds.keys()], scene = new Scene() }: World) {
  noCanvas(t);
  for (const id of content.characters.keys()) FIGURES[id] ??= FIGURES.kolben!; // ohne Modell und ohne eigene Maße
  const { startRoom, startSpawn } = content.game!, host = createRuntimeHost(createRuntime(content, { room: startRoom, spawn: startSpawn })), { runtime } = host;
  const camera = new PerspectiveCamera(34, 16 / 9, 0.1, 60), view = createViewCamera(camera), events = createEventBus<SceneEvents>();
  const stage = createStage({ scene, content, worlds, assets, stuffs, onHit: () => undefined });
  const actors = createActors({ host, stage, events, assets, players, figures, nightLook: NIGHT, camera });
  const look = { focusDistance: 9, blur: 0, exposure: 1, light: 1, letterbox: 0 } as ViewState, log: string[] = [];
  const travel = createTravel({ host, stage, actors, camera, view, events, ready: (room) => ready.includes(room), look });
  let shown = startRoom;
  stage.marks.onChange(() => { stage.sync(runtime.state); actors.refresh(); });
  runtime.events.on("roomEntered", ({ room }) => { if (room !== shown) { const from = shown; shown = room; travel.start(from, room); } });
  events.on("transit", ({ phase, from, to, passage }) => log.push(`${phase} ${from} ${to} ${passage?.how ?? "tuer"}`));
  stage.setActive(startRoom); stage.show([startRoom]); stage.sync(runtime.state, { snap: true }); actors.reset(startRoom, { player: true }); actors.refresh();
  view.snap(goalAt(stage.active.frame, stage.active.world, [runtime.state.player.x, runtime.state.player.y]));
  view.update(0);
  return {
    host, runtime, stage, actors, events, camera, look, log, travel, ready,
    visible: () => [...stage.rooms.values()].filter((r) => r.group.visible).map((r) => r.id),
    /** Ein Bild, dieselbe Reihenfolge wie im Spiel */
    frame(sec: number) { host.frame(sec * 1000); travel.update(sec); actors.update(sec); stage.update(sec, 0); view.update(sec); travel.applyCamera(); },
    go: (room: string, spawn: string) => runtime.runEffects([{ type: "changeRoom", room, spawn }]),
  };
}

/** Das Testspiel mit Hof und Stube */
export function playPassages(t: { after(fn: () => void): void }, { ready = [HOF, STUBE], edit, scenes, effects, more, bodies = {} }: Play = {}) {
  const { issues, worlds } = compose(edit, scenes, effects), content = more ? contentWith(more) : loaded.content;
  assert.deepEqual(issues, []);
  return playWorld(t, { content, worlds, assets: new Map([...[...worlds.values()].flatMap((w) => w.assets.map((a) => [a.id, box(a.id)] as const)), ...Object.entries(bodies).map(([id, b]) => [id, b.asset] as const)]), players: ["lio"], figures: new Map(Object.entries(bodies).map(([id, b]) => [id, b.spec])), ready });
}
