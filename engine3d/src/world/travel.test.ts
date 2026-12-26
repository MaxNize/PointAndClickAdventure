// Tür oder Durchgang? Verbindet eine Tür zwei Räume, geht es immer durch sie, auch wenn `passages` den Raum nennt.
// Zwei Wechsel im selben Tick (übersprungene Szene) zeigen den Raum dazwischen nie.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Scene, Vector3 } from "three/webgpu";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { createActors } from "./actors.ts";
import type { SceneEvents, ViewState } from "./context.ts";
import type { NightLook } from "./nightLook.ts";
import type { Passage } from "./passageSchema.ts";
import { noCanvas } from "./noCanvas.ts";
import type { Room3D } from "./schema.ts";
import { createStage } from "./stage.ts";
import { content, newRuntime, worlds } from "./testWorld.ts";
import { createTravel } from "./travel.ts";
import { createViewCamera, standardGoal } from "./viewCamera.ts";

const LOOK = { rim: 1, crease: 1 }, NIGHT = { stages: { fremd: LOOK, angesprochen: LOOK, bekannt: LOOK }, wave: { seconds: 1, edge: 0.1, glow: 1 } } as unknown as NightLook;
/** Die Demo, ohne was beim Betreten geschieht: Dort begänne ein Gespräch, und der Kern nähme den zweiten Wechsel nicht an. */
const quiet = { ...content, rooms: new Map([...content.rooms].map(([id, r]) => [id, { ...r, def: { ...r.def, onEnter: [] } }])) };
/** Das Spiel ohne Bild ab dem Raum `home`. `passages` je Raum kommen dazu. */
function play(t: Parameters<typeof noCanvas>[0], home: string, passages: Record<string, Record<string, Passage>>, /** Nur diese Räume stehen am Anfang, weitere holt `come`. */ rooms: readonly string[] = [...worlds.keys()], /** Türen, die schneiden: aus welchem Raum in welchen */ cuts: Record<string, string> = {}) {
  noCanvas(t);
  const doorsOf = (id: string, { doors }: Room3D) => Object.fromEntries(Object.entries(doors).map(([h, door]) => [h, content.rooms.get(id)!.def.hotspots![h]!.exit!.room === cuts[id] ? { ...door, how: "schnitt" as const } : door]));
  const own = new Map([...worlds].map(([id, w]) => [id, { ...w, passages: passages[id] ?? w.passages, doors: doorsOf(id, w) }]));
  const host = createRuntimeHost(newRuntime(home, quiet)), events = createEventBus<SceneEvents>(), camera = new PerspectiveCamera(34, 16 / 9), log: string[] = [], look = { exposure: 1 } as ViewState;
  const stage = createStage({ scene: new Scene(), content, worlds: own, assets: new Map(), rooms, onHit: () => undefined });
  const actors = createActors({ host, stage, events, assets: new Map(), players: ["lio"], figures: new Map(), nightLook: NIGHT, camera });
  const travel = createTravel({ host, stage, actors, camera, view: createViewCamera(camera), events, ready: (room) => stage.rooms.has(room), look });
  events.on("transit", ({ phase, from, to, passage }) => log.push(`${phase} ${from} ${to} ${passage?.how ?? "tuer"}`));
  let shown = home;
  host.runtime.events.on("roomEntered", ({ room }) => { const from = shown; shown = room; travel.start(from, room); });
  stage.setActive(home); stage.show([home]); actors.reset(home, { player: true }); actors.refresh();
  camera.position.set(1, 2, 3);
  return {
    host, stage, actors, camera, travel, log, look, at: () => actors.view("player")!.root.position, come(room: string) { stage.add(room, new Map()); actors.enter(room, new Map()); stage.sync(host.runtime.state, { snap: true, room }); },
    visible: () => [...stage.rooms.values()].filter((r) => r.group.visible).map((r) => r.id),
    go(...rooms: string[]) { for (const room of rooms) host.runtime.runEffects([{ type: "changeRoom", room, spawn: Object.keys(content.rooms.get(room)!.def.spawns)[0]! }]); },
    frame(sec: number) { travel.update(sec); travel.applyCamera(); },
  };
}

