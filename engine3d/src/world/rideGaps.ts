// Was der Kamera auf der Türfahrt im Weg steht: Wände des Saals und der offene Flügel, waagerecht gemessen.
import { MathUtils, Vector3 } from "three";
import { DOOR_SIZE, type Door } from "./doors.ts";
import { METERS_PER_UNIT } from "./roomFrame.ts";
import type { TransitEnds } from "./transitPath.ts";

/** So viel Abstand hält die Kamera waagerecht (m) zu jeder Figur. Gemessen im Spiel sind es überall mindestens 0,9. */
export const CLEARANCE = 0.93;
/** Zur eigenen Figur: Sie geht zur Seite, und neben mancher Tür steht gleich dahinter eine Säule. */
export const OWN_CLEARANCE = 0.75, AHEAD_CLEARANCE = 1;

/** Abstand zu den Wänden des Saals. Die offene Seite, vor der die Kamera steht, zählt nicht, die Türwand erst neben der Tür. */
export function wallGap({ hall, door, from, viewFrom, viewTo }: TransitEnds): (p: Vector3) => number {
  if (!hall) return () => Infinity;
  const distance = (e: (typeof hall.edges)[number], p: Vector3) => { const [x, y] = hall.toPlan(p); return ((e.d - e.nx * x - e.ny * y) / Math.hypot(e.nx, e.ny)) * METERS_PER_UNIT; };
  const view = door.back === from ? viewFrom : viewTo, back = door.position.clone().addScaledVector(door.into, DOOR_SIZE.wall);
  const walls = hall.edges.filter((e) => distance(e, view.position) > 0).map((e) => ({ e, own: Math.abs(distance(e, back)) < 0.5 }));
  return (p) => {
    const way = p.clone().sub(back).setY(0), depth = way.dot(door.into), aside = Math.sqrt(Math.max(0, way.lengthSq() - depth ** 2));
    // Vor der Tür ist die Kamera noch im anderen Raum.
    return depth < 0 ? Infinity : Math.min(...walls.map(({ e, own }) => (own && aside < 1.2 ? Infinity : distance(e, p))));
  };
}

/** Waagerechter Abstand zum ganz offenen Flügel. Er schlägt nach vorn auf, die Angel sitzt an der Kante der Öffnung. */
export function leafGap({ position, into, leaf }: Door): (p: Vector3) => number {
  const across = new Vector3(-into.z, 0, into.x), turn = (Math.abs(leaf) * Math.PI) / 180, side = Math.sign(leaf);
  const hinge = position.clone().addScaledVector(across, (side * DOOR_SIZE.width) / 2);
  const reach = across.clone().multiplyScalar(-side * Math.cos(turn)).addScaledVector(into, -Math.sin(turn)), foot = new Vector3();
  return (p) => {
    const k = MathUtils.clamp(foot.copy(p).sub(hinge).dot(reach) / DOOR_SIZE.width, 0, 1);
    foot.copy(hinge).addScaledVector(reach, k * DOOR_SIZE.width);
    return Math.hypot(foot.x - p.x, foot.z - p.z);
  };
}
