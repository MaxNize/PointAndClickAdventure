// Zutaten zum Stoff: Fransen, gedrehte Kordel, Quaste und Bogenbehang (Schabracke). Alles Geometrie ohne Material.
import { CatmullRomCurve3, Vector3, type BufferGeometry } from "three";
import { cloth } from "./cloth.ts";
import { noise, rng } from "./paint.ts";
import { colorOf, finish, merge, type Soup, type V3 } from "./solid.ts";
import type { KitExtension } from "./types.ts";

export type FringeOptions = {
  length: number; /** Dicke einer Schnur. */ width?: number;
  /** Waagerechte Richtung nach außen, fest oder je Punkt des Wegs. */ out?: V3 | ((index: number) => V3);
  /** Höhe des Bodens: Was länger ist, legt sich dort nach außen. */ floor?: number;
  seed?: string;
};

/** Fransen entlang einer Kante: ein gezacktes Band, je Schnur ein Grat. 4 Dreiecke je Schnur, die Rückseite ist glatt. */
export function fringe(edge: readonly V3[], { length, width = 0.009, out = [0, 0, 1], floor, seed = "" }: FringeOptions): BufferGeometry {
  const random = rng(`fringe/${seed}`), lengths = [0], points = edge.map((p) => new Vector3(...p)), dir = (i: number) => new Vector3(...(typeof out === "function" ? out(i) : out));
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const total = lengths[lengths.length - 1], count = Math.max(2, Math.round(total / width)), columns: { top: Vector3; low: Vector3; away: Vector3; ridge: boolean }[] = [];
  for (let c = 0, i = 1; c <= count * 2; c++) {
    const at = (c / (count * 2)) * total, ridge = c % 2 === 1;
    while (i < points.length - 1 && lengths[i] < at) i++;
    const f = (at - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1), root = points[i - 1].clone().lerp(points[i], f), away = dir(i - 1).lerp(dir(i), f), flat = away.clone().setY(0).normalize();
    // Grate stehen vor und hängen tiefer, dazwischen reißt der Rand ein. Seitlich höchstens 0,35 Breiten, sonst kreuzen sich Schnüre.
    const own = length * (ridge ? 0.94 + 0.12 * random() : 0.8), drop = floor === undefined ? own : Math.min(own, root.y - floor - 0.003), reach = Math.sqrt(Math.max(0, own * own - drop * drop)), depth = ridge ? width * 0.32 : -width * 0.32;
    const low = root.clone().addScaledVector(away, reach).addScaledVector(flat, depth);
    if (ridge) low.addScaledVector(points[i].clone().sub(points[i - 1]).normalize(), (random() - 0.5) * width * 0.7);
    low.y -= drop;
    columns.push({ top: root.clone().addScaledVector(flat, depth), low, away: flat, ridge });
  }
  const soup: Soup = { points: [], index: [] }, quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3, toward: Vector3) => {
    const at = soup.points.length / 3, faces = b.clone().sub(a).cross(c.clone().sub(a)).dot(toward) > 0;
    for (const p of [a, b, c, d]) soup.points.push(p.x, p.y, p.z);
    soup.index.push(...(faces ? [at, at + 1, at + 2, at, at + 2, at + 3] : [at, at + 2, at + 1, at, at + 3, at + 2]));
  };
  for (let c = 1; c < columns.length; c++) { const l = columns[c - 1], r = columns[c]; quad(l.low, r.low, r.top, l.top, l.away); }
  for (let c = 0; c < columns.length - 1; c += 8) { const l = columns[c], r = columns[Math.min(columns.length - 1, c + 8)], back = l.away.clone().negate(); quad(l.low, r.low, r.top, l.top, back); }
  const g = finish(soup, { crease: 12 }), tone = colorOf(g).array, position = g.attributes.position, seen = new Set(columns.filter((c) => c.ridge).flatMap((c) => [c.top, c.low]).map((p) => p.toArray().map((v) => Math.round(v * 1e5)).join()));
  for (let i = 0; i < position.count; i++) { const ridge = seen.has([position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e5)).join()); tone[i * 4 + 3] = ridge ? 150 : 70; if (!ridge) tone[i * 4 + 2] = 90; }
  g.userData.painted = true;
  return g;
}

export type CordOptions = { radius?: number; /** Länge einer Umdrehung als Vielfaches des Radius. */ lay?: number; closed?: boolean; /** Teile je Umdrehung. */ steps?: number };

/** Gedrehte Kordel aus drei Strängen, weich durch die Punkte gelegt. */
export function cord(path: readonly V3[], { radius = 0.01, lay = 9, closed = false, steps = 6 }: CordOptions = {}): BufferGeometry {
  const curve = new CatmullRomCurve3(path.map((p) => new Vector3(...p)), closed, "centripetal"), length = curve.getLength(), turns = Math.max(1, Math.round(length / (radius * lay))), rows = turns * steps, { tangents, normals, binormals } = curve.computeFrenetFrames(rows, closed);
  const soup: Soup = { points: [], index: [], uv: [] }, sides = 9, count = closed ? rows : rows + 1, local: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const c = curve.getPointAt(i / rows), turn = (i / rows) * turns * Math.PI * 2;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2, r = radius * (k % 3 === 1 ? 1 : k % 3 === 0 ? 0.62 : 0.94), p = c.clone().addScaledVector(normals[i], Math.cos(a + turn) * r).addScaledVector(binormals[i], Math.sin(a + turn) * r);
      soup.points.push(p.x, p.y, p.z); local.push([(i / rows) * length, (k / sides) * radius * 6]);
    }
  }
  for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) {
    const a = i * sides + k, b = i * sides + ((k + 1) % sides), n = ((i + 1) % count) * sides;
    for (const v of [a, b, n + k, b, n + ((k + 1) % sides), n + k]) { soup.index.push(v); soup.uv!.push(...local[v]); }
  }
  if (!closed) for (const [ring, end] of [[0, 0], [rows, 1]] as const) {
    const c = curve.getPointAt(end).addScaledVector(tangents[ring], end ? radius * 0.5 : -radius * 0.5), tip = soup.points.length / 3, at = ring * sides;
    soup.points.push(c.x, c.y, c.z); local.push([0, 0]);
    for (let k = 0; k < sides; k++) for (const v of end ? [at + k, at + ((k + 1) % sides), tip] : [at + ((k + 1) % sides), at + k, tip]) { soup.index.push(v); soup.uv!.push(...local[v]); }
  }
  return finish(soup, { crease: 60 });
}

