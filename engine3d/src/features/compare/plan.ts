// Reine Rechnung zum Vergleich: welche Raumdefinition die Zeichnung bekommt und wo ihre Figuren stehen.
import { PerspectiveCamera, type Vector3 } from "three";
import type { Point, Room } from "@engine/core/schema/index.ts";
import { ASPECT } from "../../world/standardView.ts";
import type { CameraGoal } from "../../world/viewCamera.ts";

/** Geometrie der Zeichnung (`depth`, `layers`, Gegenstände, Raumanimationen) aus dem Original, Bedingungen aus dem laufenden Spiel. */
export function drawnRoom(current: Room, original: Room): Room {
  const at = new Map((original.items ?? []).map((i) => [i.item, i]));
  return {
    ...current, depth: original.depth, ...(original.layers ? { layers: original.layers } : {}), ...(original.animations ? { animations: original.animations } : {}),
    ...(current.items ? { items: current.items.map((i) => { const o = at.get(i.item); return o ? { ...i, x: o.x, y: o.y } : i; }) } : {}),
  };
}

const camera = new PerspectiveCamera();
/** Punkt der Zeichnung (1920 × 1080), auf dem die Standardkamera einen Punkt der Welt zeigt. Bei anderem Fensterformat bleibt er gleich, beide Bilder werden gleich eingepasst. */
export function drawnPoint(goal: CameraGoal, world: Vector3): Point {
  camera.fov = goal.fov;
  camera.aspect = ASPECT;
  camera.updateProjectionMatrix();
  camera.position.copy(goal.position);
  camera.lookAt(goal.target);
  camera.updateMatrixWorld();
  const p = world.clone().project(camera);
  return [960 + p.x * 960, 540 - p.y * 540];
}

/** Ein Rest beider Bilder bleibt immer stehen, 0 hieße geschlossen. */
export const clampShare = (share: number) => Math.min(0.98, Math.max(0.02, share));

/** Horizont, Mitte und Unterkante des Gemäldes in der Zeichnung der Galerie (demo/rooms/galerie/room.svg) */
const PAINTED = { x: 960, horizon: 392, bottom: 505 };
/**
 * Lio auf dem gezeichneten Weg im Gemälde: Fußpunkt und Bildpunkte je Meter. Die Zeichnung ist dort viel kleiner als der
 * gebaute Rahmen, mit der Standardkamera stünde er darunter. Tiefe und Größe folgen den ersten zwei gezeichneten Wanderern.
 * Er geht rechts vom Mittelstrich, links steht dort schon der erste Wanderer. `x`, `z`: raumlokale Meter
 */
export function paintedSpot(x: number, z: number): { at: Point; perMeter: number } {
  const below = Math.min(PAINTED.bottom - PAINTED.horizon, 565 / (0.57 - z)), perMeter = (below * 48) / 93 / 1.7;
  return { at: [PAINTED.x + below * (0.3 + (0.15 * (x - 3.9)) / 1.8), PAINTED.horizon + below], perMeter };
}