test("FA-E-31: die Tür hat Vorrang, und ein Schnitt vor der Schwelle führt aus dem alten Raum weiter", (t) => {
  const game = play(t, "werkstatt", { werkstatt: { foyer: { how: "schnitt" }, galerie: { how: "schnitt" } } }), { log, travel, host, stage } = game;
  game.go("foyer");
  game.frame(0.1);
  assert.deepEqual([log, travel.active, host.held], [["start werkstatt foyer tuer"], true, true], "die Tür, nicht der Schnitt");
  log.length = 0;
  // Der Kern ließe das hier nicht zu, denn seine Uhr steht. Beim Laden eines Spielstands käme es vor.
  travel.start("werkstatt", "galerie");
  game.frame(0.1);
  assert.deepEqual([stage.active.id, travel.active, host.held], ["galerie", false, false]);
  assert.deepEqual(log, ["start", "threshold", "end"].map((p) => `${p} werkstatt galerie schnitt`));
});

const BLENDE: Passage = { how: "blende", ms: 800 };
/** Spielt bis zum Ende und prüft jedes Bild: Der Raum dazwischen ist nie zu sehen, und nichts springt. */
function watch(game: ReturnType<typeof play>, first: string, last: string) {
  const eye = game.camera.position.clone(), seen = new Set<string>();
  let light = game.look.exposure, dark = 1, frames = 0;
  assert.deepEqual(game.visible(), [first]);
  while (game.travel.active && frames++ < 100) {
    game.frame(0.02);
    const room = game.visible().join("+");
    seen.add(room);
    if (room === first) assert.ok(game.camera.position.distanceTo(eye) < 1e-9, "die Kamera bleibt im alten Raum stehen");
    assert.ok(Math.abs(game.look.exposure - light) < 0.2, `Helligkeit springt von ${light} auf ${game.look.exposure}`);
    light = game.look.exposure;
    dark = Math.min(dark, light);
  }
  assert.deepEqual([[...seen], dark, light, game.stage.active.id, game.host.held], [[first, last], 0, 1, last, false]);
  assert.deepEqual(game.log.slice(-2), [`threshold ${first} ${last} blende`, `end ${first} ${last} blende`]);
}

test("FA-E-31: zwei Wechsel im selben Tick, erst Tür, dann Blende: aus dem alten Raum direkt in den letzten", (t) => {
  const game = play(t, "foyer", { werkstatt: { galerie: BLENDE } });
  game.go("werkstatt", "galerie");
  watch(game, "foyer", "galerie");
});

test("FA-E-31: zwei Wechsel im selben Tick, erst Blende, dann Tür: die Blende führt in den letzten Raum", (t) => {
  const game = play(t, "werkstatt", { werkstatt: { galerie: BLENDE } });
  game.go("galerie", "foyer");
  watch(game, "werkstatt", "foyer");
});

for (const foyer of ["steht", "lädt noch"]) for (const [from, to] of [["werkstatt", "foyer"], ["foyer", "galerie"]] as const) test(`FA-E-31: Zwei Türen im selben Tick, ${from} → ${to} schneidet, das Foyer dazwischen ${foyer}: ein Schnitt aus dem alten Raum in den letzten`, (t) => {
  const game = play(t, "werkstatt", {}, foyer === "steht" ? undefined : ["werkstatt", "galerie"], { [from]: to });
  game.go("foyer", "galerie");
  assert.deepEqual(game.visible(), ["werkstatt"]);
  game.frame(0.02);
  assert.deepEqual([game.visible(), game.look.exposure, game.travel.active, game.host.held], [["galerie"], 1, false, false]);
  assert.deepEqual(game.log.slice(-2), ["threshold", "end"].map((p) => `${p} werkstatt galerie schnitt`));
});

