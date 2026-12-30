// Quader mit gerundeten Kanten und eigener Teilung je Achse: fein, wo gemalt wird, grob, wo niemand hinsieht. `shape` verschiebt jeden
// Punkt nach seinem Ort, deshalb bleibt die Haut geschlossen. `film` ist eine dünne Schicht, die nur dort aus einer Fläche tritt, wo sie dick ist.
import type { BufferGeometry } from "three";
import { finish, type Soup, type V2, type V3 } from "../kit/solid.ts";

export type Face = "-x" | "+x" | "-y" | "+y" | "-z" | "+z";
type Spec = { cell: V3; r?: number; skip?: readonly Face[]; shape?: (p: V3) => V3; crease?: number };

const lines = (lo: number, hi: number, cell: number, r: number): number[] => {
  const n = Math.max(1, Math.round((hi - lo - 2 * r) / cell));
  return [lo, lo + r * 0.3, ...Array.from({ length: n + 1 }, (_, i) => lo + r + ((hi - lo - 2 * r) * i) / n), hi - r * 0.3, hi];
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function rounded(p: V3, lo: V3, hi: V3, r: number): V3 {
  const q = p.map((v, k) => clamp(v, lo[k] + r, hi[k] - r)), d = p.map((v, k) => v - q[k]), l = Math.hypot(...d) || 1;
  return q.map((v, k) => v + (d[k] / l) * r) as unknown as V3;
}

/** Netz aus Zeilen und Spalten in `soup`, `flip` dreht den Umlaufsinn */
function lattice(soup: Soup, us: readonly number[], vs: readonly number[], at: (u: number, v: number) => V3, flip: boolean) {
  const first = soup.points.length / 3, w = us.length;
  for (const v of vs) for (const u of us) soup.points.push(...at(u, v));
  for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < w; i++) {
    const a = first + j * w + i, b = a + 1, c = a + w, d = c + 1;
    soup.index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
  }
}

export function block(lo: V3, hi: V3, { cell, r = 0.008, skip = [], shape = (p) => p, crease = 55 }: Spec): BufferGeometry {
  const soup: Soup = { points: [], index: [] }, steps = [0, 1, 2].map((k) => lines(lo[k], hi[k], cell[k], r));
  for (const axis of [0, 1, 2]) for (const far of [false, true]) {
    if (skip.includes(`${far ? "+" : "-"}${"xyz"[axis]}` as Face)) continue;
    const u = (axis + 1) % 3, v = (axis + 2) % 3;
    const at = (a: number, b: number): V3 => { const p = [0, 0, 0]; p[axis] = far ? hi[axis] : lo[axis]; p[u] = a; p[v] = b; return shape(rounded(p as unknown as V3, lo, hi, r)); };
    lattice(soup, steps[u], steps[v], at, !far);
  }
  return finish(soup, { crease });
}

const span = ([a, b]: V2, cell: number): number[] => { const n = Math.max(1, Math.round((b - a) / cell)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
/** Offene Fläche von oben über `x` und `z`, Höhe aus `y(x, z)` */
export function field([x0, x1]: V2, [z0, z1]: V2, cell: number, y: (x: number, z: number) => number, crease = 80): BufferGeometry {
  const soup: Soup = { points: [], index: [] };
  lattice(soup, span([x0, x1], cell), span([z0, z1], cell), (x, z) => [x, y(x, z), z], true);
  return finish(soup, { crease });
}

type Layer = { u: V2; v: V2; cell: V2; /** Ort zu u, v und Höhe über der Fläche */ at: (u: number, v: number, high: number) => V3; thick: (u: number, v: number) => number; flip?: boolean };
/** Unter 0 taucht die Schicht steil ein. Der Rand liegt dann mitten in den Dreiecken und bekommt keine Stufen. */
const dive = (t: number) => (t > 0 ? t : Math.max(-0.006, t * 6));
/** Schicht auf irgendeiner Fläche. Was ganz darunter liegt, fällt weg. */
export function layer({ u, v, cell, at, thick, flip = false }: Layer): BufferGeometry {
  const soup: Soup = { points: [], index: [] }, us = span(u, cell[0]), vs = span(v, cell[1]), high = vs.flatMap((b) => us.map((a) => dive(thick(a, b))));
  lattice(soup, us, vs, (a, b) => at(a, b, dive(thick(a, b))), flip);
  const index: number[] = [];
  for (let i = 0; i < soup.index.length; i += 3) { const t = soup.index.slice(i, i + 3); if (t.some((k) => high[k] > 0)) index.push(...t); }
  return finish({ points: soup.points, index }, { crease: 85 });
}
/** Schicht auf einer Fläche, die man von oben sieht */
export const film = (x: V2, z: V2, cell: number, ground: (x: number, z: number) => number, thick: (x: number, z: number) => number): BufferGeometry =>
  layer({ u: x, v: z, cell: [cell, cell], thick, flip: true, at: (a, b, high) => [a, ground(a, b) + high, b] });
