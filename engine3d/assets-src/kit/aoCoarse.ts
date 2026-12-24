// Verdeckung je Netzecke zeigt nur, was zwischen zwei Ecken passt. Ist eine Kante länger als der Verlauf der Verdeckung,
// zieht die dunkle Ecke einen Keil über das ganze Dreieck, und in Raumecken entstehen Zacken. Solche Flächen tragen deshalb
// keinen Verlauf entlang ihrer langen Kanten: Beide Enden bekommen den helleren Wert. Was dort fehlt, zeichnet das AO der
// Bildkette je Bildpunkt.
import type { BufferGeometry } from "three";

/** Ab diesem Anteil der Reichweite (`distance`) ist eine Kante zu lang für den Verlauf. */
const PART = 0.5;
/** Kürzere Kanten gelten nie als grob. */
const LEAST = 0.25;
/**
 * So viel grobe Fläche (m²) muss zusammenhängen. In einem Bau (`isBuilding`) zählt jedes Wandstück, ein Blech von 0,4 m² steht
 * neben einem von 3 m². Bei Möbeln und Maschinen gehört der weiche Verlauf zur Form und bleibt.
 */
const PIECE = 0.3, WALL = 8;
/** Bau: so groß wie ein Raum, in jeder Richtung über so viele Meter. */
const BUILDING = 3.5;
export const isBuilding = (width: number, height: number, depth: number): boolean => Math.min(width, height, depth) > BUILDING;
/** Bis zu diesem Unterschied gelten zwei nahe Ecken als gleich verdeckt. */
const SAME = 0.08;
export const coarseFrom = (distance: number): number => Math.max(PART * distance, LEAST);

export type Side = { a: number; b: number; /** Nahe Ecke, wenn die Seite die längste ihres Dreiecks ist. */ near?: number };
/** Vereinigt Ecken zu Gruppen. */
export function groups(count: number) {
  const parent = Uint32Array.from({ length: count }, (_, i) => i);
  const root = (i: number): number => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  return { root, join: (a: number, b: number) => { parent[root(a)] = root(b); } };
}

/** Punkte mit gleicher Lage und Normale, etwa an einer Naht der UV, sind dieselbe Ecke. */
export function sameCorner(g: BufferGeometry): Uint32Array {
  const p = g.attributes.position.array, n = g.attributes.normal.array, seen = new Map<string, number>();
  return Uint32Array.from({ length: p.length / 3 }, (_, i) => {
    const key = [0, 1, 2].map((k) => `${Math.round(p[i * 3 + k] * 1e4)},${Math.round(n[i * 3 + k] * 20)}`).join();
    if (!seen.has(key)) seen.set(key, i);
    return seen.get(key)!;
  });
}

/**
 * Seiten von Dreiecken, die zu lang für einen Verlauf sind. Die längste Seite steht nur mit `near` darin: An Leisten ist sie
 * die Schräge von einer Profilkante zur nächsten, und der Verlauf quer zur Leiste soll bleiben.
 */
export function coarseSides(g: BufferGeometry, distance: number, corner = sameCorner(g)): Side[] {
  const p = g.attributes.position.array, index = g.index!.array, from = coarseFrom(distance), out: Side[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const v = [corner[index[i]], corner[index[i + 1]], corner[index[i + 2]]];
    const [short, middle, long] = [0, 1, 2].map((k) => { const a = v[k], b = v[(k + 1) % 3]; return { a, b, near: v[(k + 2) % 3], length: Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]) }; }).sort((x, y) => x.length - y.length);
    if (middle.length <= from) continue;
    if (short.length > from) out.push({ a: short.a, b: short.b });
    out.push({ a: middle.a, b: middle.b }, { a: long.a, b: long.b, near: long.near });
  }
  return out;
}

/** Zusammenhängende Flächen: gleiche Zahl heißt, es führt ein Weg über Dreiecke. */
function patches(g: BufferGeometry): (corner: number) => number {
  const { root, join } = groups(g.attributes.position.count), index = g.index!.array;
  sameCorner(g).forEach((c, i) => join(c, i));
  for (let i = 0; i < index.length; i += 3) { join(index[i], index[i + 1]); join(index[i], index[i + 2]); }
  return root;
}
/** Ecken aller großen Flächen, auf denen `wrong` eine lange Kante mit falschem Verlauf findet. */
export function coarsePatches(g: BufferGeometry, distance: number, building: boolean, wrong: (a: number, b: number) => boolean): Set<number> {
  const patch = patches(g), p = g.attributes.position.array, index = g.index!.array, from = coarseFrom(distance), area = new Map<number, number>(), bad = new Set<number>();
  for (let i = 0; i < index.length; i += 3) {
    const v = [index[i], index[i + 1], index[i + 2]], [x, y, z] = [0, 1, 2].map((k) => Math.hypot(...[0, 1, 2].map((c) => p[v[k] * 3 + c] - p[v[(k + 1) % 3] * 3 + c])));
    if (Math.min(x, y, z) <= from) continue;
    const half = (x + y + z) / 2, at = patch(v[0]);
    area.set(at, (area.get(at) ?? 0) + Math.sqrt(Math.max(0, half * (half - x) * (half - y) * (half - z))));
    if (!bad.has(at) && [0, 1, 2].some((k) => wrong(v[k], v[(k + 1) % 3]))) bad.add(at);
  }
  return new Set(Array.from({ length: p.length / 3 }, (_, i) => i).filter((i) => bad.has(patch(i)) && area.get(patch(i))! >= (building ? PIECE : WALL)));
}
/** Liegt eine Ecke auf einer dieser Flächen? Teilen hängt neue Ecken hinten an, die alten behalten ihre Nummer. */
export function patchFilter(g: BufferGeometry, bad: ReadonlySet<number>): (corner: number) => boolean {
  const patch = patches(g), roots = new Set([...bad].map(patch));
  return (i) => roots.has(patch(i));
}

/**
 * Hebt `values` (1 = offen) an langen Kanten auf den hellsten Wert ihres Netzes, begrenzt auf die Ecken von `only`. `middle`
 * rechnet die Verdeckung in der Mitte eines Dreiecks: Stecken alle Ecken einer Platte im Rahmen, zählt das, was man sieht.
 */
export function liftCoarse(g: BufferGeometry, values: number[], distance: number, only: (corner: number) => boolean, middle: (a: number, b: number, c: number) => number): void {
  const corner = sameCorner(g), { root, join } = groups(values.length), top = new Map<number, number>(), lift = (i: number, v: number) => top.set(root(i), Math.max(top.get(root(i)) ?? 0, v));
  // Die Schräge nur, wenn ihre nahen Ecken ohnehin gleich verdeckt sind, etwa im Fächer über einer ebenen Fläche
  const same = ({ a, b, near }: Side) => near === undefined || Math.min(Math.abs(values[a] - values[near]), Math.abs(values[b] - values[near])) < SAME;
  const all = coarseSides(g, distance, corner).filter((s) => only(s.a)), sides = all.filter(same);
  for (const { a, b } of sides) join(a, b);
  for (const { a, b } of sides) { lift(a, values[a]); lift(b, values[b]); }
  for (const { a, b, near } of all) if (near !== undefined && root(a) === root(b) && root(a) === root(near)) lift(a, middle(a, b, near));
  corner.forEach((c, i) => { values[i] = Math.max(values[i], top.get(root(c)) ?? 0); });
}
