// Die Spielfigur geht um andere Figuren herum. Um jede, die im Weg steht, bekommt die begehbare Fläche ein Loch, und der Weg führt daran
// vorbei wie an einem Tisch. Reine Rechnung im Grundriss.
import { closestWalkablePoint } from "@engine/core/geometry/closestPoint.ts";
import { cross, distance, distanceToSegment, isInWalkable, type Point, type Walkable } from "@engine/core/geometry/polygon.ts";
import { concaveCorners, isSegmentWalkable } from "@engine/core/pathfinding/visibility.ts";
import { METERS_PER_UNIT } from "./roomFrame.ts";

/** Abstand (m) von Mitte zu Mitte: Röcke, Ellbogen und was jemand in der Hand hält berühren sich nicht. Der Körper schneidet Ecken etwas ab, gemessen sind es mindestens 0,75. */
const BERTH = 0.8;
/** Ist es neben jemandem zu eng, geht sie so viel näher vorbei (Anteil), statt gar nicht anzukommen oder weit außen herum zu laufen. */
const SHARES = [1, 0.9, 0.8, 0.7, 0.55, 0.4];
/** Steht sie beim Losgehen so nah (m) bei jemandem, holt sie um diesen Anteil weiter aus: Bis sie sich umgewendet hat, ist der Kern voraus, und der Körper kürzt den Bogen ab. */
const BESIDE = 1.1, WIDER = 1.25;
/** So viel länger (m) darf der Weg um eine Figur herum höchstens werden */
const MOST_EXTRA = 2;
/** Ecken eines Lochs. Der Körper läuft sie rund (follow.ts). */
const CORNERS = 16;
/** Spielraum in Einheiten des Grundrisses, damit Anfang und Ziel sicher neben dem Loch liegen */
const SLACK = 0.01;

const units = (m: number) => m / METERS_PER_UNIT, FULL = units(BERTH);
const lengthOf = (path: readonly Point[]) => path.slice(1).reduce((sum, p, i) => sum + distance(path[i]!, p), 0);
/** Kleinster Abstand eines Wegs zu einem Punkt */
const passing = (path: readonly Point[], p: Point) => Math.min(distance(path[0]!, p), ...path.slice(1).map((b, i) => distanceToSegment(p, path[i]!, b)));
const circle = ([x, y]: Point, radius: number, count: number) => Array.from({ length: count }, (_, i): Point => { const a = (i / count) * 2 * Math.PI; return [x + radius * Math.cos(a), y + radius * Math.sin(a)]; });

/** Kürzeste Kette von Knoten 0 nach 1. `closed`: Paare, zwischen denen es nicht geht */
function chain(nodes: readonly Point[], closed: ReadonlySet<number>): number[] | undefined {
  const n = nodes.length, cost = nodes.map((_, i) => (i ? Infinity : 0)), before = nodes.map(() => 0), open = new Set(nodes.keys());
  const next = () => { let at = 1; for (const i of open) if (cost[i]! < cost[at]!) at = i; return at; };
  for (let at = next(); at !== 1; at = next()) {
    open.delete(at);
    for (const i of open) {
      const sum = cost[at]! + distance(nodes[at]!, nodes[i]!);
      if (sum < cost[i]! && !closed.has(Math.min(at, i) * n + Math.max(at, i))) { cost[i] = sum; before[i] = at; }
    }
  }
  if (cost[1] === Infinity) return undefined;
  const back = [1];
  while (back[0]) back.unshift(before[back[0]]!);
  return back;
}

/**
 * Kürzester Weg wie `findPath` im Kern, höchstens `most` lang. Er prüft nur die Strecken, die der bisher kürzeste Weg wirklich
 * benutzt, und sucht neu, wenn eine nicht frei ist. Mit den Ecken der Löcher dauerte die Suche des Kerns sonst 30 ms je Klick.
 */
function shortest(floor: Walkable, start: Point, goal: Point, most = Infinity): Point[] | undefined {
  const nodes = [start, goal, ...concaveCorners(floor).filter((p) => isInWalkable(floor, p) && distance(start, p) + distance(p, goal) <= most)], closed = new Set<number>(), free = new Set<number>();
  for (;;) {
    const found = chain(nodes, closed), path = found?.map((i) => nodes[i]!);
    if (!path || lengthOf(path) > most) return undefined;
    const blocked = found!.slice(1).filter((b, i) => {
      const a = found![i]!, pair = Math.min(a, b) * nodes.length + Math.max(a, b);
      if (free.has(pair)) return false;
      const clear = isSegmentWalkable(floor, nodes[a]!, nodes[b]!);
      (clear ? free : closed).add(pair);
      return !clear;
    });
    if (!blocked.length) return path;
  }
}

