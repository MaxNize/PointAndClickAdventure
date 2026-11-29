// Wegsuche in der begehbaren Fläche (FA-E-08, Engine-Konzept: Raum, Koordinaten und Tiefe).
// A* auf dem Sichtbarkeitsgraphen aus Start, Ziel und den konkaven Ecken (Außenrand plus Löcher).
// Der Rand gehört zur Fläche (Toleranz EPSILON). Ein Ziel außerhalb ist ein Fehler: Verschieben muss der
// Aufrufer vorher (FA-E-09).
import { EPSILON, distance, isInWalkable, type Point, type Walkable } from "../geometry/polygon.ts";
import { aStar, type Graph } from "./astar.ts";
import { concaveCorners, isSegmentWalkable } from "./visibility.ts";

export type { Point, Walkable };
export type PathErrorCode = "path.start-outside" | "path.goal-outside" | "path.unreachable";
/** Ein Weg beginnt mit dem Start und endet mit dem Ziel. Dazwischen liegen nur konkave Ecken der Fläche. */
export type PathResult =
  | { ok: true; path: Point[] }
  | { ok: false; error: { code: PathErrorCode; message: string } };

const fail = (code: PathErrorCode, message: string): PathResult => ({ ok: false, error: { code, message } });
const show = (p: Point) => `(${p[0]}, ${p[1]})`;

/** Entfernt Punkte, die mit ihrem Vorgänger zusammenfallen, z. B. wenn der Start auf einer Ecke liegt. */
function withoutDuplicates(path: Point[]): Point[] {
  return path.filter((p, i) => i === 0 || distance(p, path[i - 1] ?? p) > EPSILON);
}

function searchCorners(walkable: Walkable, start: Point, goal: Point): PathResult {
  const nodes = [start, goal, ...concaveCorners(walkable)];
  const node = (i: number) => nodes[i] as Point;
  const indices = nodes.map((_, i) => i);
  const graph: Graph = {
    size: nodes.length,
    neighbors: (i) => indices.filter((j) => j !== i && isSegmentWalkable(walkable, node(i), node(j))),
    cost: (i, j) => distance(node(i), node(j)),
    heuristic: (i) => distance(node(i), goal),
  };
  const order = aStar(graph, 0, 1);
  if (!order) return fail("path.unreachable", `Kein Weg von ${show(start)} nach ${show(goal)} in der begehbaren Fläche`);
  // Kopien, damit Änderungen am Weg nie die Raumdefinition treffen.
  return { ok: true, path: withoutDuplicates(order.map((i) => [...node(i)] as Point)) };
}

/**
 * Kürzester Weg von start nach goal, der die begehbare Fläche nie verlässt.
 * Start gleich Ziel (Abstand ≤ EPSILON) ergibt `[start]`, freie Sicht ergibt `[start, goal]`.
 */
export function findPath(walkable: Walkable, start: Point, goal: Point): PathResult {
  if (!isInWalkable(walkable, start)) {
    return fail("path.start-outside", `Start ${show(start)} liegt außerhalb der begehbaren Fläche`);
  }
  if (!isInWalkable(walkable, goal)) {
    return fail("path.goal-outside", `Ziel ${show(goal)} liegt außerhalb der begehbaren Fläche`);
  }
  if (distance(start, goal) <= EPSILON) return { ok: true, path: [start] };
  if (isSegmentWalkable(walkable, start, goal)) return { ok: true, path: [start, goal] };
  return searchCorners(walkable, start, goal);
}