test("FA-E-31: Steht der Raum hinter der Tür noch nicht, geht die Figur hin und wartet, der alte Raum bleibt, wie er ist, dann beginnt die Fahrt ohne Sprung", (t) => {
  const game = play(t, "werkstatt", {}, ["werkstatt"]), { travel, host, log, camera } = game;
  game.go("foyer");
  let last = game.at().clone();
  for (let i = 0; i < 400; i++) { game.frame(0.05); assert.ok(game.at().distanceTo(last) < 0.09, "die Figur springt"); last = game.at().clone(); }
  assert.deepEqual([travel.active, travel.waiting, host.held, game.visible(), log], [true, true, true, ["werkstatt"], []]);
  assert.deepEqual(camera.position.toArray(), [1, 2, 3], "die Kamera führt weiter, wer sie vorher führte");
  game.come("foyer");
  game.frame(1 / 60);
  assert.deepEqual([travel.waiting, log], [false, ["start werkstatt foyer tuer"]]);
  assert.ok(camera.position.distanceTo(new Vector3(1, 2, 3)) < 0.05 && game.at().distanceTo(last) < 0.05);
  for (let i = 0; i < 400 && travel.active; i++) game.frame(0.05);
  assert.deepEqual([game.visible(), host.held], [["foyer"], false]);
});

test("FA-E-31: Zwei Wechsel, bevor der erste Raum steht: Es geht vom sichtbaren direkt in den letzten, auch zurück", (t) => {
  const on = play(t, "werkstatt", {}, ["werkstatt", "galerie"]);
  on.go("foyer", "galerie");
  for (let i = 0; i < 400 && on.travel.active; i++) on.frame(0.05);
  assert.deepEqual([on.visible(), on.host.held, on.stage.rooms.has("foyer")], [["galerie"], false, false]);
  const back = play(t, "werkstatt", {}, ["werkstatt"]);
  back.go("foyer", "werkstatt");
  back.frame(0.05);
  assert.deepEqual([back.visible(), back.travel.active, back.host.held, back.log], [["werkstatt"], false, false, []]);
});

for (const [when, sec] of [["vor", 0.5], ["nach", 4.5]] as const) test(`FA-E-31: Beginnt ${when} der Schwelle der nächste Wechsel in einen Raum, der noch lädt, endet die Fahrt zuerst, und nur einer führt die Figur`, (t) => {
  const game = play(t, "galerie", {}, ["galerie", "foyer"]), { host, travel, log } = game, { state } = host.runtime;
  game.go("foyer");
  const { x, y } = state.player, landed = game.stage.room("foyer").frame.toWorld([x, y]);
  for (let s = 0; s < sec; s += 0.05) game.frame(0.05);
  assert.deepEqual([log.length, travel.waiting], [when === "vor" ? 1 : 2, false]);
  game.go("werkstatt");
  assert.deepEqual(log, ["start", "threshold", "end"].map((p) => `${p} galerie foyer tuer`));
  assert.deepEqual([travel.waiting, host.held, game.visible(), game.stage.active.id], [true, true, ["foyer"], "foyer"]);
  assert.ok(game.at().distanceTo(landed) < 0.05, "sie steht, wo die Fahrt geendet hätte");
  let last = game.at().clone();
  for (let i = 0; i < 400; i++) { game.frame(0.05); game.actors.update(0.05); assert.ok(game.at().distanceTo(last) < 0.12, "die Figur springt"); last = game.at().clone(); }
  game.come("werkstatt");
  for (let i = 0; i < 400 && travel.active; i++) game.frame(0.05);
  assert.deepEqual([game.visible(), host.held, log.length], [["werkstatt"], false, 6]);
});

test("FA-E-31: Mit „Bewegung verringern“ fährt keine Kamera durch die Tür: Blende, dann steht sie auf der Standardansicht, auch wo es eine `einfahrt` gibt", (t) => {
  let calm = true;
  Object.assign(globalThis, { matchMedia: () => ({ get matches() { return calm; } }), location: { search: "" } });
  t.after(() => { calm = false; });
  const game = play(t, "foyer", {}), galerie = game.stage.room("galerie");
  assert.ok(galerie.world.cameras.einfahrt);
  game.go("galerie");
  watch(game, "foyer", "galerie");
  const { x, y } = game.host.runtime.state.player, home = standardGoal(galerie.frame, galerie.view, [x, y]);
  assert.ok(game.camera.position.distanceTo(home.position) < 1e-6);
  // Zwei Wechsel, bevor der erste Raum steht: auch dann eine Blende, vom sichtbaren in den letzten Raum
  const on = play(t, "werkstatt", {});
  on.go("foyer", "galerie");
  watch(on, "werkstatt", "galerie");
});