/** Schneidet von einem Vieleck ab, was von `centre` aus weiter als bis `edge` reicht. */
function cutAt(ring: readonly Point[], centre: Point, edge: Point): Point[] {
  const far = distance(centre, edge), [nx, ny] = [(edge[0] - centre[0]) / far, (edge[1] - centre[1]) / far];
  const over = ([x, y]: Point) => (x - centre[0]) * nx + (y - centre[1]) * ny - (far - SLACK);
  return ring.flatMap((b, i) => {
    const a = ring.at(i - 1)!, [u, v] = [over(a), over(b)], k = u / (u - v), corner: Point[] = u > 0 !== v > 0 ? [[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]] : [];
    return v > 0 ? corner : [...corner, b];
  });
}

/** Loch um eine Figur. Liegen Anfang oder Ziel näher, etwa im Gespräch, ist es dort gerade abgeschnitten: Sie tritt erst zur Seite. */
function holeAround(figure: Point, radius: number, ends: readonly Point[]): Point[] {
  const outer = radius / Math.cos(Math.PI / CORNERS);
  return ends.reduce<Point[]>((left, end) => (distance(figure, end) < outer ? cutAt(left, figure, end) : left), circle(figure, outer, CORNERS));
}

type Way = { floor: Walkable; path: Point[] };
/** Derselbe Weg, nur um diese Figur herum: mit vollem Abstand oder so viel, wie Platz ist. Ist gar keiner, bleibt er. */
function past({ floor, path }: Way, figure: Point): Way {
  const start = path[0]!, goal = path.at(-1)!, most = lengthOf(path) + units(MOST_EXTRA);
  for (const share of distance(figure, start) < units(BESIDE) ? [WIDER, ...SHARES] : SHARES) {
    const next = { ...floor, holes: [...(floor.holes ?? []), holeAround(figure, FULL * share, [start, goal])] }, found = shortest(next, start, goal, most);
    if (found) return { floor: next, path: found };
  }
  return { floor, path };
}

/** Weg um die Figuren herum. Käme der kürzeste Weg niemandem zu nahe oder gibt es keinen, ist es `undefined`: Dann gilt der gewöhnliche. */
export function pathAround(walkable: Walkable, start: Point, goal: Point, figures: readonly Point[]): Point[] | undefined {
  /** So weit steht jemand vom Anfang und vom Ziel weg. Wer genau dort steht, lässt sich nicht umgehen. */
  const room = (f: Point) => Math.min(distance(f, start), distance(f, goal)), left = new Set(figures.filter((f) => room(f) > 1));
  const path = left.size && isInWalkable(walkable, start) && isInWalkable(walkable, goal) ? shortest(walkable, start, goal) : undefined;
  if (!path) return undefined;
  let way: Way = { floor: walkable, path };
  const next = () => [...left].find((f) => passing(way.path, f) < Math.min(FULL, room(f)) - 2 * SLACK);
  for (let near = next(); near; near = next()) { left.delete(near); way = past(way, near); }
  return way.floor === walkable ? undefined : way.path;
}

/** Wo sie nach einem Klick auf den Boden stehen bleibt: so nah am Klick, wie es der Abstand zu den Figuren erlaubt */
export function standAround(walkable: Walkable, start: Point, click: Point, figures: readonly Point[]): Point {
  const wanted = closestWalkablePoint(walkable, click), free = (p: Point) => figures.every((f) => distance(f, p) > FULL - SLACK);
  if (free(wanted)) return wanted;
  const rim = figures.filter((f) => distance(f, wanted) <= FULL).flatMap((f) => circle(f, FULL, 4 * CORNERS));
  const spots = rim.filter((p) => isInWalkable(walkable, p) && free(p)).sort((a, b) => distance(a, wanted) - distance(b, wanted));
  return spots.find((p) => shortest(walkable, start, p)) ?? wanted;
}

/**
 * Schmaler Streifen, in dem genau dieser Weg der kürzeste ist: So geht ihn auch der Kern. Er knickt nur an seinen eigenen Punkten, an der
 * Innenseite jeder Biegung liegt der Rand genau darauf. Kein Punkt des Wegs verlässt dadurch die begehbare Fläche.
 */
export function stripAlong(path: readonly Point[], width = 1): Walkable {
  const sides = path.map((p, i): [left: Point, right: Point] => {
    const a = path[i - 1] ?? p, b = path[i + 1] ?? p, unit = (q: Point, r: Point): Point => { const d = distance(q, r) || 1; return [(r[0] - q[0]) / d, (r[1] - q[1]) / d]; };
    const [u, v] = [unit(a, p), unit(p, b)], along = unit([0, 0], [u[0] + v[0], u[1] + v[1]]), aside = (s: number): Point => [p[0] - along[1] * s, p[1] + along[0] * s];
    return cross(a, p, b) > 0 ? [p, aside(-width)] : [aside(width), p];
  });
  return { outer: [...sides.map(([left]) => left), ...sides.map(([, right]) => right).reverse()] };
}
