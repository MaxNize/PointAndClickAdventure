// Form eines Raums im Grundriss: Umriss und Bodenhöhe (world3d, `frame.outline` und `frame.floor`). Reine Rechnung in
// Einheiten der Engine, Höhen in Metern. Ohne Angaben ist ein Raum ein Rechteck von 1920 × 1080 mit Boden auf 0.
import type { Point } from "@engine/core/schema/index.ts";
import type { Annex, FloorArea, Room3D } from "./schema.ts";

export const METERS_PER_UNIT = 0.005;

export const DEFAULT_OUTLINE: readonly Point[] = [[0, 0], [1920, 0], [1920, 1080], [0, 1080]];

export function insidePolygon(ring: readonly Point[], [x, y]: Point): boolean {
  let inside = false;
  ring.forEach(([x1, y1], i) => {
    const [x2, y2] = ring[(i + 1) % ring.length]!;
    if ((y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside;
  });
  return inside;
}

export type Annexes = Readonly<Record<string, Annex>>;

/** Name des Anbaus, in dem der Punkt liegt. Ohne Anbau und im Raum selbst `undefined`. */
export function annexAt(annex: Annexes | undefined, p: Point): string | undefined {
  for (const name in annex) if (insidePolygon(annex[name]!.area, p)) return name;
  return undefined;
}

/** Bodenhöhe in Metern. Die erste passende Fläche gilt, eine Rampe endet an ihren beiden Rändern, ohne Fläche ist der Boden auf 0. */
export function floorHeight(floor: readonly FloorArea[] | undefined, p: Point): number {
  const f = floor?.find((a) => a.area === undefined || insidePolygon(a.area, p));
  if (!f) return 0;
  if (f.h !== undefined) return f.h;
  const t = Math.min(1, Math.max(0, (p[1] - f.from!.y) / (f.to!.y - f.from!.y)));
  return f.from!.h + (f.to!.h - f.from!.h) * t;
}

/** Was die Form eines Raums ausmacht: `frame` aus base.json */
export type RoomShape = { outline?: readonly Point[] | undefined; height: number; open?: Room3D["frame"]["open"] };

/** Wände eines Raums als Strecken: jede Kante des Umrisses, in einem offenen Raum nur die genannten */
export function wallsOf({ outline: ring = DEFAULT_OUTLINE, open }: Omit<RoomShape, "height">): [Point, Point][] {
  return open ? open.walls.map(({ from, to }) => [from, to]) : ring.map((a, i) => [a, ring[(i + 1) % ring.length]!]);
}

/** So hoch reicht ein Raum für Klicks und Spiegelung. Ein offener hat keine Decke, seine `height` gilt nur für die Wände. */
export const clearHeight = ({ height, open }: RoomShape) => (open ? Infinity : height);

/** Kanten eines konvexen Umrisses als Halbebenen: innen ist `nx·x + ny·y ≤ d`. */
export const outlineEdges = (frame: Pick<Room3D["frame"], "outline">) => ringEdges(frame.outline ?? DEFAULT_OUTLINE);

export function ringEdges(ring: readonly Point[]): { nx: number; ny: number; d: number }[] {
  const sign = Math.sign(signedArea(ring));
  return ring.map(([x1, y1], i) => {
    const [x2, y2] = ring[(i + 1) % ring.length]!, nx = sign * (y2 - y1), ny = -sign * (x2 - x1);
    return { nx, ny, d: nx * x1 + ny * y1 };
  });
}

export const signedArea = (ring: readonly Point[]) =>
  ring.reduce((s, [x, y], i) => s + x * ring[(i + 1) % ring.length]![1] - ring[(i + 1) % ring.length]![0] * y, 0) / 2;

/** Dreht der Ring überall in dieselbe Richtung? Punkte auf einer Geraden sind erlaubt. */
export function isConvex(ring: readonly Point[]): boolean {
  const turns = ring.map(([x1, y1], i) => {
    const [x2, y2] = ring[(i + 1) % ring.length]!, [x3, y3] = ring[(i + 2) % ring.length]!;
    return (x2 - x1) * (y3 - y2) - (y2 - y1) * (x3 - x2);
  });
  return signedArea(ring) !== 0 && (turns.every((t) => t >= 0) || turns.every((t) => t <= 0));
}
