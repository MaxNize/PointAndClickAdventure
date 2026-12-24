// Karte für große Flächen: Wo ein Wert je Ecke zu grob ist (Schattenkante quer über ein 35-cm-Dreieck), bekommt ein Netz
// eigene Bildpunkte in einem Atlas. Die Aufteilung steht in der Lichtdatei, die GLB bleibt, wie sie ist.
import { WIDE } from "./gather.ts";
import { cutMesh, pixelsOf, placeIslands } from "./islands.ts";
import type { BakeRoom } from "./scene.ts";

/** Kantenlänge des Atlas, Bildpunkte je Meter, Rand um jede Insel (Bildpunkte) */
export const MAP_SIZE = 1024;
const DENSITY = 32;
/** Gröber als das zeigt die Karte Schattenkanten nicht besser als die Ecken (Bildpunkte je Meter). */
const ENOUGH = 22;

/** Aufteilung eines Netzes: Ecken der GLB, neu verbunden, dazu ihr Ort im Atlas in Bildpunkten. */
export type MapMesh = { receiver: number; source: Uint32Array; index: Uint32Array; uv: Float32Array };
/** Bildpunkte mit Licht: Ort und Richtung im Raum, Platz im Atlas, Insel */
export type Texels = { point: Float32Array; normal: Float32Array; at: Uint32Array; chart: Int32Array };
export type Atlas = { size: number; density: number; meshes: MapMesh[]; texels: Texels };

const edgeOf = (p: ArrayLike<number>, a: number, b: number) => [p[b * 3]! - p[a * 3]!, p[b * 3 + 1]! - p[a * 3 + 1]!, p[b * 3 + 2]! - p[a * 3 + 2]!] as const;

type Triple = readonly [number, number, number];
const cross = (u: Triple, v: Triple): Triple => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];

/** Wände und Böden (ab so vielen m²) liegen gröber: 15 Punkte je Meter sind dort immer noch viel feiner als ihre Ecken, und ohne das passte die Hülle in keinem Raum. */
const HUGE = 60, HUGE_SHARE = 0.7;

/** `worth`: was eine Karte diesem Netz bringt, verglichen wird je Bildpunkt */
export type Wanted = { receiver: number; worth: number };
/** Mehr Inseln trägt kein Netz sinnvoll: Jede kostet ihren Rand, und ein Wert je Ecke ist dort fein genug. */
const MOST_ISLANDS = 6000;

/**
 * `chosen`: Empfänger, die eine Karte bekommen, Instanzen sind ausgeschlossen. `begin` hört vor jedem Netz, was drankommt.
 * Zuerst kommt, was je Bildpunkt am meisten bringt. Was nicht fein genug hineinpasst, bleibt bei Werten je Ecke.
 */
