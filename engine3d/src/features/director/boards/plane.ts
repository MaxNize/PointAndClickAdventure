// Punkt auf der Unterlage unter der Maus (FA-E-62), auch wenn sie schräg liegt. Ohne Browser.
import { Plane, Vector3, type Object3D, type Ray } from "three/webgpu";
import type { Spot } from "./layout.ts";

/** Sinus von 3°: Flacher trifft der Blick die Unterlage nicht, ein Bildpunkt wäre dort eine Handbreit. Von unten auch nicht. */
const FLAT = 0.05;

/** `height`: So hoch über der Unterkante liegt, was man greift, entlang der Normalen. Rückgabe in Metern um die Mitte der Unterlage. */
export function spotUnder(ray: Ray, board: Object3D, height: number): Spot | undefined {
  board.updateWorldMatrix(true, false);
  const normal = new Vector3(0, 1, 0).transformDirection(board.matrixWorld), hit = new Vector3();
  if (ray.direction.dot(normal) > -FLAT) return undefined;
  if (!ray.intersectPlane(new Plane().setFromNormalAndCoplanarPoint(normal, board.localToWorld(new Vector3(0, height, 0))), hit)) return undefined;
  const { x, z } = board.worldToLocal(hit);
  return [x, z];
}
