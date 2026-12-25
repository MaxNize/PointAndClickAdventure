// Türfahrt in eine Szene hinein. Läge deren erstes Bild so weit zur Seite, dass der Blick hinter der Tür herumreißen müsste, rollt die
// Kamera geradeaus aus und schneidet. Liegt es fast in Fahrtrichtung, bleibt es bei der Fahrt ohne Schnitt.
import { Line3, MathUtils, Vector3 } from "three";
import { CLEARANCE, OWN_CLEARANCE } from "./rideGaps.ts";
import type { Room3D } from "./schema.ts";
import type { TransitPlan } from "./transitPath.ts";
import type { CameraGoal } from "./viewCamera.ts";

/** Schneller (Grad je s) dreht keine Kamera auf dem Weg in eine Szene. In der Szene selbst gelten die strengeren `LIMITS` (calm.ts). */
export const MAX_SWING = 20;
/** So lange (s) rollt sie hinter der Tür aus, und so lange steht das Bild danach bis zum Schnitt. Rollte sie weiter, stünde Vita im Korridor angeschnitten am Rand. */
const ROLL_OUT = 0.9, HOLD = 0.5;
/** Steht jemand im Weg, bremst sie schon in der Tür, aber nie schneller als in dieser Zeit (s), sonst ruckt es. */
const SHORTEST = 0.5;
/** So weit (m) steht sie am Ende von jedem weg, der vor ihr steht. Näher füllte ein Kopf das stehende Bild. */
const FACING = 1.6;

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

/** Wann sie zu bremsen beginnt und wie lange sie ausrollt (s): so spät und so weich, wie es geht, ohne jemandem zu nahe zu kommen */
function brake({ camera, thresholdAt, outDoor }: TransitPlan, speed: Vector3, figures: readonly Vector3[]): { from: number; roll: number } {
  const foot = new Vector3(), ahead = speed.clone().normalize();
  const clear = (from: number, roll: number) => {
    const start = camera(from).position, stop = start.clone().addScaledVector(speed, roll / 2), way = new Line3(start, stop);
    return figures.map((f) => f.clone().setY(start.y)).every((f) => way.closestPointToPoint(f, true, foot).distanceTo(f) >= CLEARANCE && (f.clone().sub(stop).dot(ahead) < 0 || f.distanceTo(stop) >= FACING));
  };
  for (let roll = ROLL_OUT; roll > SHORTEST; roll -= 0.05) for (let from = outDoor; from >= thresholdAt; from -= 0.02) if (clear(from, roll)) return { from, roll };
  return { from: thresholdAt, roll: SHORTEST };
}

/** Kommt die Figur der Kamera zwischen `leaves` und dem Schnitt zu nahe? */
function passes({ leaves, walker }: TransitPlan, camera: TransitPlan["camera"], cut: number): boolean {
  for (let t = leaves; t < cut; t += 0.02) {
    const { x, z } = walker(t).position, eye = camera(t).position;
    if (Math.hypot(x - eye.x, z - eye.z) < OWN_CLEARANCE) return true;
  }
  return false;
}

/** Derselbe Weg, aber mit Schnitt auf das letzte Bild, falls der Blick sonst zu schnell drehte. `figures`: wer in beiden Räumen steht */
export function calmArrival(plan: TransitPlan, figures: readonly Vector3[]): TransitPlan {
  if (swing(plan) <= MAX_SWING) return plan;
  // Auf der geraden Strecke fährt sie gleichmäßig, dort darf sie überall anfangen zu bremsen.
  const dt = 0.01, speed = plan.camera(plan.outDoor).position.sub(plan.camera(plan.outDoor - dt).position).divideScalar(dt), { from, roll } = brake(plan, speed, figures);
  const at = plan.camera(from), end = plan.camera(plan.duration), look = at.target.clone().sub(at.position), zoom = (at.fov - plan.camera(from - dt).fov) / dt;
  /** Bremsweg in Sekunden voller Fahrt: Das Tempo sinkt weich auf null, ohne Sprung am Anfang. */
  const rolled = (x: number) => roll * (x - x ** 3 + x ** 4 / 2);
  const cut = from + roll + HOLD, camera = (t: number): CameraGoal => {
    if (t <= from) return plan.camera(t);
    if (t >= cut) return end;
    const way = rolled(Math.min(1, (t - from) / roll)), position = at.position.clone().addScaledVector(speed, way);
    return { position, target: position.clone().add(look), fov: at.fov + zoom * way };
  };
  // Liefe die Figur auf dem Weg an ihren Platz dicht an der stehenden Kamera vorbei, geht sie erst nach dem Schnitt los.
  const late = plan.leaves < cut && passes(plan, camera, cut) ? cut - plan.leaves : 0;
  const planned = (t: number) => (t < plan.leaves ? t : Math.max(plan.leaves, t - late));
  return { ...plan, camera, leaves: plan.leaves + late, duration: plan.duration + late, extra: (plan.extra ?? 0) + late, walker: (t) => plan.walker(planned(t)) };
}
