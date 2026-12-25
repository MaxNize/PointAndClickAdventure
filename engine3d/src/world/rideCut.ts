// Türfahrt in eine Szene hinein. Läge deren erstes Bild so weit zur Seite, dass der Blick hinter der Tür herumreißen müsste, rollt die
// Kamera geradeaus aus und schneidet. Liegt es fast in Fahrtrichtung, bleibt es bei der Fahrt ohne Schnitt.
import { Line3, MathUtils, Vector3 } from "three";
import { CLEARANCE, OWN_CLEARANCE } from "./rideGaps.ts";
import type { Room3D } from "./schema.ts";
import type { TransitPlan } from "./transitPath.ts";
import { glide } from "./rideLegs.ts";
import type { CameraGoal } from "./viewCamera.ts";

/** Schneller (Grad je s) dreht keine Kamera auf dem Weg in eine Szene. In der Szene selbst gelten die strengeren `LIMITS` (calm.ts). */
export const MAX_SWING = 20;
/** So lange (s) rollt sie hinter der Tür aus, und so lange steht das Bild danach bis zum Schnitt. Rollte sie weiter, stünde Vita im Korridor angeschnitten am Rand. */
const ROLL_OUT = 0.9, HOLD = 0.5;
/** Steht jemand im Weg, bremst sie schon in der Tür, aber nie schneller als in dieser Zeit (s), sonst ruckt es. */
const SHORTEST = 0.5;
/**
 * Blick in den Raum (`middle`): Ab der Schwelle wendet er sich um `turn` Grad der Mitte des Bodens zu. Mehr wäre in der Zeit nicht ruhig, und auf
 * halbem Weg läge nur die leere Raumecke im Bild. Dafür rollt die Kamera schon ab der Schwelle aus, höchstens
 * so viel früher (`soon`, s): Je näher an der Tür sie steht, desto mehr vom Raum liegt vor ihr. `rest`: So kurz vor dem Schnitt steht der Blick, `end`: so lange vor dem Ende der Fahrt schneidet sie.
 */
const GLANCE = { turn: 14, soon: 0.3, rest: 0.1, end: 0.55 } as const;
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
function brake({ camera }: TransitPlan, speed: Vector3, figures: readonly Vector3[], [soonest, latest]: readonly [number, number]): { from: number; roll: number } {
  const foot = new Vector3(), ahead = speed.clone().normalize();
  const clear = (from: number, roll: number) => {
    const start = camera(from).position, stop = start.clone().addScaledVector(speed, roll / 2), way = new Line3(start, stop);
    return figures.map((f) => f.clone().setY(start.y)).every((f) => way.closestPointToPoint(f, true, foot).distanceTo(f) >= CLEARANCE && (f.clone().sub(stop).dot(ahead) < 0 || f.distanceTo(stop) >= FACING));
  };
  for (let roll = ROLL_OUT; roll > SHORTEST; roll -= 0.05) for (let from = latest; from >= soonest; from -= 0.02) if (clear(from, roll)) return { from, roll };
  return { from: soonest, roll: SHORTEST };
}

/** Kommt die Figur der Kamera zwischen `leaves` und dem Schnitt zu nahe? */
function passes({ leaves, walker }: TransitPlan, camera: TransitPlan["camera"], cut: number): boolean {
  for (let t = leaves; t < cut; t += 0.02) {
    const { x, z } = walker(t).position, eye = camera(t).position;
    if (Math.hypot(x - eye.x, z - eye.z) < OWN_CLEARANCE) return true;
  }
  return false;
}

/** Dreht `look` von `from` bis `to` weich um höchstens `GLANCE.turn` Grad auf `goal` zu. Zurück kommt der Blick je Zeit. */
function turning(look: Vector3, goal: Vector3, from: number, to: number): (t: number) => Vector3 {
  const axis = look.clone().cross(goal).normalize(), way = Math.min(GLANCE.turn * MathUtils.DEG2RAD, look.angleTo(goal));
  return (t) => look.clone().applyAxisAngle(axis, way * glide((t - from) / (to - from)));
}

/**
 * Derselbe Weg, aber mit Schnitt auf das letzte Bild, falls der Blick sonst zu schnell drehte. `figures`: wer in beiden Räumen steht.
 * Mit `middle`, der Mitte des neuen Raums auf dem Boden, wendet sie sich beim Ausrollen dem Raum zu.
 */
export function calmArrival(plan: TransitPlan, figures: readonly Vector3[], middle?: Vector3): TransitPlan {
  if (swing(plan) <= MAX_SWING) return plan;
  // Auf der geraden Strecke fährt sie gleichmäßig, dort darf sie überall anfangen zu bremsen.
  const dt = 0.01, { outDoor, thresholdAt } = plan, speed = plan.camera(outDoor).position.sub(plan.camera(outDoor - dt).position).divideScalar(dt);
  const { from, roll } = brake(plan, speed, figures, middle ? [thresholdAt - GLANCE.soon, thresholdAt] : [thresholdAt, outDoor]);
  const at = plan.camera(from), end = plan.camera(plan.duration), look = at.target.clone().sub(at.position), zoom = (at.fov - plan.camera(from - dt).fov) / dt;
  /** Bremsweg in Sekunden voller Fahrt: Das Tempo sinkt weich auf null, ohne Sprung am Anfang. */
  const rolled = (x: number) => roll * (x - x ** 3 + x ** 4 / 2), placed = (t: number) => at.position.clone().addScaledVector(speed, rolled(Math.min(1, (t - from) / roll)));
  const cut = middle ? plan.duration - GLANCE.end : from + roll + HOLD;
  const gaze = middle ? turning(look, middle.clone().sub(placed(cut)), thresholdAt, cut - GLANCE.rest) : () => look;
  const camera = (t: number): CameraGoal => {
    if (t <= from) return plan.camera(t);
    if (t >= cut) return end;
    const position = placed(t);
    return { position, target: position.clone().add(gaze(t)), fov: at.fov + zoom * rolled(Math.min(1, (t - from) / roll)) };
  };
  // Liefe die Figur auf dem Weg an ihren Platz dicht an der stehenden Kamera vorbei, geht sie erst nach dem Schnitt los.
  const late = plan.leaves < cut && passes(plan, camera, cut) ? cut - plan.leaves : 0;
  const planned = (t: number) => (t < plan.leaves ? t : Math.max(plan.leaves, t - late));
  return { ...plan, camera, leaves: plan.leaves + late, duration: plan.duration + late, extra: (plan.extra ?? 0) + late, walker: (t) => plan.walker(planned(t)) };
}
