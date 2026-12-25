// Kopfform für Haar und Bart, gemessen am gelieferten Gesicht. Die Ohren zählen nicht mit: Haar liegt auf dem Schädel, nicht auf ihnen.
import { Ray, Vector3 } from "three";
import type { SourcePart } from "../kit/import/read.ts";
import { clamp, mix, smooth, v3 } from "../kit/figur/shape.ts";

export const CROWN = v3(0, 1.53, 0.002);
const STEP = 6, RAD = Math.PI / 180, LOW = -60;
export type Head = { /** Punkt auf dem Schädel: Winkel von vorn, Höhe über der Mitte, beides im Bogenmaß */ at(turn: number, lat: number, lift?: number): Vector3; /** Tiefe des Gesichts an einer Stelle von vorn */ face(x: number, y: number): number };
/** Weitester Treffer eines Strahls auf einem Teil */
function far({ position, index }: SourcePart, ray: Ray): number {
  const [a, b, c, hit] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  let best = 0;
  for (let t = 0; t < index.length; t += 3) { a.fromArray(position, index[t]! * 3); b.fromArray(position, index[t + 1]! * 3); c.fromArray(position, index[t + 2]! * 3); if (ray.intersectTriangle(a, b, c, false, hit)) best = Math.max(best, hit.distanceTo(ray.origin)); }
  return best;
}
export function createHead(skin: SourcePart): Head {
  const cols = 360 / STEP, rows = (90 - LOW) / STEP, table: number[][] = [], dir = (turn: number, lat: number) => v3(Math.sin(turn) * Math.cos(lat), Math.sin(lat), Math.cos(turn) * Math.cos(lat));
  for (let j = 0; j <= rows; j++) table.push(Array.from({ length: cols }, (_, i) => far(skin, new Ray(CROWN, dir(i * STEP * RAD, (LOW + j * STEP) * RAD)))));
  // Ohren überbrücken
  const from = 66 / STEP, to = 120 / STEP;
  for (let j = 0; j <= rows; j++) if (LOW + j * STEP < 14) for (const flip of [1, -1]) { const get = (i: number) => (i * flip + cols) % cols, a = table[j]![get(from)]!, b = table[j]![get(to)]!; for (let i = from + 1; i < to; i++) table[j]![get(i)] = mix(a, b, smooth(0, 1, (i - from) / (to - from))); }
  const read = (turn: number, lat: number) => { const x = ((turn / RAD / STEP) % cols + cols) % cols, y = clamp((lat / RAD - LOW) / STEP, 0, rows - 1e-6), i = Math.floor(x), j = Math.floor(y), row = (k: number) => mix(table[k]![i]!, table[k]![(i + 1) % cols]!, x - i); return mix(row(j), row(Math.min(rows, j + 1)), y - j); };
  const known = new Map<string, number>();
  return {
    at: (turn, lat, lift = 0) => CROWN.clone().addScaledVector(dir(turn, lat), read(turn, lat) + lift),
    face(x, y) { const key = `${Math.round(x * 500)}_${Math.round(y * 500)}`, old = known.get(key); if (old !== undefined) return old; const [a, b] = [Math.round(x * 500) / 500, Math.round(y * 500) / 500], z = far(skin, new Ray(v3(a, b, 0), v3(0, 0, 1))) || /* genau auf einer Kante trifft der Strahl nichts */ far(skin, new Ray(v3(a * 0.985, b + 0.0007, 0), v3(0, 0, 1))); known.set(key, z); return z; },
  };
}
