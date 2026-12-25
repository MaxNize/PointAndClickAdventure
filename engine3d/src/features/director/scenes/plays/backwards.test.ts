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

/** Der Kern bekommt die volle Zeit eines Bildes, der Körper höchstens 0,1 s (startGame.ts, `MAX_STEP`). */
const MAX_STEP = 0.1;
/** Größte Abweichung vom Blick, wenn sie mit 0,2 m/s nach −z rückwärts geht, die Bilder dauern so lange (s) */
function strays(frames: readonly number[]): number {
  const follow = createFollow(), at = new Vector3();
  let most = 0;
  follow.goTo(at, 0, { snap: true });
  for (const sec of frames) { at.z -= 0.2 * sec; follow.goTo(at, 0, { backwards: true }); follow.update(Math.min(MAX_STEP, sec)); most = Math.max(most, Math.abs(follow.yaw)); }
  assert.ok(Math.abs(follow.position.z - at.z) < 0.06);
  return most;
}
for (const fps of [8, 20, 60]) test(`FA-E-41: Mit 0,2 m/s rückwärts dreht sich niemand um, auch bei ${fps} Bildern je Sekunde`, () => {
  assert.ok(strays(Array<number>(4 * fps).fill(1 / fps)) < 0.01);
});
for (const sec of [0.2, 0.4, 1]) test(`FA-E-41: Wer rückwärts geht, zuckt auch bei einem Ruck von ${sec} s nicht herum`, () => {
  const calm = Array<number>(40).fill(1 / 60);
  assert.ok(strays([...calm, sec, ...calm, sec, sec, sec, ...calm]) < 0.01);
});
test("FA-E-41: Vorwärts dreht sich der Körper weiter in die Laufrichtung", () => {
  const follow = createFollow(), at = new Vector3();
  follow.goTo(at, 0, { snap: true });
  for (let i = 0; i < 90; i++) { at.z -= 1.6 / 60; follow.goTo(at, 0); follow.update(1 / 60); }
  assert.ok(Math.abs(Math.abs(follow.yaw) - Math.PI) < 0.05);
});
