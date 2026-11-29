// Nächstgelegener Punkt der begehbaren Fläche (FA-E-09, Engine-Konzept: Eingabe sowie Raum, Koordinaten und Tiefe).
// Ein Klick außerhalb der Fläche führt zum nächstgelegenen Punkt der Fläche. Der Rand gehört zur Fläche, auch der
// Rand eines Lochs. Koordinaten in viewBox-Einheiten. Das Modul ist eigenständig, solange die Polygon-Geometrie
// aus FA-E-08 nicht auf main liegt.
import type { Point } from "../schema/common.ts";
import type { Room } from "../schema/index.ts";

type Walkable = Room["walkable"];
type Ring = readonly Point[];
type Edge = readonly [Point, Point];

const edgesOf = (ring: Ring): Edge[] => ring.map((p, i) => [p, ring[(i + 1) % ring.length] as Point] as const);

/** Punkt der Strecke a → b, der p am nächsten liegt. */
function closestOnSegment(p: Point, [a, b]: Edge): Point {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return [a[0] + t * dx, a[1] + t * dy];
}

const distance2 = (a: Point, b: Point) => (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;

/** Strahltest (gerade-ungerade). Auf dem Rand ist das Ergebnis unbestimmt, siehe closestWalkablePoint. */
function rayInside(p: Point, ring: Ring): boolean {
  const crossings = edgesOf(ring).filter(([a, b]) =>
    a[1] > p[1] !== b[1] > p[1] && a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1]) > p[0]);
  return crossings.length % 2 === 1;
}

function rayInsideWalkable(walkable: Walkable, p: Point): boolean {
  return rayInside(p, walkable.outer) && !(walkable.holes ?? []).some((hole) => rayInside(p, hole));
}

/**
 * Nächstgelegener Punkt der begehbaren Fläche zu p. Liegt p in der Fläche, kommt p unverändert zurück (als Kopie).
 * Sonst liegt das Ergebnis auf dem Rand, auf einer Kante des Außenrands oder eines Lochs.
 * Liegt p genau auf dem Rand, ist der nächste Randpunkt p selbst. Deshalb braucht das Modul keine Toleranz.
 */
export function closestWalkablePoint(walkable: Walkable, p: Point): Point {
  if (rayInsideWalkable(walkable, p)) return [p[0], p[1]];
  const candidates = [walkable.outer, ...(walkable.holes ?? [])].flatMap(edgesOf).map((edge) => closestOnSegment(p, edge));
  return candidates.reduce((best, c) => (distance2(p, c) < distance2(p, best) ? c : best));
}
