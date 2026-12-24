// UV für Haar in Metern: U läuft entlang der Strähne, auch wenn sie sich um den Kopf legt, V quer dazu.
import type { SourcePart } from "./read.ts";
import type { Chart } from "./uv.ts";
import { across, cross, dot, mean, minus, mix, pointAt, unit, type V3 } from "./vector.ts";

/** Nummer des zusammenhängenden Stücks je Dreieck. Punkte am selben Ort gelten als verbunden. */
export function piecesOf({ position, index }: Pick<SourcePart, "position" | "index">): Uint32Array {
  const places = new Map<string, number>(), up: number[] = [], id = Array.from({ length: position.length / 3 }, (_, i) => {
    const key = pointAt(position, i).join();
    if (!places.has(key)) { places.set(key, up.length); up.push(up.length); }
    return places.get(key)!;
  });
  const top = (v: number) => { while (up[v] !== v) v = up[v] = up[up[v]]; return v; };
  for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) up[top(id[index[t + k]])] = top(id[index[t]]);
  return Uint32Array.from({ length: index.length / 3 }, (_, t) => top(id[index[t * 3]]));
}

/** Ein Stück Haar: seine Orte ohne Doppelte und zu jedem die Nachbarn. */
type Piece = { points: V3[]; near: Set<number>[]; id: Map<string, number> };

function pieceOf(corners: readonly V3[]): Piece {
  const piece: Piece = { points: [], near: [], id: new Map() };
  const ids = corners.map((p) => {
    const key = p.join();
    if (!piece.id.has(key)) { piece.id.set(key, piece.points.length); piece.points.push(p); piece.near.push(new Set()); }
    return piece.id.get(key)!;
  });
  ids.forEach((v, i) => { const t = i - (i % 3); for (const k of [0, 1, 2]) if (ids[t + k] !== v) piece.near[v].add(ids[t + k]); });
  return piece;
}

/** Weg über die Kanten von `from` zu jedem Ort. */
function distances({ points, near }: Piece, from: number): number[] {
  const way = points.map((_, i) => (i === from ? 0 : Infinity)), open = new Set(points.keys());
  while (open.size) {
    let next = -1;
    for (const v of open) if (next < 0 || way[v] < way[next]) next = v;
    open.delete(next);
    for (const v of near[next]) way[v] = Math.min(way[v], way[next] + Math.hypot(...minus(points[v], points[next])));
  }
  return way;
}
const farthest = (way: readonly number[]) => way.reduce((best, d, i) => (d > way[best] ? i : best), 0);

/** Breiteste Richtung quer zu `along`. */
function widest(offsets: readonly V3[], along: V3): V3 {
  let axis = unit(across(Math.abs(along[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], along));
  for (let round = 0; round < 32; round++) {
    const sum = [0, 0, 0];
    for (const d of offsets) { const s = dot(d, axis); for (let k = 0; k < 3; k++) sum[k] += d[k] * s; }
    axis = unit(across(sum as unknown as V3, along));
  }
  return axis;
}

const BINS = 10;
/** Mittellinie der Strähne mit einer Querrichtung, die sich mitdreht, ohne zu verdrillen. */
function spine({ points }: Piece, way: readonly number[], length: number) {
  const lists = Array.from({ length: BINS }, (): V3[] => []);
  points.forEach((p, i) => lists[Math.min(BINS - 1, Math.floor((way[i] / length) * BINS))].push(p));
  const steps = lists.flatMap((list, i) => (list.length ? [{ u: ((i + 0.5) / BINS) * length, mid: mean(list) }] : [])), along = steps.map((_, i) => unit(minus(steps[Math.min(i + 1, steps.length - 1)].mid, steps[Math.max(i - 1, 0)].mid)));
  const at = (u: number) => { const k = Math.max(1, steps.findIndex((s) => s.u >= u) < 0 ? steps.length - 1 : steps.findIndex((s) => s.u >= u)); return { k, t: Math.max(0, Math.min(1, (u - steps[k - 1].u) / (steps[k].u - steps[k - 1].u))) }; };
  const middle = (u: number) => { const { k, t } = at(u); return mix(steps[k - 1].mid, steps[k].mid, t); }, sides: V3[] = [];
  const offsets = points.map((p, i) => across(minus(p, middle(way[i])), along[at(way[i]).k]));
  steps.forEach((_, i) => sides.push(i ? unit(across(sides[i - 1], along[i])) : widest(offsets, along[0])));
  return { middle, width: Math.sqrt(offsets.reduce((s, d) => s + dot(d, d), 0) / offsets.length), side: (u: number) => { const { k, t } = at(u); return unit(mix(sides[k - 1], sides[k], t)); }, along: (u: number) => along[at(u).k] };
}

/** Haube und Dutt: U läuft vom Scheitel herab, V um den Kopf, beides auf einer Kugel mittlerer Größe. */
function cap({ points }: Piece): Chart {
  const mid = mean(points), radius = points.reduce((s, p) => s + Math.hypot(...minus(p, mid)), 0) / points.length, turn = 2 * Math.PI;
  return (corners) => {
    const around = corners.map((p) => Math.atan2(p[0] - mid[0], p[2] - mid[2]));
    return corners.flatMap((p, k) => {
      const d = minus(p, mid), step = around[k] - around[0];
      return [Math.acos(Math.max(-1, Math.min(1, d[1] / (Math.hypot(...d) || 1)))) * radius, (around[0] + step - turn * Math.round(step / turn)) * radius];
    });
  };
}

/** Ein Stück, das kürzer ist als so viele mittlere Breiten, ist keine Strähne. */
const SLENDER = 7;

function chartOf(corners: readonly V3[]): Chart {
  const piece = pieceOf(corners), start = farthest(distances(piece, 0)), way = distances(piece, start), length = way[farthest(way)], line = spine(piece, way, length);
  if (length < SLENDER * line.width) return cap(piece);
  return (triangle, normal) => {
    const at = triangle.map((p) => way[piece.id.get(p.join())!]), u = (at[0] + at[1] + at[2]) / 3, flat = Math.abs(dot(normal, line.side(u))) < Math.SQRT1_2;
    return triangle.flatMap((p, k) => { const side = line.side(at[k]); return [at[k], dot(minus(p, line.middle(at[k])), flat ? side : cross(line.along(at[k]), side))]; });
  };
}

/** Karte je Dreieck eines Haarteils. */
export function hairCharts(part: SourcePart): (triangle: number) => Chart {
  const pieces = piecesOf(part), corners = new Map<number, V3[]>();
  part.index.forEach((v, i) => { const piece = pieces[Math.floor(i / 3)]; (corners.get(piece) ?? corners.set(piece, []).get(piece)!).push(pointAt(part.position, v)); });
  const charts = new Map([...corners].map(([piece, list]) => [piece, chartOf(list)]));
  return (t) => charts.get(pieces[t])!;
}
