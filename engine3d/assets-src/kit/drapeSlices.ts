// Schnitte durch gefalteten Stoff für die Tests von drape.ts und curtain.ts.
import type { Vector3 } from "three";
import { columnsOf, layout, type DrapeSpec } from "./drape.ts";

export type P2 = [number, number];
const cross = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const meets = (a: P2, b: P2, c: P2, d: P2) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;

/** Waagerechte Schnitte durch beide Stoffseiten, Reihe für Reihe von oben nach unten. */
export function slices(at: (i: number) => Vector3, spec: DrapeSpec, count: number): P2[][] {
  const wide = columnsOf(layout(spec)).length, rows = (spec.rows ?? 7) + (spec.puddle === 0 ? 2 : 4);
  return [0, count].flatMap((from) => Array.from({ length: rows }, (_, j) => Array.from({ length: wide }, (_, i): P2 => { const p = at(from + j * wide + i); return [p.x, p.z]; })));
}
export function crossings(lines: readonly P2[]): number {
  let n = 0;
  for (let i = 0; i < lines.length - 1; i++) for (let k = i + 2; k < lines.length - 1; k++) if (meets(lines[i], lines[i + 1], lines[k], lines[k + 1])) n++;
  return n;
}
export const plain = { fringe: 0, braid: false, rings: false } as const;
