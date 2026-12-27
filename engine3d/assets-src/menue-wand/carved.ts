// Wand mit eingemeißeltem Namen: eine Steinfläche mit Löchern in Form der Buchstaben, darin vergoldete Flanken.
import { ShapeUtils, Vector2, type BufferGeometry } from "three";
import { inscription } from "../../tools/brand/inscription.mjs";
import { finish } from "../kit/solid.ts";
import { NAME, WALL } from "./plan.ts";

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
export function carved(): { stone: BufferGeometry; gold: BufferGeometry } {
  const text = inscription("MEMENTO AURI"), k = NAME.width / text.width, at = ([x, y]: readonly number[]): [number, number] => [NAME.left + x! * k, NAME.base + y! * k];
  const rings = text.rings.map((r) => r.map(at)), outer = rings.filter((r) => area(r) > 0), counters = rings.filter((r) => area(r) < 0);
  const nested = (r: Ring) => counters.find((c) => inside(r[0]!, c)), stone: Soup = { points: [], index: [] }, gold: Soup = { points: [], index: [] };
  const w = WALL.width / 2;
  sheet(stone, [[-w, WALL.low], [w, WALL.low], [w, WALL.high], [-w, WALL.high]], outer.filter((r) => !nested(r)));
  for (const c of counters) sheet(stone, [...c].reverse(), outer.filter((r) => nested(r) === c));
  for (const f of text.flanks) {
    const first = gold.points.length / 3, flat = f.map(at).map(([x, y]) => new Vector2(x, y));
    f.forEach((p, i) => gold.points.push(flat[i]!.x, flat[i]!.y, -p[2] * k * NAME.cut));
    for (const [a, b, c] of ShapeUtils.triangulateShape(flat, []) as [number, number, number][]) {
      const turn = (flat[b]!.x - flat[a]!.x) * (flat[c]!.y - flat[a]!.y) - (flat[c]!.x - flat[a]!.x) * (flat[b]!.y - flat[a]!.y);
      gold.index.push(...(turn > 0 ? [a, b, c] : [a, c, b]).map((i) => i + first));
    }
  }
  return { stone: finish(stone), gold: finish(gold, { crease: 14 }) };
}
