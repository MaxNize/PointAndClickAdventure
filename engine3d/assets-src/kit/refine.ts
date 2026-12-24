// Teilt Kanten so, dass Nachbarn keine Lücken bekommen. Vertexfarbe braucht Punkte dort, wo sich etwas ändert.
import type { BufferGeometry } from "three";
import type { BufferAttribute } from "three";
import { pick, weld } from "./solid.ts";

/** Kanten einer Geometrie über verschweißte Punkte. `key` ist für beide Nachbardreiecke gleich. */
export function edgeKey(a: number, b: number, count: number): number {
  return a < b ? a * count + b : b * count + a;
}

/** Halbiert alle genannten Kanten. Attribute werden gemittelt. */
export function splitEdges(g: BufferGeometry, marked: ReadonlySet<number>, ids: Uint32Array, count: number): BufferGeometry {
  if (!marked.size) return g;
  const index = g.index!.array, middle = new Map<string, number>(), pairs: [number, number][] = [], out: number[] = [], n = g.attributes.position.count;
  const mid = (a: number, b: number): number => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    let at = middle.get(key);
    if (at === undefined) { middle.set(key, (at = n + pairs.length)); pairs.push([Math.min(a, b), Math.max(a, b)]); }
    return at;
  };
  for (let i = 0; i < index.length; i += 3) {
    const v = [index[i], index[i + 1], index[i + 2]], cut = v.map((a, k) => marked.has(edgeKey(ids[a], ids[v[(k + 1) % 3]], count)));
    const total = cut.filter(Boolean).length;
    if (total === 0) { out.push(...v); continue; }
    // So drehen, dass bei einer Teilung die erste, bei zweien die ersten beiden Kanten geteilt sind.
    const turn = total === 1 ? cut.indexOf(true) : total === 2 ? (cut.indexOf(false) + 1) % 3 : 0;
    const [a, b, c] = [v[turn], v[(turn + 1) % 3], v[(turn + 2) % 3]], ab = mid(a, b);
    if (total === 1) { out.push(a, ab, c, ab, b, c); continue; }
    const bc = mid(b, c);
    if (total === 2) { out.push(ab, b, bc, a, ab, bc, a, bc, c); continue; }
    const ca = mid(c, a);
    out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  const all = [...Array(n).keys(), ...pairs.map((p) => p[0])], next = pick(g, all, out);
  for (const [name, attribute] of Object.entries(next.attributes)) {
    if (name === "skinIndex" || name === "skinWeight") continue;
    const a = attribute.array, size = attribute.itemSize;
    pairs.forEach(([p, q], i) => {
      for (let k = 0; k < size; k++) a[(n + i) * size + k] = (a[p * size + k] + a[q * size + k]) / 2;
      if (name === "normal") { const o = (n + i) * 3, l = Math.hypot(a[o], a[o + 1], a[o + 2]) || 1; for (let k = 0; k < 3; k++) a[o + k] /= l; }
    });
  }
  if (next.attributes.skinIndex) pairs.forEach((pair, i) => mixSkin(next, n + i, pair));
  return next;
}

/** Gelenknummern lassen sich nicht mitteln: Der neue Punkt erbt die Gewichte beider Enden, die vier größten zählen. */
function mixSkin(g: BufferGeometry, at: number, ends: readonly number[]): void {
  const { skinIndex, skinWeight } = g.attributes, sum = new Map<number, number>();
  for (const v of ends) for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(v, k); if (w) sum.set(skinIndex.getComponent(v, k), (sum.get(skinIndex.getComponent(v, k)) ?? 0) + w); }
  const top = [...sum].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4), total = top.reduce((s, [, w]) => s + w, 0);
  for (let k = 0; k < 4; k++) { skinIndex.setComponent(at, k, top[k]?.[0] ?? 0); skinWeight.setComponent(at, k, (top[k]?.[1] ?? 0) / total); }
}

/** Teilt, bis keine Kante länger als `max` Meter ist. Für große Flächen, die sich verformen oder viel Verlauf tragen. */
export function refine(g: BufferGeometry, max: number): BufferGeometry {
  let next = g;
  for (let pass = 0; pass < 12; pass++) {
    const p = next.attributes.position as BufferAttribute, { ids, count } = weld(p.array), index = next.index!.array, marked = new Set<number>();
    for (let i = 0; i < index.length; i++) {
      const a = index[i], b = index[i % 3 === 2 ? i - 2 : i + 1];
      if (Math.hypot(p.getX(a) - p.getX(b), p.getY(a) - p.getY(b), p.getZ(a) - p.getZ(b)) > max * 1.0001) marked.add(edgeKey(ids[a], ids[b], count));
    }
    if (!marked.size) return next;
    next = splitEdges(next, marked, ids, count);
  }
  return next;
}
