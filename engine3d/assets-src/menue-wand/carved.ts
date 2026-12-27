// Wand mit eingemeißeltem Namen: eine Tafel aus Schiefer mit Löchern in Form der Buchstaben, darin vergoldete Flanken. Metall zeigt nur, was
// sich in ihm spiegelt, und in einem dunklen Raum ist das nichts. Deshalb trägt das Gold sein Lampenlicht selbst, in festen Stufen.
import { ShapeUtils, Vector2, Vector3, type BufferGeometry } from "three";
import { inscription } from "../../tools/brand/inscription.mjs";
import { finish, type V3 } from "../kit/solid.ts";
import { LAMP, NAME, PLATE, SHADES, WALL } from "./plan.ts";

type Ring = readonly (readonly [number, number])[];
type Soup = { points: number[]; index: number[] };

const area = (r: Ring): number => r.reduce((sum, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]!; return sum + x * v - u * y; }, 0) / 2;
function inside([x, y]: readonly [number, number], r: Ring): boolean {
  let odd = false;
  r.forEach(([ax, ay], i) => { const [bx, by] = r[(i + 1) % r.length]!; if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) odd = !odd; });
  return odd;
}
/** Ebene Fläche mit Löchern bei z = 0 */
function sheet(into: Soup, edge: Ring, holes: readonly Ring[]): void {
  const flat = [edge, ...holes].map((r) => r.map(([x, y]) => new Vector2(x, y))), first = into.points.length / 3;
  for (const p of flat.flat()) into.points.push(p.x, p.y, 0);
  for (const face of ShapeUtils.triangulateShape(flat[0]!, flat.slice(1))) {
    const [a, b, c] = face.map((i) => flat.flat()[i]!) as [Vector2, Vector2, Vector2], turn = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    into.index.push(...(turn > 0 ? face : [face[0]!, face[2]!, face[1]!]).map((i) => i + first));
  }
}
/** Wie viel Lampenlicht eine Flanke fängt, 0 bis 1: Winkel zur Lampe und Abstand. Ihre Schräge fällt mit rund 45 Grad in den Stein. */
export function caught(at: V3, normal: V3): number {
  const [x, y, z] = [LAMP[0] - at[0], LAMP[1] - at[1], LAMP[2] - at[2]], far = Math.hypot(x, y, z), facing = Math.max(0, (normal[0] * x + normal[1] * y + normal[2] * z) / far);
  return Math.min(1, facing ** 1.5 * (1.25 / (1 + (far / 1.05) ** 2) + 0.18));
}
const rect = (left: number, low: number, right: number, high: number): Ring => [[left, low], [right, low], [right, high], [left, high]];

/** Drei Teile: Mauer mit einer Öffnung, darin die Schiefertafel mit dem Namen, und seine Flanken nach Helligkeit sortiert (`SHADES` Stufen) */
export function carved(): { wall: BufferGeometry; slate: BufferGeometry; gold: BufferGeometry[] } {
  const text = inscription("MEMENTO AURI"), k = NAME.width / text.width, at = ([x, y]: readonly number[]): [number, number] => [NAME.left + x! * k, NAME.base + y! * k];
  const rings = text.rings.map((r) => r.map(at)), outer = rings.filter((r) => area(r) > 0), counters = rings.filter((r) => area(r) < 0);
  const nested = (r: Ring) => counters.find((c) => inside(r[0]!, c)), wall: Soup = { points: [], index: [] }, slate: Soup = { points: [], index: [] };
  const gold = Array.from({ length: SHADES }, (): Soup => ({ points: [], index: [] })), w = WALL.width / 2, plate = rect(-PLATE.half, PLATE.low, PLATE.half, PLATE.high);
  sheet(wall, rect(-w, WALL.low, w, WALL.high), [plate]);
  sheet(slate, plate, outer.filter((r) => !nested(r)));
  for (const c of counters) sheet(slate, [...c].reverse(), outer.filter((r) => nested(r) === c));
  for (const f of text.flanks) flank(gold, f.map((p): V3 => [...at(p), -p[2] * k * NAME.cut]));
  return { wall: finish(wall), slate: finish(slate), gold: gold.map((g) => finish(g, { crease: 14 })) };
}
/** Legt eine Flanke in die Stufe, die ihrer Helligkeit entspricht */
function flank(shades: readonly Soup[], points: readonly V3[]): void {
  const flat = points.map(([x, y]) => new Vector2(x, y)), faces = ShapeUtils.triangulateShape(flat, []) as [number, number, number][], sum = new Vector3(), mid = new Vector3();
  const turned = faces.map(([a, b, c]) => {
    const [A, B, C] = [a, b, c].map((i) => new Vector3(...points[i]!)) as [Vector3, Vector3, Vector3], n = B.clone().sub(A).cross(C.clone().sub(A)), flip = n.z < 0;
    sum.add(flip ? n.negate() : n);
    return flip ? [a, c, b] : [a, b, c];
  });
  for (const p of points) mid.add(new Vector3(...p).divideScalar(points.length));
  const share = caught(mid.toArray(), sum.normalize().toArray()), into = shades[Math.min(shades.length - 1, Math.floor(share * shades.length))]!, first = into.points.length / 3;
  into.points.push(...points.flat());
  into.index.push(...turned.flat().map((i) => i + first));
}
