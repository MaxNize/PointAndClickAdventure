// Länge des Wegs zwischen zwei Punkten eines Raums (FA-E-71). Danach entscheidet sich, welcher Wächter der nächste ist: Um ein
// Hindernis herum führt die Luftlinie in die Irre.
import { distance, type Point, type Walkable } from "../geometry/polygon.ts";
import { findPath } from "../pathfinding/findPath.ts";

/** Länge des kürzesten Wegs in der begehbaren Fläche, `Infinity`, wenn keiner hinführt */
export function wayLength(walkable: Walkable, from: Point, to: Point): number {
  const way = findPath(walkable, from, to);
  if (!way.ok) return Infinity;
  return way.path.reduce((sum, point, i, path) => sum + distance(path[i - 1] ?? point, point), 0);
}
