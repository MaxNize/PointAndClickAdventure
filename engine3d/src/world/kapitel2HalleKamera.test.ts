// Halle in Woche 1: Die Sonne steht nie hinter der Kamera, die Regina zeigt, sonst wird ihr helles Haar weiß.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { placementOf } from "@engine/core/scene/placement.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";

const { worlds, content } = loadGame(GAMES.kapitel2!), world = worlds.get("halle")!;
const state = { flags: new Set(["kapitel2.begonnen", "zeit.s4w1"]), inventory: new Map<string, number>() };
const place = placementOf(content.rooms.get("halle")!.def, "regina-aurum-zimmerpartnerin", state)!, FACE = new Vector3(place.x * U, 1.38, place.y * U);
const sun = world.lights.sonne as unknown as { position: [number, number, number]; target: [number, number, number] };
const RAYS = new Vector3(...sun.target).sub(new Vector3(...sun.position)).setY(0).normalize();
type View = { position: readonly number[]; target: readonly number[]; fov?: number };

/** Was an einem Bild von Regina nicht stimmt */
function faults({ position, target, fov = 35 }: View): string[] {
  const from = new Vector3(...position), camera = new PerspectiveCamera(fov, 16 / 9, 0.1, 60);
  camera.position.copy(from);
  camera.lookAt(new Vector3(...target));
  camera.updateMatrixWorld(true);
  const at = FACE.clone().project(camera), along = FACE.clone().sub(from).setY(0).normalize().dot(RAYS);
  return [...(Math.abs(at.x) > 0.85 || Math.abs(at.y) > 0.6 ? ["Regina steht nicht im Bild"] : []), ...(along > 0.2 ? ["die Sonne scheint in Blickrichtung"] : [])];
}

test("FA-E-83: In Woche 1 steht Regina vor der Statue im Bild, ohne dass die Sonne voll auf ihrem Haar liegt", () => {
  const shots = ["s4w1-gutta", "s4w1-schluss-flugblatt"].flatMap((id) => world.scenes[id]?.shots ?? []);
  assert.equal(shots.length, 4);
  for (const { path } of shots) for (const p of path as View[]) assert.deepEqual(faults(p), []);
});

test("FA-E-83: Eine Kamera mit der Sonne im Rücken fällt auf", () => {
  assert.deepEqual(faults({ position: [5.2, 1.35, 5.6], target: [7.5, 1.42, 0.8] }), ["die Sonne scheint in Blickrichtung"]);
});
