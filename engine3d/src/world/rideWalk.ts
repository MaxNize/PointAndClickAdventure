// Lios Weg auf der Türfahrt: durch die Tür, zur Seite, damit die Kamera geradeaus fahren kann, und danach an seinen Platz.
import { MathUtils, Vector3 } from "three";
import { closestWalkablePoint } from "@engine/core/geometry/closestPoint.ts";
import { pathAround } from "./aroundFigures.ts";
import { DOOR_SIZE } from "./doors.ts";
import { AHEAD_CLEARANCE, OWN_CLEARANCE } from "./rideGaps.ts";
import { floorPath, type TransitEnds, type TransitPlan } from "./transitPath.ts";

export const WALK_SPEED = 1.6;
/** Lio geht los, wenn der Flügel offen steht und er sich zur Tür gedreht hat, auch bei doppeltem Tempo. Früher wäre er schon hindurch, bevor die Kamera zur Tür blickt. */
const WALK_START = 1;
/** Lio steht oft gleich hinter der Tür auf der Achse. Er geht dann erst so weit zur Seite (m), lässt die Kamera vorbei und tritt an seinen Platz. */
const STEP_ASIDE = 0.8;
/** Erst steht er (s), dann dreht er sich um. Beides zugleich ließe den Fuß rutschen (e2e:figuren). */
const SETTLE = 0.4;
/** So weit steht er dabei von anderen weg (m). */
const ELBOW = 0.75;

/** Fahrtrichtung, rechts davon, Mitte der Öffnung in der ersten und in der zweiten Wandfläche */
export type Axis = Record<"along" | "right" | "first" | "second", Vector3>;
export type AxisOf = ReturnType<typeof axisOf>;
/** `inward`: Es geht vom vorderen in den hinteren Raum. `front`: Mitte der Öffnung im vorderen */
export function axisOf({ door, from }: TransitEnds) {
  const inward = door.front === from, along = door.into.clone().multiplyScalar(inward ? 1 : -1), right = new Vector3(-along.z, 0, along.x);
  const [front, back] = [door.position, door.position.clone().addScaledVector(door.into, DOOR_SIZE.wall)], [first, second] = inward ? [front, back] : [back, front];
  return { inward, front, axis: { along, right, first, second } satisfies Axis };
}

/** Bogen von `a` nach `b`, der auf `corner` zuläuft, ohne `a` */
const curve = (a: Vector3, corner: Vector3, b: Vector3): Vector3[] =>
  Array.from({ length: 10 }, (_, i) => { const k = (i + 1) / 10; return a.clone().lerp(corner, k).lerp(corner.clone().lerp(b, k), k); });

/** Strecke eines Linienzugs bis zum Meter `s` abgelaufen */
function polyline(points: readonly Vector3[]) {
  const lengths = points.slice(1).map((p, i) => p.distanceTo(points[i]!)), length = lengths.reduce((a, b) => a + b, 0);
  /** Teilstück ab dem Punkt `i` und der Anteil darin */
  const find = (way: number): { i: number; k: number } => {
    let i = 0, s = MathUtils.clamp(way, 0, length);
    while (i < lengths.length - 1 && s > lengths[i]!) s -= lengths[i++]!;
    return { i, k: lengths[i] ? Math.min(1, s / lengths[i]!) : 0 };
  };
  return {
    length,
    at(way: number) {
      const { i, k } = find(way), [a, b] = [points[i]!, points[i + 1]!];
      return { position: a.clone().lerp(b, k), direction: b.clone().sub(a).setY(0).normalize() };
    },
    /** Nur der Ort im Grundriss, ohne neue Vektoren */
    plan(way: number): { x: number; z: number } {
      const { i, k } = find(way), [a, b] = [points[i]!, points[i + 1]!];
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
    },
  };
}

