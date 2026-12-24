// Tür oder Durchgang? Verbindet eine Tür zwei Räume, geht es immer durch sie, auch wenn `passages` den Raum nennt.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Scene } from "three/webgpu";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { createActors } from "./actors.ts";
import type { SceneEvents, ViewState } from "./context.ts";
import type { NightLook } from "./nightLook.ts";
import { noCanvas } from "./noCanvas.ts";
import { createStage } from "./stage.ts";
import { content, newRuntime, worlds } from "./testWorld.ts";
import { createTravel } from "./travel.ts";
import { createViewCamera } from "./viewCamera.ts";

test("FA-E-31: die Tür hat Vorrang, und ein Durchgang gleich danach beendet die Fahrt", (t) => {
  noCanvas(t);
  const own = new Map([...worlds].map(([id, w]) => [id, id === "werkstatt" ? { ...w, passages: { foyer: { how: "schnitt" as const }, galerie: { how: "schnitt" as const } } } : w]));
  const host = createRuntimeHost(newRuntime("werkstatt")), events = createEventBus<SceneEvents>(), camera = new PerspectiveCamera(34, 16 / 9), log: string[] = [];
  const stage = createStage({ scene: new Scene(), content, worlds: own, assets: new Map(), onHit: () => undefined }), LOOK = { rim: 1, crease: 1 };
  const actors = createActors({ host, stage, events, assets: new Map(), players: ["lio"], figures: new Map(), nightLook: { stages: { fremd: LOOK, angesprochen: LOOK, bekannt: LOOK }, wave: { seconds: 1, edge: 0.1, glow: 1 } } as unknown as NightLook, camera });
  const travel = createTravel({ host, stage, actors, camera, view: createViewCamera(camera), events, ready: () => true, look: { exposure: 1 } as ViewState });
  events.on("transit", ({ phase, to, passage }) => log.push(`${phase} ${to} ${passage?.how ?? "tuer"}`));
  host.runtime.events.on("roomEntered", ({ room }) => travel.start("werkstatt", room));
  stage.setActive("werkstatt"); stage.show(["werkstatt"]); actors.reset("werkstatt", { player: true }); actors.refresh();
  host.runtime.runEffects([{ type: "changeRoom", room: "foyer", spawn: Object.keys(content.rooms.get("foyer")!.def.spawns)[0]! }]);
  travel.update(0.1);
  assert.deepEqual([log, travel.active, host.held], [["start foyer tuer"], true, true], "die Tür, nicht der Schnitt");
  log.length = 0;
  // Der Kern ließe das hier nicht zu, denn seine Uhr steht. Beim Laden eines Spielstands käme es vor.
  travel.start("werkstatt", "galerie");
  assert.deepEqual(log, ["end foyer tuer", "start galerie schnitt"]);
  travel.update(0.1);
  assert.deepEqual([stage.active.id, travel.active, host.held], ["galerie", false, false]);
});
