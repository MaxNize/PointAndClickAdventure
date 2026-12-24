import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, PerspectiveCamera, Vector3 } from "three/webgpu";
import type { Room } from "@engine/core/schema/index.ts";
import { content, newRuntime } from "../world/testWorld.ts";
import { targetBody } from "../world/greyAsset.ts";
import { createRoomFrame } from "../world/roomFrame.ts";
import { createPick, createToScreen, shownHotspots } from "./pick.ts";

/** Zwei Ziele hintereinander in der Bildmitte: vorn die Klappe, die es erst mit dem Flag gibt, dahinter die Truhe */
function scene() {
  const camera = new PerspectiveCamera(40, 1, 0.1, 60), body = (id: string, z: number) => { const o = targetBody(new BoxGeometry(1, 1, 0.2), id); o.position.set(4, 1, z); return o; };
  camera.position.set(4, 1, 8);
  camera.updateMatrixWorld(true);
  const hotspot = Object.values(content.rooms.get("foyer")!.def.hotspots!)[0]!, def = { hotspots: { klappe: { ...hotspot, visibleIf: { flag: "probe.klappe" } }, truhe: hotspot } } as unknown as Room;
  const { state } = newRuntime(), targets = [body("klappe", 3), body("truhe", 2)];
  const pick = createPick({ camera, rect: () => ({ left: 0, top: 0, width: 100, height: 100 }), room: () => ({ frame: createRoomFrame({ position: [0, 0, 0], rotationY: 0, height: 3 }), height: 3 }), actors: () => [], hotspots: () => shownHotspots({ def, targets }, state) });
  return { state, hit: () => pick(50, 50)?.target };
}

test("FA-E-36: ein verborgener Hotspot schluckt keinen Klick, dahinter trifft man das nächste Ziel", () => {
  const { state, hit } = scene();
  assert.equal(hit(), "truhe");
  state.flags.add("probe.klappe");
  assert.equal(hit(), "klappe");
});

test("FA-E-36: `toScreen` legt Punkte der Welt auf ihre Stelle im Fenster, hinter der Kamera gibt es keine", () => {
  const camera = new PerspectiveCamera(90, 2, 0.1, 60), toScreen = createToScreen(camera, () => ({ left: 10, top: 20, width: 200, height: 100 }));
  camera.updateMatrixWorld(true);
  const at = toScreen(new Vector3(1, 1, -2))!;
  assert.deepEqual([Math.round(at.x), Math.round(at.y)], [135, 45]);
  assert.equal(toScreen(new Vector3(0, 0, 2)), undefined);
});