/** Wo er warten kann, bis die Kamera vorbei ist, die bessere Seite zuerst. Steht sein Platz weit genug neben der Achse, wartet er nicht. */
function waitingAt({ end, viewTo, figures = [] }: TransitEnds, { along, right, second }: Axis): Vector3[] {
  const beside = (p: Vector3) => p.clone().sub(second).dot(right), own = beside(end);
  if (Math.abs(own) >= STEP_ASIDE) return [];
  // Steht er schon deutlich auf einer Seite, bleibt er dort. Sonst geht er weg von der Seite, auf der die Kamera ankommt.
  const side = Math.abs(own) > 0.2 ? Math.sign(own) : -(Math.sign(beside(viewTo.position)) || 1);
  const spots = [side, -side].map((s) => end.clone().addScaledVector(along, 0.05).addScaledVector(right, s * STEP_ASIDE - own));
  const free = spots.filter((p) => figures.every((f) => Math.hypot(f.x - p.x, f.z - p.z) > ELBOW));
  return free.length ? free : [spots[0]!];
}

/** Von der Tür oder dort, wo er gewartet hat, an seinen Platz, um die anderen im neuen Raum herum. Steht niemand im Weg, geht er gerade. Wer hinter der Wand steht, zählt nicht. */
function onward({ end, floor, figures = [] }: TransitEnds, from: Vector3): Vector3[] {
  if (!floor) return [end];
  const { walkable, frame } = floor, inside = figures.map(frame.toPlan).filter(([x, y]) => frame.edges.every(({ nx, ny, d }) => nx * x + ny * y <= d));
  const start = closestWalkablePoint(walkable, frame.toPlan(from)), path = pathAround(walkable, start, frame.toPlan(end), inside);
  // Der Boden beginnt erst ein Stück hinter der Tür. Er läuft gleich auf die erste Biegung zu, sonst gäbe es dort einen Knick.
  return path ? floorPath(frame, [frame.toPlan(from), ...path.slice(1)]).slice(1) : [end];
}

/** `spot` 1: Er wartet auf der anderen Seite, wenn dort Platz ist (`other`). */
export function walkThrough(ends: TransitEnds, axis: Axis, spot: 0 | 1) {
  const { approach, end } = ends, { along, right, first, second } = axis, places = waitingAt(ends, axis), wait = places[spot] ?? places[0];
  const ahead = () => end.clone().addScaledVector(along, -0.15).addScaledVector(right, -end.clone().sub(second).dot(right));
  const way = polyline([...approach, first, second, ...(wait ? curve(second, ahead(), wait) : onward(ends, second))]), there = WALK_START + way.length / WALK_SPEED;
  const at = (t: number) => way.at((t - WALK_START) * WALK_SPEED), walker = (t: number) => ({ ...at(t), moving: t > WALK_START && t < there });
  return {
    /** So lange (s) geht er bis vor die Tür. */
    detour: approach.slice(1).reduce((s, p, i) => s + p.distanceTo(approach[i]!), 0) / WALK_SPEED,
    wait, other: places.length > 1, /** Sein Weg bis dorthin, wo er wartet */ walker, plan: (t: number) => way.plan((t - WALK_START) * WALK_SPEED),
    /** Wer vorausgeht, steht mitten im Bild und braucht mehr Abstand als wer an der Seite wartet. */
    clearance: wait ? OWN_CLEARANCE : AHEAD_CLEARANCE,
    /** Er tritt an seinen Platz, sobald die Kamera `eye` weit genug vorbei ist. `from`, `to`: Zeit, in der sie es sein könnte */
    follow(eye: (t: number) => Vector3, from: number, to: number): { leaves: number; end: number; walker: TransitPlan["walker"] } {
      if (!wait) return { leaves: there + SETTLE, end: there, walker };
      const aside = polyline([wait, ...onward(ends, wait)]), close = (p: Vector3) => [wait, end].some((q) => Math.hypot(q.x - p.x, q.z - p.z) < OWN_CLEARANCE);
      let leaves = there + SETTLE;
      for (let t = from; t <= to; t += 0.02) if (close(eye(t))) leaves = Math.max(leaves, t);
      const done = leaves + aside.length / WALK_SPEED;
      return { leaves, end: done, walker: (t) => (t < there + SETTLE ? walker(t) : { ...aside.at((t - leaves) * WALK_SPEED), moving: t > leaves && t < done }) };
    },
  };
}
