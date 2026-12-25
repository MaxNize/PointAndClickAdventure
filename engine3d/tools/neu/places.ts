// Freie Plätze in einem vorhandenen Raum: wo eine Figur stehen kann und wo eine Tür in die Wand passt.
import type { Point, Room } from "@engine/core/schema/index.ts";
import { createRoomFrame } from "../../src/world/roomFrame.ts";
import { DEFAULT_OUTLINE, insidePolygon, wallsOf } from "../../src/world/roomShape.ts";
import type { Room3D } from "../../src/world/schema.ts";

type Frame = Room3D["frame"];
export type Side = "back" | "left" | "right";
/** `at`: Mitte der Tür in der Wandfläche, Einheiten. `stand`: nächster begehbarer Punkt davor */
export type DoorPlace = { side: Side; at: Point; stand: Point };

const STEP = 10, dist = ([a, b]: Point, [c, d]: Point) => Math.hypot(a - c, b - d);
/** So weit bleibt ein Standplatz vom Rand der begehbaren Fläche weg, der Vertrag verlangt 10 Einheiten. */
const CLEAR = 15;

/** Abstand eines Punkts zu einer Strecke */
function toSegment(p: Point, a: Point, b: Point): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return dist(p, [a[0] + t * dx, a[1] + t * dy]);
}

/** Punkte im Raster, auf denen eine Figur stehen kann */
export function standPoints({ outer, holes = [] }: Room["walkable"]): Point[] {
  const rings = [outer, ...holes], xs = outer.map((p) => p[0]), ys = outer.map((p) => p[1]), out: Point[] = [];
  const free = (p: Point) => insidePolygon(outer, p) && !holes.some((h) => insidePolygon(h, p)) && rings.every((r) => r.every((a, i) => toSegment(p, a, r[(i + 1) % r.length]!) >= CLEAR));
  for (let x = Math.ceil(Math.min(...xs) / STEP) * STEP; x < Math.max(...xs); x += STEP) for (let y = Math.ceil(Math.min(...ys) / STEP) * STEP; y < Math.max(...ys); y += STEP) if (free([x, y])) out.push([x, y]);
  return out;
}

export const nearest = (points: readonly Point[], to: Point): Point | undefined => points.reduce<Point | undefined>((best, p) => (best && dist(best, to) <= dist(p, to) ? best : p), undefined);

/** So viel Abstand genügt, dann zählt die Nähe zur Mitte. Sonst landete alles in der vordersten Ecke. */
const ROOMY = 180;

/** Platz für etwas Neues: frei von allem, was schon da ist, nah der Mitte, und ein Standplatz daneben. */
export function freeSpot(def: Room, assets: Room3D["assets"], reach: number): { at: Point; walkTo: Point } | undefined {
  const points = standPoints(def.walkable), taken: Point[] = [
    ...assets.map((a) => a.at ?? [0, 0] as Point), ...Object.values(def.spawns).map((s): Point => [s.x, s.y]), ...Object.values(def.hotspots ?? {}).map((h): Point => [h.walkTo.x, h.walkTo.y]),
    ...[...(def.items ?? []), ...(def.characters ?? [])].map((c): Point => [c.x, c.y])];
  const [xs, ys] = [0, 1].map((i) => points.map((p) => p[i]!)) as [number[], number[]], middle: Point = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const gap = (p: Point) => Math.min(ROOMY, ...taken.map((t) => dist(t, p))), most = Math.max(...points.map(gap));
  const at = nearest(points.filter((p) => gap(p) === most), middle);
  const walkTo = at && nearest(points.filter((p) => dist(p, at) >= reach), at);
  return at && walkTo && { at, walkTo };
}

/** Wand, zu der eine Tür passt. Vorn steht die Kamera, dort sähe man die Tür nicht. */
function sideOf([a, b]: [Point, Point], { outline }: Frame): Side | undefined {
  const ring = outline ?? DEFAULT_OUTLINE, xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
  if (a[1] === b[1] && a[1] === Math.min(...ys)) return "back";
  if (a[0] === b[0] && a[0] === Math.min(...xs)) return "left";
  return a[0] === b[0] && a[0] === Math.max(...xs) ? "right" : undefined;
}

/** So weit bleibt die Mitte der Tür mindestens von Ecken und Möbeln weg (Öffnung 110 breit je Seite). */
const MIN_GAP = 130, ENOUGH = 300, NEAR_WALL = 200, MAX_WALK = 400;
const INTO: Record<Side, Point> = { back: [0, 60], left: [60, 0], right: [-60, 0] };

/** Plätze für eine Tür, der freieste zuerst */
export function doorPlaces({ frame, assets }: Room3D, def: Room): DoorPlace[] {
  const points = standPoints(def.walkable), floor = createRoomFrame(frame), things = assets.filter((a) => !a.id.endsWith("-huelle")).map((a) => a.at ?? [0, 0] as Point), found: (DoorPlace & { gap: number })[] = [];
  for (const [a, b] of wallsOf(frame)) {
    const side = sideOf([a, b], frame), long = dist(a, b), near = things.filter((t) => toSegment(t, a, b) < NEAR_WALL);
    if (!side) continue;
    for (let s = MIN_GAP; s <= long - MIN_GAP; s += STEP) {
      const at: Point = [Math.round(a[0] + ((b[0] - a[0]) * s) / long), Math.round(a[1] + ((b[1] - a[1]) * s) / long)], inside: Point = [at[0] + INTO[side][0], at[1] + INTO[side][1]];
      const gap = Math.min(ENOUGH, s, long - s, ...near.map((t) => dist(t, at))), stand = nearest(points, inside);
      if (gap >= MIN_GAP && floor.floorAt(inside) === 0 && stand && dist(stand, inside) <= MAX_WALK) found.push({ side, at, stand, gap });
    }
  }
  return found.sort((a, b) => b.gap - a.gap).map(({ side, at, stand }) => ({ side, at, stand }));
}
