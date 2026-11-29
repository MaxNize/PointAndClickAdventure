// Polygon-Geometrie der begehbaren Fläche (FA-E-08, Engine-Konzept: Raum, Koordinaten und Tiefe, Modulschnitt).
// Koordinaten in viewBox-Einheiten. Der Rand gehört zur Fläche: Punkte bis EPSILON vom Rand zählen als innen.
// Die Umlaufrichtung legt der Asset-Vertrag nicht fest. Keine Funktion hier hängt von ihr ab.
import type { Point } from "../schema/common.ts";
import type { Room } from "../schema/index.ts";

export type { Point };
export type Walkable = Room["walkable"];
export type Ring = readonly Point[];
export type Edge = readonly [Point, Point];

/** Toleranz in viewBox-Einheiten für „liegt auf dem Rand“ und „gleicher Punkt“. */
export const EPSILON = 1e-6;

/** Ecke i eines Rings. Der Index läuft zyklisch, auch negativ. */
export function vertexAt(ring: Ring, i: number): Point {
  const n = ring.length;
  return ring[((i % n) + n) % n] as Point;
}

/** Alle Kanten eines Rings. Die letzte schließt zur ersten Ecke. */
export function ringEdges(ring: Ring): Edge[] {
  return ring.map((p, i) => [p, vertexAt(ring, i + 1)] as const);
}

/** Außenrand und alle Löcher. */
export function rings(walkable: Walkable): Ring[] {
  return [walkable.outer, ...(walkable.holes ?? [])];
}

/** Alle Kanten von Außenrand und Löchern. */
export function walkableEdges(walkable: Walkable): Edge[] {
  return rings(walkable).flatMap(ringEdges);
}

/** Kreuzprodukt (b − a) × (c − a). Positiv, wenn a → b → c mathematisch links herum knickt. */
export function cross(a: Point, b: Point, c: Point): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

/** Punkt bei Parameter t auf der Strecke a → b. */
export function lerp(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Fläche mit Vorzeichen (Gaußsche Trapezformel). Das Vorzeichen gibt die Umlaufrichtung an. */
export function signedArea(ring: Ring): number {
  return ringEdges(ring).reduce((sum, [p, q]) => sum + p[0] * q[1] - q[0] * p[1], 0) / 2;
}

/** Parameter t ∈ [0, 1] des Punkts auf a → b, der p am nächsten liegt. */
export function projectParam(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return 0;
  return Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  return distance(p, lerp(a, b, projectParam(p, a, b)));
}

/** Liegt p höchstens EPSILON von einer Kante des Rings entfernt? */
export function isOnRingBoundary(p: Point, ring: Ring): boolean {
  return ringEdges(ring).some(([a, b]) => distanceToSegment(p, a, b) <= EPSILON);
}

/** Schneidet die Kante den waagrechten Strahl von p nach rechts? Halboffene Regel gegen doppelt gezählte Ecken. */
function crossesRay(p: Point, [a, b]: Edge): boolean {
  if (a[1] > p[1] === b[1] > p[1]) return false;
  return a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1]) > p[0];
}

/** Strahltest (gerade-ungerade). Für Punkte auf dem Rand ist das Ergebnis unbestimmt. */
function rayInside(p: Point, ring: Ring): boolean {
  return ringEdges(ring).filter((edge) => crossesRay(p, edge)).length % 2 === 1;
}

/** Liegt p im Ring, Rand eingeschlossen? */
export function isInRing(p: Point, ring: Ring): boolean {
  return isOnRingBoundary(p, ring) || rayInside(p, ring);
}

/** Liegt p im Inneren des Lochs, also nicht auf seinem Rand? */
function isInsideHole(p: Point, hole: Ring): boolean {
  return !isOnRingBoundary(p, hole) && rayInside(p, hole);
}

/** Liegt p in der begehbaren Fläche? Der Rand zählt dazu, auch der Rand eines Lochs. */
export function isInWalkable(walkable: Walkable, p: Point): boolean {
  if (!isInRing(p, walkable.outer)) return false;
  return !(walkable.holes ?? []).some((hole) => isInsideHole(p, hole));
}
