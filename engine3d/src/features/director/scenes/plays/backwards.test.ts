// Wer rückwärts wischt: Der Clip nennt es (`extras.stride` negativ), der Körper blickt gegen seinen Weg, bei jeder Bildrate.
import assert from "node:assert/strict";
import test from "node:test";
import { Object3D, Vector3 } from "three";
import type { GameState } from "@engine/core/runtime/state.ts";
import type { ActorPose, ActorView } from "../../../../world/actorTypes.ts";
import { createFollow } from "../../../../world/follow.ts";
import { createRoomFrame } from "../../../../world/roomFrame.ts";
import { createFigurePlay } from "./figure.ts";

const frame = createRoomFrame({ position: [0, 0, 0], rotationY: 0, height: 3 }), WIPE = { do: "figure" as const, who: "putzer", points: [[2, 5], [2, 3]] as [number, number][], speed: 0.2, go: [[0, 9]] as [number, number][] };
/** Blickrichtung nach einer Sekunde, 0 ist nach vorn */
function yawAfter(backwards: boolean, t: number | undefined, waits = false): number {
  let pose: ActorPose | undefined;
  const body = { key: "figur-putzer", root: new Object3D(), backwards, place(p: ActorPose) { pose = p; }, setActivity() {}, lookAt() {}, home: () => ({ position: new Vector3(), yaw: 0 }) } as ActorView;
  const play = createFigurePlay("putzer", [{ do: "figure", who: "putzer", points: [[2, 5]] }, WIPE], { actor: () => body, frame, state: { player: {}, cutscenes: [], figures: new Map(), speaking: new Set(), animating: new Map() } as unknown as GameState });
  play.update({ since: () => t, dt: 0.02, t: t ?? 0, waits, exposure: () => 1 });
  return Math.abs(pose!.yaw);
}
test("FA-E-41: Geht der Clip rückwärts, blickt die Figur gegen ihren Weg, sonst in Laufrichtung", () => {
  assert.ok(yawAfter(true, 1) < 1e-6);
  assert.ok(Math.abs(yawAfter(false, 1) - Math.PI) < 1e-6);
  assert.ok(yawAfter(false, 0, true) < 1e-6, "Solange der Raum noch kommt, gilt der erste Eintrag");
});

for (const fps of [8, 20, 60]) test(`FA-E-41: Mit 0,2 m/s rückwärts dreht sich niemand um, auch bei ${fps} Bildern je Sekunde`, () => {
  const follow = createFollow(), at = new Vector3();
  follow.goTo(at, 0, { snap: true });
  for (let i = 0; i < 4 * fps; i++) { at.z -= 0.2 / fps; follow.goTo(at, 0); follow.update(1 / fps); assert.ok(Math.abs(follow.yaw) < 0.01, `${follow.yaw.toFixed(2)} nach ${(i / fps).toFixed(1)} s`); }
  assert.ok(Math.abs(follow.position.z + 0.8) < 0.06);
});