export function buildAtlas(room: Pick<BakeRoom, "receivers" | "tri" | "normal" | "corners">, chosen: readonly Wanted[], { size = MAP_SIZE, density = DENSITY, /** Abstand der Inseln in Bildpunkten */ padding = 2, halved = false, begin = () => {} }: { size?: number; density?: number; padding?: number; /** Es gibt sie auch mit halber Kantenlänge: Inseln liegen auf geraden Bildpunkten, damit sich dort keine zwei einen teilen. */ halved?: boolean; begin?: (what: string) => void } = {}): Atlas | undefined {
  // Ein halber Bildpunkt mehr als verlangt: Gezählt wird ab der Mitte.
  const border = padding + 0.5, least = Math.min(ENOUGH, density), step = halved ? 2 : 1;
  const pieces = chosen.flatMap(({ receiver, worth }) => { const { asset, node, tris } = room.receivers[receiver]!; begin(`${asset} Knoten ${node}, ${tris} Dreiecke`); const cut = collect(room, receiver); if (!cut || cut.size.length / 2 > MOST_ISLANDS) return []; const scale = cut.area > HUGE ? HUGE_SHARE : 1, size = cut.size.map((v) => v * scale); return [{ receiver, ...cut, scale, size, gain: worth / pixelsOf(size, least, border, step) }]; }).sort((a, b) => b.gain - a.gain || a.receiver - b.receiver);
  const place = (list: typeof pieces, d: number) => placeIslands(joined(list.map((p) => p.size)), d, border, size, step);
  begin("Inseln legen");
  const taken: typeof pieces = [];
  for (const p of pieces) if (place([...taken, p], least)) taken.push(p);
  if (!taken.length) return;
  let low = least, high = density, at = place(taken, high);
  if (at) low = high; else for (let i = 0; i < 6; i++) { const mid = (low + high) / 2, got = place(taken, mid); if (got) { low = mid; at = got; } else high = mid; }
  at ??= place(taken, low)!;
  const meshes: MapMesh[] = [], owner = new Int32Array(size * size).fill(-1), miss = new Float32Array(size * size).fill(Infinity), point = new Float32Array(size * size * 3), normal = new Float32Array(size * size * 3);
  let first = 0;
  for (const { receiver, source, index, at: local, island, faces, size: extent, scale, position, normals } of taken) {
    const uv = new Float32Array(source.length * 2), P = remap(position, source), N = remap(normals, source);
    for (let v = 0; v < source.length; v++) {
      const i = island[v]!, x = local[v * 2]! * scale, y = local[v * 2 + 1]! * scale, [u, w] = at.turned[first + i] ? [extent[i * 2 + 1]! - y, x] : [x, y];
      uv[v * 2] = at.x[first + i]! + border + u * low; uv[v * 2 + 1] = at.y[first + i]! + border + w * low;
    }
    meshes.push({ receiver, source, index, uv });
    for (let t = 0; t < index.length; t += 3) if (faces[t / 3]! >= 0) paint(index[t]!, index[t + 1]!, index[t + 2]!, first + faces[t / 3]!, P, N, uv);
    first += extent.length / 2;
  }
  function paint(a: number, b: number, c: number, chart: number, P: ArrayLike<number>, N: ArrayLike<number>, uv: Float32Array) {
    const x = [uv[a * 2]!, uv[b * 2]!, uv[c * 2]!], y = [uv[a * 2 + 1]!, uv[b * 2 + 1]!, uv[c * 2 + 1]!], det = (x[1]! - x[0]!) * (y[2]! - y[0]!) - (x[2]! - x[0]!) * (y[1]! - y[0]!);
    if (Math.abs(det) < 1e-9) return;
    const u = edgeOf(P, a, b), v = edgeOf(P, a, c), g = cross(u, v), l = Math.hypot(...g) || 1;
    for (let j = Math.max(0, Math.floor(Math.min(...y) - 1.5)); j < Math.min(size, Math.max(...y) + 1.5); j++) for (let i = Math.max(0, Math.floor(Math.min(...x) - 1.5)); i < Math.min(size, Math.max(...x) + 1.5); i++) {
      const px = i + 0.5, py = j + 0.5;
      let w1 = ((px - x[0]!) * (y[2]! - y[0]!) - (x[2]! - x[0]!) * (py - y[0]!)) / det, w2 = ((x[1]! - x[0]!) * (py - y[0]!) - (px - x[0]!) * (y[1]! - y[0]!)) / det, w0 = 1 - w1 - w2;
      // Neben dem Dreieck: der nächste Ort darauf. So tragen auch die Bildpunkte am Rand der Insel echtes Licht.
      if (w0 < 0 || w1 < 0 || w2 < 0) [w0, w1, w2] = nearest(px, py, x, y);
      const off = Math.hypot(w0 * x[0]! + w1 * x[1]! + w2 * x[2]! - px, w0 * y[0]! + w1 * y[1]! + w2 * y[2]! - py), k = j * size + i;
      if (off > 1.5 || off >= miss[k]!) continue;
      miss[k] = off; owner[k] = chart;
      const mix = (from: ArrayLike<number>, d: number) => w0 * from[a * 3 + d]! + w1 * from[b * 3 + d]! + w2 * from[c * 3 + d]!, n = [0, 1, 2].map((d) => mix(N, d) + g[d]! / l), m = Math.hypot(...n) || 1;
      for (let d = 0; d < 3; d++) { point[k * 3 + d] = mix(P, d); normal[k * 3 + d] = n[d]! / m; }
    }
  }
  const list = Uint32Array.from(owner.keys().filter((k) => owner[k]! >= 0)), pick = (from: Float32Array) => { const out = new Float32Array(list.length * 3); list.forEach((k, i) => out.set(from.subarray(k * 3, k * 3 + 3), i * 3)); return out; };
  return { size, density: low, meshes, texels: { point: pick(point), normal: pick(normal), at: list, chart: Int32Array.from(list, (k) => owner[k]!) } };
}

/** Ein Netz im Raum, zerlegt */
function collect(room: Pick<BakeRoom, "receivers" | "tri" | "normal" | "corners">, r: number) {
  const { vertices, first, tris } = room.receivers[r]!, position = new Float32Array(vertices * 3), normals = new Float32Array(vertices * 3), index = new Uint32Array(tris * 3);
  let area = 0;
  for (let i = 0; i < tris * 3; i++) {
    const v = (index[i] = room.corners[first * 3 + i]!), o = (first * 3 + i) * 3;
    position.set(room.tri.subarray(o, o + 3), v * 3); normals.set(room.normal.subarray(o, o + 3), v * 3);
  }
  for (let i = 0; i < tris * 3; i += 3) area += Math.hypot(...cross(edgeOf(position, index[i]!, index[i + 1]!), edgeOf(position, index[i]!, index[i + 2]!))) / 2;
  const cut = cutMesh(position, normals, index);
  return cut && { ...cut, position, normals, area };
}
const remap = (from: Float32Array, source: Uint32Array) => { const out = new Float32Array(source.length * 3); source.forEach((v, i) => out.set(from.subarray(v * 3, v * 3 + 3), i * 3)); return out; };
const joined = (parts: readonly Float32Array[]) => { const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };

