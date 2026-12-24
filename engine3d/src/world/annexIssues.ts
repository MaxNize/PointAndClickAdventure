// Prüft die Anbauten eines Raums (world3d, `annex`): Fläche außerhalb des Umrisses, Öffnung auf einer Wand, Ansicht innen.
// Dazu die Regel, dass eine Folgekamera nur in der Ansicht eines Anbaus hinter der Rückwand nachfährt.
import { distanceToSegment } from "@engine/core/geometry/polygon.ts";
import type { Point } from "@engine/core/schema/index.ts";
import { suggest, type Issue } from "./issues.ts";
import { DEFAULT_OUTLINE, insidePolygon, METERS_PER_UNIT, ringEdges } from "./roomShape.ts";
import type { Room3D } from "./schema.ts";

/** Abstand in Einheiten, bis zu dem ein Punkt auf einer Linie liegt */
export const ON = 0.5;

export const onEdge = (ring: readonly Point[], p: Point, q: Point) =>
  ring.some((a, i) => { const b = ring[(i + 1) % ring.length]!; return distanceToSegment(p, a, b) <= ON && distanceToSegment(q, a, b) <= ON; });
/** Zwei konvexe Flächen überlappen sich nicht, wenn eine Kante der einen die andere ganz draußen lässt. */
const apart = (a: readonly Point[], b: readonly Point[]) =>
  ringEdges(a).some(({ nx, ny, d }) => b.every(([x, y]) => (nx * x + ny * y - d) / Math.hypot(nx, ny) >= -ON));

export function annexIssues(room: Pick<Room3D, "annex" | "cameras" | "frame">, origins: ReadonlyMap<string, string>, base: string): Issue[] {
  const issues: Issue[] = [], outline = room.frame.outline ?? DEFAULT_OUTLINE, entries = Object.entries(room.annex ?? {});
  for (const [name, { area, height, opening: { from, to, h }, camera }] of entries) {
    const add = (code: string, key: string, message: string) => issues.push({ level: "error", code, file: base, path: `annex.${name}.${key}`, message });
    if (!apart(outline, area) && !apart(area, outline)) add("room3d.annex-area", "area", "überlappt den Raum, erwartet eine Fläche ganz außerhalb von „frame.outline“");
    for (const [other, o] of entries) if (other < name && !apart(o.area, area) && !apart(area, o.area)) add("room3d.annex-area", "area", `überlappt den Anbau „${other}“`);
    const width = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (width <= ON || !onEdge(outline, from, to)) add("room3d.annex-opening", "opening", "„from“ und „to“ sind zwei Punkte auf derselben Wand von „frame.outline“");
    else if (!onEdge(area, from, to)) add("room3d.annex-opening", "opening", "liegt nicht am Rand von „area“, dort käme niemand hindurch");
    if (h[0] >= h[1] || h[0] < 0 || h[1] > Math.min(height, room.frame.height)) add("room3d.annex-opening", "opening.h", `erwartet [unten, oben] in Metern zwischen 0 und ${Math.min(height, room.frame.height)}, gefunden [${h.join(", ")}]`);
    const view = room.cameras[camera];
    if (!view) add("room3d.annex-camera", "camera", `„${camera}“ steht nicht unter „cameras“. ${suggest(camera, Object.keys(room.cameras))}`);
    else if (camera === "standard") add("room3d.annex-camera", "camera", "„standard“ ist die Ansicht des Raums, der Anbau braucht eine eigene");
    else if (!insidePolygon(area, [view.position[0] / METERS_PER_UNIT, view.position[2] / METERS_PER_UNIT])) add("room3d.annex-camera", "camera", `die Kamera „${camera}“ steht außerhalb von „area“, zwischen ihr und Lio läge die Wand`);
  }
  const own = new Set(entries.map(([, a]) => a.camera));
  for (const [name, { follow }] of Object.entries(room.cameras)) if (follow?.ahead && follow.ahead.from <= 0 && !own.has(name))
    issues.push({ level: "error", code: "room3d.invalid", file: origins.get(`cameras.${name}`) ?? base, path: `cameras.${name}.follow.ahead.from`, message: `erwartet mehr als 0, gefunden ${follow.ahead.from}. Negativ geht nur in der Ansicht eines Anbaus` });
  return issues;
}