/** Quaste, hängt vom Ursprung nach unten: Kopf, Hals, Schnüre. Rund 370 Dreiecke bei 20 Schnüren. */
export function tassel({ length = 0.16, radius = 0.024, strands = 20, seed = "" }: { length?: number; radius?: number; strands?: number; seed?: string } = {}): BufferGeometry {
  const lines: [number, number][] = [[0.12, 0], [0.55, -0.04], [0.95, -0.14], [0.9, -0.24], [0.5, -0.31], [0.62, -0.345], [0.62, -0.375], [0.5, -0.4], [0.78, -0.46], [0.3, -0.5]], soup: Soup = { points: [], index: [] }, sides = 12;
  lines.forEach(([r, y], j) => { for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2, groove = j > 0 && j < 4 ? 1 - 0.07 * (k % 2) : 1; soup.points.push(Math.sin(a) * r * radius * groove, y * length, Math.cos(a) * r * radius * groove); } });
  for (let j = 0; j < lines.length - 1; j++) for (let k = 0; k < sides; k++) { const a = j * sides + k, b = j * sides + ((k + 1) % sides); soup.index.push(a, a + sides, b, b, a + sides, b + sides); }
  for (let k = 1; k < sides - 1; k++) soup.index.push(0, k, k + 1);
  const head = finish(soup, { crease: 50 });
  const skirt = [0.8, 0.45].map((r, layer) => { const n = layer ? Math.round(strands * 0.6) : strands, circle = Array.from({ length: n * 2 + 1 }, (_, i): V3 => { const a = (i / (n * 2)) * Math.PI * 2; return [Math.sin(a) * radius * r, -0.44 * length, Math.cos(a) * radius * r]; }); return fringe(circle, { length: length * 0.56, width: (radius * r * Math.PI * 2) / n, out: (i) => { const a = (i / (n * 2)) * Math.PI * 2; return [Math.sin(a), 0, Math.cos(a)]; }, seed: `${seed}${layer}` }); });
  return merge(head, ...skirt);
}

export type SwagSpec = {
  width: number; /** Höhe an den Enden und in der Mitte. */ height: number; drop: number;
  /** Wie weit der Bogen vorsteht, und wie viele Falten er wirft. */ bulge?: number; folds?: number;
  segments?: number; /** Länge der Fransen, 0 = keine. */ fringe?: number; /** Grundton des Stoffs wie bei `drape`. */ tone?: number; seed?: string;
};
/** Ein Bogen einer Schabracke. Oberkante mittig im Ursprung, der Rücken liegt bei z = 0. Gibt Stoff und Borte getrennt zurück. */
export function swag({ width, height, drop, bulge = 0.07, folds = 3, segments = 14, fringe: tassels = 0.05, tone = 0, seed = "" }: SwagSpec): { cloth: BufferGeometry; trim: BufferGeometry } {
  const s = Math.floor(rng(`swag/${seed}`)() * 60000), rows = folds * 4 + 1;
  const at = (u: number, v: number): V3 => {
    const x = u * 2 - 1, belly = Math.max(0, 1 - x * x), deep = height + (drop - height) * belly, wave = Math.cos(Math.PI * 2 * folds * (v ** 1.15) + 0.6 * (noise(u * 3, v * 2, 0, s) - 0.5));
    // Falten laufen an den Enden zusammen und werden in der Mitte tief. Unten fällt der Stoff nach hinten zurück.
    const fold = (0.007 + 0.017 * belly) * Math.min(1, v * 6), forward = bulge * belly ** 0.7 * Math.sin(Math.min(1, v * 1.25) * Math.PI * 0.62) ** 0.8;
    return [(x * width) / 2, -v * deep, 0.006 + fold * (1 - wave) + forward];
  };
  const sheet = cloth({ at, u: segments, v: rows, thick: 0.004, skin: () => ({}), tone: (u, v) => tone + 0.12 * (noise(u * 4, v * 4, 1, s) - 0.5) });
  const hem = Array.from({ length: segments * 2 + 1 }, (_, i) => at(i / (segments * 2), 1)), line = cord(hem.map(([x, y, z]) => [x, y + 0.004, z + 0.003]), { radius: 0.006, lay: 14, steps: 3 });
  return { cloth: merge(sheet.outer, sheet.inner), trim: tassels ? merge(line, fringe(hem, { length: tassels, seed })) : line };
}


declare module "./types.ts" {
  interface KitExtensions { fringe: typeof fringe; cord: typeof cord; tassel: typeof tassel; swag: typeof swag }
}
export const extend: KitExtension = () => ({ fringe, cord, tassel, swag });