/** Anteile des Punkts auf dem Rand des Dreiecks, der (px, py) am nächsten liegt */
function nearest(px: number, py: number, x: number[], y: number[]): [number, number, number] {
  let best: [number, number, number] = [1, 0, 0], least = Infinity;
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, dx = x[j]! - x[i]!, dy = y[j]! - y[i]!, t = Math.min(1, Math.max(0, ((px - x[i]!) * dx + (py - y[i]!) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x[i]! + t * dx - px, y[i]! + t * dy - py);
    if (d < least) { least = d; best = [0, 0, 0]; best[i] = 1 - t; best[j] = t; }
  }
  return best;
}

/**
 * Füllt Bildpunkte, die in etwas stecken (`bad`), aus ihren Nachbarn und glättet danach das Rauschen. Beides nur innerhalb
 * einer Insel. `values`: `WIDE` Zahlen je Bildpunkt. Ergebnis über den ganzen Atlas.
 */
export function finishMap({ size, texels: { at, chart } }: Pick<Atlas, "size" | "texels">, values: Float32Array, bad: Uint8Array): Float32Array {
  const where = new Int32Array(size * size).fill(-1), good = Uint8Array.from(bad, (b) => 1 - b), now = values.slice(), sum = new Float64Array(WIDE);
  at.forEach((k, i) => { where[k] = i; });
  /** Gewichtetes Mittel der gültigen Nachbarn in derselben Insel, `false`, wenn es keinen gibt */
  const blur = (from: Float32Array, i: number): boolean => {
    const x = at[i]! % size, y = Math.floor(at[i]! / size);
    let total = 0;
    sum.fill(0);
    for (let v = Math.max(0, y - 1); v <= Math.min(size - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(size - 1, x + 1); u++) {
      const j = where[v * size + u]!;
      if (j < 0 || chart[j] !== chart[i] || !good[j]) continue;
      const w = (u === x ? 2 : 1) * (v === y ? 2 : 1);
      total += w;
      for (let c = 0; c < WIDE; c++) sum[c]! += w * from[j * WIDE + c]!;
    }
    for (let c = 0; c < WIDE; c++) sum[c]! /= total || 1;
    return total > 0;
  };
  // Je Runde wächst das Gültige um einen Bildpunkt. Eine Insel, die ganz in etwas steckt, bleibt leer.
  let open = Array.from(at.keys()).filter((i) => !good[i]);
  for (let round = 0; round < 64 && open.length; round++) {
    const filled = open.filter((i) => { if (!blur(now, i)) return false; now.set(sum, i * WIDE); return true; });
    if (!filled.length) break;
    for (const i of filled) good[i] = 1;
    open = open.filter((i) => !good[i]);
  }
  const before = now.slice();
  for (let i = 0; i < at.length; i++) if (good[i] && blur(before, i)) now.set(sum, i * WIDE);
  const out = new Float32Array(size * size * WIDE);
  at.forEach((k, i) => { if (good[i]) out.set(now.subarray(i * WIDE, i * WIDE + WIDE), k * WIDE); });
  return out;
}

/** Halbe Kantenlänge für schaltbare Schichten: Mittel der belegten Bildpunkte. Danach wächst jede Insel um einen Punkt, sonst liefe beim Vergrößern Schwarz vom Rand hinein. */
export function halfMap(size: number, from: Float32Array): Float32Array {
  const edge = size / 2, out = new Float32Array(edge * edge * WIDE), grown = out.slice(), used = new Uint8Array(edge * edge);
  const mean = (into: Float32Array, k: number, source: Float32Array, spots: number[]) => { for (const s of spots) for (let c = 0; c < WIDE; c++) into[k * WIDE + c]! += source[s * WIDE + c]! / spots.length; };
  for (let k = 0; k < edge * edge; k++) {
    const a = Math.floor(k / edge) * 2 * size + (k % edge) * 2, spots = [a, a + 1, a + size, a + size + 1].filter((s) => from[s * WIDE + 6]! > 0);
    if (spots.length) { used[k] = 1; mean(out, k, from, spots); }
  }
  grown.set(out);
  for (let k = 0; k < edge * edge; k++) if (!used[k]) {
    const x = k % edge, spots = [x > 0 ? k - 1 : -1, x < edge - 1 ? k + 1 : -1, k - edge, k + edge].filter((s) => s >= 0 && s < edge * edge && used[s]);
    mean(grown, k, out, spots);
  }
  return grown;
}
