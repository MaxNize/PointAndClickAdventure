// Zerlegt ein Netz in ebene Inseln und legt die Inseln vieler Netze in ein Quadrat. three kann beides in einem Schritt
// (unwrapUVs), zerlegt dann aber bei jedem Versuch alles neu. Hier wird jedes Netz einmal zerlegt, das Legen kostet Millisekunden.
import { BufferAttribute, BufferGeometry, Mesh } from "three";
import { unwrapUVs } from "three/addons/utils/unwrapUVs.js";

/** Ein zerlegtes Netz: Ecken der GLB, neu verbunden, je Ecke Insel und Ort darin (m), je Dreieck die Insel oder −1 */
export type Cut = { source: Uint32Array; index: Uint32Array; at: Float32Array; island: Int32Array; faces: Int32Array; /** Breite und Höhe je Insel (m) */ size: Float32Array };
/** Ecke je Insel in Bildpunkten, dazu, ob sie um 90° gedreht liegt */
export type Place = { x: Float32Array; y: Float32Array; turned: Uint8Array };

/** So fein liegt ein Netz beim Zerlegen (Bildpunkte je Meter). Splitter, die dabei unter einen Bildpunkt fallen, lässt three weg. */
const FINE = 32, ROOM = 16384;

/** Ohne Ergebnis, wenn three das Netz nicht zerlegen kann. */
export function cutMesh(position: Float32Array, normal: Float32Array, index: Uint32Array): Cut | undefined {
  const g = new BufferGeometry(), mesh = new Mesh(g), quiet = console.warn, loud = console.error;
  g.setAttribute("position", new BufferAttribute(position, 3)); g.setAttribute("normal", new BufferAttribute(normal, 3)); g.setIndex(new BufferAttribute(index, 1));
  console.warn = console.error = () => {};
  let packed: ReturnType<typeof unwrapUVs>;
  try { packed = unwrapUVs(mesh, { resolution: ROOM, padding: 1, texelsPerUnit: FINE }); } finally { console.warn = quiet; console.error = loud; }
  if (!packed?.charts.length) return;
  const { sourceVertices, faceCharts } = packed.meshes[0] as { sourceVertices: Uint32Array; faceCharts: Int32Array }, uv = mesh.geometry.getAttribute("uv1").array, turned = Uint32Array.from(mesh.geometry.index!.array), k = ROOM / packed.texelsPerUnit;
  const count = sourceVertices.length, island = new Int32Array(count).fill(-1), at = Float32Array.from(uv, (v) => v * k), low = new Float32Array(packed.charts.length * 2).fill(Infinity), size = new Float32Array(low.length), known = new Map<string, number>();
  turned.forEach((v, i) => { const c = faceCharts[Math.floor(i / 3)]!; if (c >= 0) { island[v] = c; known.set(`${uv[v * 2]},${uv[v * 2 + 1]}`, c); } });
  for (let v = 0; v < count; v++) {
    // Splitter ohne eigene Insel liegen auf einer Ecke ihres Nachbarn, einzelne auf keiner: Die kommen in die erste Insel.
    if (island[v]! < 0) { island[v] = known.get(`${uv[v * 2]},${uv[v * 2 + 1]}`) ?? -1; if (island[v]! < 0) { island[v] = 0; at[v * 2] = at[v * 2 + 1] = Infinity; } continue; }
    for (let d = 0; d < 2; d++) low[island[v]! * 2 + d] = Math.min(low[island[v]! * 2 + d]!, at[v * 2 + d]!);
  }
  for (let v = 0; v < count * 2; v++) { const c = island[v >> 1]! * 2 + (v & 1); at[v] = at[v] === Infinity ? 0 : at[v]! - low[c]!; size[c] = Math.max(size[c]!, at[v]!); }
  return { source: Uint32Array.from(sourceVertices), index: turned, at, island, faces: Int32Array.from(faceCharts), size };
}

/** Platz einer Insel mit ihrem Rand in ganzen Bildpunkten, hochkant stehende gedreht */
function boxOf(size: Float32Array, i: number, density: number, border: number, step: number): { w: number; h: number; turned: boolean } {
  const [w, h] = [size[i * 2]!, size[i * 2 + 1]!].map((v) => Math.ceil((v * density + 2 * border) / step) * step) as [number, number], turned = h > w;
  return turned ? { w: h, h: w, turned } : { w, h, turned };
}
export function pixelsOf(size: Float32Array, density: number, border: number, step = 1): number {
  let sum = 0;
  for (let i = 0; i * 2 < size.length; i++) { const { w, h } = boxOf(size, i, density, border, step); sum += w * h; }
  return sum;
}

/** Legt alle Inseln in ein Quadrat: hohe zuerst, jede dorthin, wo sie am tiefsten liegt („Skyline“). Ohne Ergebnis, wenn sie nicht passen. `step`: Ort und Größe sind Vielfache davon. */
export function placeIslands(size: Float32Array, density: number, border: number, edge: number, step = 1): Place | undefined {
  const n = size.length / 2, boxes = Array.from({ length: n }, (_, i) => boxOf(size, i, density, border, step));
  if (boxes.reduce((s, { w, h }) => s + w * h, 0) > edge * edge) return;
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[b]!.h - boxes[a]!.h || boxes[b]!.w - boxes[a]!.w || a - b), place: Place = { x: new Float32Array(n), y: new Float32Array(n), turned: new Uint8Array(n) };
  // Oberkante des Belegten von links nach rechts
  let line = [{ x: 0, y: 0, w: edge }];
  for (const i of order) {
    const { w, h, turned } = boxes[i]!;
    let best = -1, top = Infinity;
    for (let s = 0; s < line.length && line[s]!.x + w <= edge; s++) {
      let y = 0;
      for (let k = s, left = w; left > 0 && y < top; left -= line[k++]!.w) y = Math.max(y, line[k]!.y);
      if (y < top) { top = y; best = s; }
    }
    if (best < 0 || top + h > edge) return;
    const x = line[best]!.x, next = line.slice(0, best), add = (s: { x: number; y: number; w: number }) => { const last = next.at(-1); if (last?.y === s.y) last.w += s.w; else next.push(s); };
    place.x[i] = x; place.y[i] = top; place.turned[i] = turned ? 1 : 0;
    add({ x, y: top + h, w });
    for (const s of line.slice(best)) { const from = Math.max(s.x, x + w); if (s.x + s.w > from) add({ x: from, y: s.y, w: s.x + s.w - from }); }
    line = next;
  }
  return place;
}
