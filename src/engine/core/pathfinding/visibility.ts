// Sichtbarkeit in der begehbaren Fläche (FA-E-08, Engine-Konzept: Raum, Koordinaten und Tiefe).
// Knoten des Sichtbarkeitsgraphen sind die konkaven Ecken der Fläche, Kanten die Strecken, die die Fläche nie verlassen.
import {
  EPSILON, cross, distanceToSegment, isInWalkable, lerp, projectParam, signedArea, vertexAt, walkableEdges,
  type Point, type Ring, type Walkable,
} from "../geometry/polygon.ts";
import { properCrossing } from "../geometry/segment.ts";

/** Stellen t ∈ [0, 1] auf a → b, an denen die Strecke den Rand berührt oder kreuzt, sortiert, mit 0 und 1. */
function boundaryContacts(walkable: Walkable, a: Point, b: Point): number[] {
  const ts = [0, 1];
  for (const [c, d] of walkableEdges(walkable)) {
    if (distanceToSegment(c, a, b) <= EPSILON) ts.push(projectParam(c, a, b));
    const t = properCrossing(a, b, c, d);
    if (t !== null) ts.push(t);
  }
  return ts.sort((x, y) => x - y);
}

/**
 * Liegt die Strecke a → b vollständig in der Fläche, Rand eingeschlossen?
 * Zwischen zwei Randkontakten wechselt die Strecke nie die Seite. Deshalb genügt je Teilstück ein Mittelpunkt.
 * Das erfasst auch Wege durch ein Loch, über eine Kerbe hinweg und durch eine Ecke nach außen.
 */
export function isSegmentWalkable(walkable: Walkable, a: Point, b: Point): boolean {
  if (!isInWalkable(walkable, a) || !isInWalkable(walkable, b)) return false;
  const ts = boundaryContacts(walkable, a, b);
  return ts.every((t, i) => i === 0 || isInWalkable(walkable, lerp(a, b, ((ts[i - 1] ?? t) + t) / 2)));
}

/** Ecken des Rings, die mit `want` zur Umlaufrichtung knicken: 1 konvex, −1 reflex. Gerade Ecken entfallen. */
function cornersOfRing(ring: Ring, want: 1 | -1): Point[] {
  const orientation = Math.sign(signedArea(ring));
  return ring.filter((p, i) => {
    const turn = cross(vertexAt(ring, i - 1), p, vertexAt(ring, i + 1));
    return Math.abs(turn) > EPSILON && Math.sign(turn) * orientation === want;
  });
}

/** Konkave Ecken der Fläche: Reflexecken des Außenrands und konvexe Ecken der Löcher. Nur dort knickt ein kürzester Weg. */
export function concaveCorners(walkable: Walkable): Point[] {
  return [...cornersOfRing(walkable.outer, -1), ...(walkable.holes ?? []).flatMap((hole) => cornersOfRing(hole, 1))];
}
