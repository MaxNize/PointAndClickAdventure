// Schnitt zweier Strecken (FA-E-08). Grundlage der Sichtprüfung in der Wegsuche.
import { EPSILON, cross, distance, type Point } from "./polygon.ts";

/** Seite von c gegenüber der Geraden a → b: 1 links, −1 rechts, 0 höchstens EPSILON von der Geraden entfernt. */
export function side(a: Point, b: Point, c: Point): -1 | 0 | 1 {
  const len = distance(a, b);
  if (len === 0) return 0;
  const d = cross(a, b, c) / len;
  if (Math.abs(d) <= EPSILON) return 0;
  return d > 0 ? 1 : -1;
}

/**
 * Parameter t auf a → b, an dem a → b die Strecke c → d echt kreuzt, sonst null.
 * Echt heißt: Der Schnittpunkt liegt im Inneren beider Strecken. Berührungen in Endpunkten und
 * kollineare Abschnitte zählen nicht, die erfasst die Sichtprüfung über die Ecken.
 */
export function properCrossing(a: Point, b: Point, c: Point, d: Point): number | null {
  if (side(a, b, c) * side(a, b, d) !== -1) return null;
  if (side(c, d, a) * side(c, d, b) !== -1) return null;
  const rx = b[0] - a[0];
  const ry = b[1] - a[1];
  const sx = d[0] - c[0];
  const sy = d[1] - c[1];
  return ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / (rx * sy - ry * sx);
}
