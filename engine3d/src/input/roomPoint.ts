// Wo ein Klick den Raum trifft: Boden mit Stufen und Rampen, Wände entlang des Umrisses, Decke. Reine Rechnung in den
// Achsen des Raums. Ein Treffer an Wand oder Decke fällt auf den Boden darunter.
import { Vector3, type Ray } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import type { RoomFrame } from "../world/roomFrame.ts";
import { annexAt, ringEdges, type Annexes } from "../world/roomShape.ts";
import type { Annex } from "../world/schema.ts";

export type RoomPoint = { point: Point; world: Vector3 };

/** Schrittweite entlang des Strahls. Die Stelle selbst wird danach eingegabelt. */
const STEP = 0.04;

/**
 * `height`: Raumhöhe in Metern. Der erste Punkt zählt, an dem der Strahl unter den Boden gerät, sonst der, an dem er den
 * Raum an Wand oder Decke verlässt. Geht er am Raum vorbei, zählt der Boden in der Verlängerung, der Kern sucht dann den
 * nächsten begehbaren Punkt. Mit `annex` geht der Strahl durch dessen Öffnung weiter, in beide Richtungen, und endet dort an
 * Boden, Rand oder Höhe des Anbaus.
 */
export function roomPoint(ray: Ray, frame: RoomFrame, height: number, annex?: Annexes): RoomPoint | undefined {
  const at = (t: number) => ray.at(t, new Vector3());
  const base = frame.toWorld([0, 0], 0).y;
  const below = (t: number) => { const v = at(t); return v.y - base < frame.floorAt(frame.toPlan(v)); };
  const hit = (t: number): RoomPoint => { const world = at(t); return { point: frame.toPlan(world), world }; };

  /** Bis `far`, oder vorher am Boden (`stopped`) oder unter der Decke bei `ceiling` */
  const march = (from: number, far: number, ceiling: number): { t: number; stopped: boolean } => {
    const top = ray.direction.y > 1e-9 ? (base + ceiling - ray.origin.y) / ray.direction.y : Infinity, end = Math.min(far, top);
    for (let t = from; t < end;) {
      const next = Math.min(t + STEP, end);
      if (below(next)) return { t: bisect(t, next, below), stopped: true };
      t = next;
    }
    return { t: end, stopped: end < far };
  };
  const opens = (a: Annex, t: number) => { const v = at(t); return inOpening(a.opening, frame.toPlan(v), v.y - base); };

  const from = annexAt(annex, frame.toPlan(ray.origin));
  if (from !== undefined) {
    const own = annex![from]!, out = march(0, crossing(ray, ringEdges(own.area), frame)[1], own.height);
    return hit(out.stopped || !opens(own, out.t) ? out.t : march(out.t, crossing(ray, frame.edges, frame)[1], height).t);
  }
  const [near, far] = crossing(ray, frame.edges, frame), inside = near <= far;
  if (!inside || below(near) || at(near).y > base + height) {
    const level = base + (inside ? frame.floorAt(frame.toPlan(at(near))) : 0), { origin, direction } = ray;
    const t = (level - origin.y) / direction.y;
    return Number.isFinite(t) && t > 0 && (!inside || at(near).y <= base + height) ? hit(t) : undefined;
  }
  const out = march(near, far, height), next = out.stopped ? undefined : Object.values(annex ?? {}).find((a) => opens(a, out.t));
  return hit(next ? march(out.t, crossing(ray, ringEdges(next.area), frame)[1], next.height).t : out.t);
}

/** Liegt ein Punkt der Wand (Grundriss und Höhe in Metern) in der Öffnung? */
function inOpening({ from, to, h }: Annex["opening"], p: Point, y: number): boolean {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]], s = ((p[0] - from[0]) * dx + (p[1] - from[1]) * dy) / (dx * dx + dy * dy);
  return s >= 0 && s <= 1 && y >= h[0] && y <= h[1];
}

/** Sieht man von `a` nach `b`, ohne durch die Wand zwischen Raum und Anbau zu schauen? Beide in der Welt. Ohne Anbau immer ja. */
export function reachable(a: Vector3, b: Vector3, frame: RoomFrame, annex?: Annexes): boolean {
  if (!annex) return true;
  const p = frame.toPlan(a), q = frame.toPlan(b), base = frame.toWorld([0, 0], 0).y, [start, end] = [annexAt(annex, p), annexAt(annex, q)];
  if (start === end) return true;
  return [start, end].every((name) => {
    if (name === undefined) return true;
    const { opening } = annex[name]!, [nx, ny] = [opening.to[1] - opening.from[1], opening.from[0] - opening.to[0]];
    const side = ([x, y]: Point) => nx * (x - opening.from[0]) + ny * (y - opening.from[1]), t = side(p) / (side(p) - side(q));
    return inOpening(opening, [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], a.y + (b.y - a.y) * t - base);
  });
}

/** Strecke des Strahls über einer konvexen Fläche mit diesen Kanten. Leer (Anfang hinter Ende), wenn er sie nie berührt. */
function crossing(ray: Ray, edges: RoomFrame["edges"], frame: RoomFrame): [near: number, far: number] {
  const [x0, y0] = frame.toPlan(ray.origin), [x1, y1] = frame.toPlan(ray.at(1, new Vector3())), [dx, dy] = [x1 - x0, y1 - y0];
  let near = 0, far = Infinity;
  for (const { nx, ny, d } of edges) {
    const gap = d - nx * x0 - ny * y0, speed = nx * dx + ny * dy;
    if (Math.abs(speed) < 1e-9) { if (gap < 0) return [1, 0]; }
    else if (speed > 0) far = Math.min(far, gap / speed);
    else near = Math.max(near, gap / speed);
  }
  // Senkrecht nach oben oder unten gibt es keine Wand, dann begrenzt der Boden oder die Decke.
  return [near, Number.isFinite(far) ? far : near + 100];
}

/** Übergang von nicht unter dem Boden (`lo`) zu darunter (`hi`) */
function bisect(lo: number, hi: number, below: (t: number) => boolean): number {
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (below(mid)) hi = mid; else lo = mid;
  }
  return lo;
}
