// Lios Weg auf der Türfahrt: durch die Tür, zur Seite, damit die Kamera geradeaus fahren kann, und danach an seinen Platz.
import { MathUtils, type Vector3 } from "three";
import { AHEAD_CLEARANCE, OWN_CLEARANCE } from "./rideGaps.ts";
import type { TransitEnds, TransitPlan } from "./transitPath.ts";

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

/** Bogen von `a` nach `b`, der auf `corner` zuläuft, ohne `a` */
const curve = (a: Vector3, corner: Vector3, b: Vector3): Vector3[] =>
  Array.from({ length: 10 }, (_, i) => { const k = (i + 1) / 10; return a.clone().lerp(corner, k).lerp(corner.clone().lerp(b, k), k); });

/** Strecke eines Linienzugs bis zum Meter `s` abgelaufen */
function polyline(points: readonly Vector3[]) {
  const lengths = points.slice(1).map((p, i) => p.distanceTo(points[i]!));
  return {
    length: lengths.reduce((a, b) => a + b, 0),
    at(way: number) {
      let i = 0, s = MathUtils.clamp(way, 0, lengths.reduce((a, b) => a + b, 0));
      while (i < lengths.length - 1 && s > lengths[i]!) s -= lengths[i++]!;
      const [a, b] = [points[i]!, points[i + 1]!];
      return { position: a.clone().lerp(b, lengths[i] ? Math.min(1, s / lengths[i]!) : 0), direction: b.clone().sub(a).setY(0).normalize() };
    },
  };
}

/** Wo er wartet, bis die Kamera vorbei ist. `spot` 1: auf der anderen Seite, wenn dort Platz ist. Steht sein Platz weit genug neben der Achse, wartet er nicht. */
function waitingAt({ end, viewTo, figures = [] }: TransitEnds, { along, right, second }: Axis, spot: 0 | 1): Vector3 | undefined {
  const beside = (p: Vector3) => p.clone().sub(second).dot(right), own = beside(end);
  if (Math.abs(own) >= STEP_ASIDE) return undefined;
  // Steht er schon deutlich auf einer Seite, bleibt er dort. Sonst geht er weg von der Seite, auf der die Kamera ankommt.
  const side = Math.abs(own) > 0.2 ? Math.sign(own) : -(Math.sign(beside(viewTo.position)) || 1);
  const spots = [side, -side].map((s) => end.clone().addScaledVector(along, 0.05).addScaledVector(right, s * STEP_ASIDE - own));
  const free = spots.filter((p) => figures.every((f) => Math.hypot(f.x - p.x, f.z - p.z) > ELBOW));
  return free[spot] ?? free[0] ?? spots[0];
}

export function walkThrough(ends: TransitEnds, axis: Axis, spot: 0 | 1) {
  const { approach, end } = ends, { along, right, first, second } = axis, wait = waitingAt(ends, axis, spot);
  const ahead = () => end.clone().addScaledVector(along, -0.15).addScaledVector(right, -end.clone().sub(second).dot(right));
  const way = polyline([...approach, first, second, ...(wait ? curve(second, ahead(), wait) : [end])]), there = WALK_START + way.length / WALK_SPEED;
  const at = (t: number) => way.at((t - WALK_START) * WALK_SPEED);
  return {
    /** So lange (s) geht er bis vor die Tür. */
    detour: approach.slice(1).reduce((s, p, i) => s + p.distanceTo(approach[i]!), 0) / WALK_SPEED,
    wait, at: (t: number) => at(t).position,
    /** Wer vorausgeht, steht mitten im Bild und braucht mehr Abstand als wer an der Seite wartet. */
    clearance: wait ? OWN_CLEARANCE : AHEAD_CLEARANCE,
    /** Er tritt an seinen Platz, sobald die Kamera `eye` weit genug vorbei ist. `from`, `to`: Zeit, in der sie es sein könnte */
    follow(eye: (t: number) => Vector3, from: number, to: number): { leaves: number; end: number; walker: TransitPlan["walker"] } {
      const walker = (t: number) => ({ ...at(t), moving: t > WALK_START && t < there });
      if (!wait) return { leaves: there + SETTLE, end: there, walker };
      const aside = polyline([wait, end]), close = (p: Vector3) => [wait, end].some((q) => Math.hypot(q.x - p.x, q.z - p.z) < OWN_CLEARANCE);
      let leaves = there + SETTLE;
      for (let t = from; t <= to; t += 0.02) if (close(eye(t))) leaves = Math.max(leaves, t);
      const done = leaves + aside.length / WALK_SPEED;
      return { leaves, end: done, walker: (t) => (t < there + SETTLE ? walker(t) : { ...aside.at((t - leaves) * WALK_SPEED), moving: t > leaves && t < done }) };
    },
  };
}
