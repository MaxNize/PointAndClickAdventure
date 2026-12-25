// Türfahrt in eine Szene hinein. Läge deren erstes Bild so weit zur Seite, dass der Blick hinter der Tür herumreißen müsste, rollt die
// Kamera geradeaus aus und schneidet. Liegt es fast in Fahrtrichtung, bleibt es bei der Fahrt ohne Schnitt.
import { MathUtils, type Vector3 } from "three";
import type { Room3D } from "./schema.ts";
import type { TransitPlan } from "./transitPath.ts";
import type { CameraGoal } from "./viewCamera.ts";

/** Schneller (Grad je s) dreht keine Kamera auf dem Weg in eine Szene. In der Szene selbst gelten die strengeren `LIMITS` (calm.ts). */
export const MAX_SWING = 20;
/** So lange (s) rollt sie hinter der Tür aus, und so lange steht das Bild danach bis zum Schnitt. Rollte sie weiter, stünde Vita im Korridor angeschnitten am Rand. */
const ROLL_OUT = 0.9, HOLD = 0.5;

type V3 = readonly [number, number, number];
type Point = { position: V3; target: V3; fov: number };
type World = Pick<Room3D, "cameras" | "scenes">;
const same = (a: V3, b: V3) => a.every((v, i) => v === b[i]);
/** Beginnt die Einstellung genau an der Ansicht `einfahrt`? Dort endet die Türfahrt, sie setzt also deren Bild fort. */
export function fromDoor({ path }: { path: string | readonly Point[] }, { cameras: { einfahrt: end } }: Pick<Room3D, "cameras">): boolean {
  if (typeof path === "string") return path === "einfahrt";
  const { position, target, fov } = path[0]!;
  return end !== undefined && same(position, end.position) && same(target, end.target) && fov === end.fov;
}
/** Wartet im neuen Raum eine Szene, die mit einem Schnitt auf `einfahrt` beginnt? */
export const cutsIn = (world: World, sequences: readonly string[]): boolean =>
  sequences.some((id) => { const scene = world.scenes?.[id], first = scene?.shots[0]; return scene?.on === "cutscene" && first?.how === "schnitt" && fromDoor(first, world); });

/** Schnellste Drehung des Blicks hinter der Tür, Grad je s */
export function swing({ camera, outDoor, duration }: TransitPlan): number {
  const dt = 1 / 60, look = (t: number): Vector3 => { const { position, target } = camera(t); return target.clone().sub(position); };
  let most = 0;
  for (let t = outDoor; t < duration; t += dt) most = Math.max(most, (look(t).angleTo(look(t + dt)) * MathUtils.RAD2DEG) / dt);
  return most;
}

/** Derselbe Weg, aber mit Schnitt auf das letzte Bild, falls der Blick sonst zu schnell drehte */
export function calmArrival(plan: TransitPlan): TransitPlan {
  if (swing(plan) <= MAX_SWING) return plan;
  const { outDoor } = plan, dt = 0.01, at = plan.camera(outDoor), before = plan.camera(outDoor - dt), end = plan.camera(plan.duration);
  const speed = at.position.clone().sub(before.position).divideScalar(dt), look = at.target.clone().sub(at.position), zoom = (at.fov - before.fov) / dt;
  /** Bremsweg in Sekunden voller Fahrt: Das Tempo sinkt weich auf null, ohne Sprung am Anfang. */
  const rolled = (x: number) => ROLL_OUT * (x - x ** 3 + x ** 4 / 2);
  return {
    ...plan,
    camera(t): CameraGoal {
      if (t <= outDoor) return plan.camera(t);
      if (t >= outDoor + ROLL_OUT + HOLD) return end;
      const way = rolled(Math.min(1, (t - outDoor) / ROLL_OUT)), position = at.position.clone().addScaledVector(speed, way);
      return { position, target: position.clone().add(look), fov: at.fov + zoom * way };
    },
  };
}
