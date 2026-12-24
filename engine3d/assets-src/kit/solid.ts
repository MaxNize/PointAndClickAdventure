// Kern des Kits: aus einem Haufen Dreiecke eine saubere Geometrie machen. Verschweißen, entartete Dreiecke entfernen,
// Normalen nach Fläche gewichten, UV in Metern. Alle Formen des Kits enden hier, damit sie sich gleich verhalten.
import { BufferAttribute, BufferGeometry, Matrix4, Euler, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type V2 = readonly [number, number];
export type V3 = readonly [number, number, number];
export type Axis = "x" | "y" | "z";
/** Dreiecke über gemeinsame Punkte. `uv` je Ecke (2 Werte je Eintrag in `index`), sonst wird projiziert. */
export type Soup = { points: number[]; index: number[]; uv?: number[] };
export type FinishOptions = {
  /** Kanten bis zu diesem Winkel (Grad) werden rund schattiert. 50 glättet Fasen und lässt rechte Winkel hart. */
  crease?: number;
  /** Faserrichtung für die UV, Vorgabe: längste Achse. */
  along?: Axis;
};

const WELD = 1e6; // Raster 1 µm

/** Findet gleiche Punkte. Gibt je Ecke die Nummer des verschweißten Punkts. */
export function weld(points: ArrayLike<number>, scale = WELD): { ids: Uint32Array; count: number } {
  const n = points.length / 3, ids = new Uint32Array(n), seen = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const key = `${Math.round(points[i * 3] * scale)},${Math.round(points[i * 3 + 1] * scale)},${Math.round(points[i * 3 + 2] * scale)}`;
    let id = seen.get(key);
    if (id === undefined) seen.set(key, (id = seen.size));
    ids[i] = id;
  }
  return { ids, count: seen.size };
}

/** Rauminhalt mit Vorzeichen. Negativ heißt: Die Dreiecke zeigen nach innen. */
export function volume(points: ArrayLike<number>, index: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    sum += points[a] * (points[b + 1] * points[c + 2] - points[b + 2] * points[c + 1])
      + points[a + 1] * (points[b + 2] * points[c] - points[b] * points[c + 2])
      + points[a + 2] * (points[b] * points[c + 1] - points[b + 1] * points[c]);
  }
  return sum / 6;
}

/** Dreht geschlossene Körper so, dass alle Flächen nach außen zeigen. */
export function orient(soup: Soup): Soup {
  if (volume(soup.points, soup.index) >= 0) return soup;
  const { index, uv } = soup;
  for (let i = 0; i < index.length; i += 3) {
    [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
    if (uv) for (const k of [0, 1]) [uv[(i + 1) * 2 + k], uv[(i + 2) * 2 + k]] = [uv[(i + 2) * 2 + k], uv[(i + 1) * 2 + k]];
  }
  return soup;
}


/**
 * UV in Metern, je Dreieck auf seine Hauptebene projiziert. `grain`: U läuft entlang der Faser, Stirnflächen bekommen
 * gestauchtes U, damit dort keine Längsfaser liegt. `wall`: V ist die Höhe, U läuft waagerecht um das Objekt.
 */
function projectUv(p: V3, n: V3, kind: "grain" | "wall", along: Axis): V2 {
  const abs = n.map(Math.abs);
  if (kind === "wall") {
    if (abs[1] > 0.75) return [p[0], p[2]];
    return [abs[2] >= abs[0] ? p[0] * Math.sign(n[2] || 1) : -p[2] * Math.sign(n[0] || 1), p[1]];
  }
  const a = "xyz".indexOf(along), [s, t] = [0, 1, 2].filter((i) => i !== a);
  if (abs[a] > 0.75) return [p[s] * 0.15, p[t]];
  return [p[a], abs[s] >= abs[t] ? p[t] : p[s]];
}

function longest(points: ArrayLike<number>): Axis {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i++) { min[i % 3] = Math.min(min[i % 3], points[i]); max[i % 3] = Math.max(max[i % 3], points[i]); }
  const size = max.map((v, i) => v - min[i]);
  return "xyz"[size.indexOf(Math.max(...size))] as Axis;
}

/** Nimmt Dreiecke und liefert eine indizierte Geometrie mit Position, Normale und UV. */
export function finish(soup: Soup, { crease = 50, along }: FinishOptions = {}): BufferGeometry {
  const { points, uv } = soup;
  const { ids, count } = weld(points);
  // Entartete Dreiecke weg: doppelte Punkte oder praktisch keine Fläche.
  const corners: number[] = [], uvs: number[] = [], normals: number[] = [];
  for (let i = 0; i < soup.index.length; i += 3) {
    const [a, b, c] = [soup.index[i], soup.index[i + 1], soup.index[i + 2]];
    if (ids[a] === ids[b] || ids[b] === ids[c] || ids[a] === ids[c]) continue;
    const u = [0, 1, 2].map((k) => points[b * 3 + k] - points[a * 3 + k]), v = [0, 1, 2].map((k) => points[c * 3 + k] - points[a * 3 + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const area = Math.hypot(...n);
    if (!(area > 1e-13)) continue;
    corners.push(a, b, c);
    normals.push(n[0], n[1], n[2]);
    if (uv) uvs.push(...uv.slice(i * 2, i * 2 + 6));
  }
  if (!corners.length) throw new Error("Geometrie hat keine Fläche");
  // Nachbarflächen je Punkt
  const start = new Uint32Array(count + 1);
  for (const c of corners) start[ids[c] + 1]++;
  for (let i = 0; i < count; i++) start[i + 1] += start[i];
  const faces = new Uint32Array(corners.length), fill = start.slice();
  corners.forEach((c, i) => { faces[fill[ids[c]]++] = (i / 3) | 0; });

  const limit = Math.cos((crease * Math.PI) / 180), axis = along ?? longest(points);
  const length = (f: number) => Math.hypot(normals[f * 3], normals[f * 3 + 1], normals[f * 3 + 2]);
  const lengths = Float64Array.from({ length: normals.length / 3 }, (_, f) => length(f));
  const P: number[] = [], N: number[] = [], UV: number[] = [], index: number[] = [], known = new Map<string, number>();
  for (let i = 0; i < corners.length; i++) {
    const f = (i / 3) | 0, id = ids[corners[i]];
    const sum = [0, 0, 0];
    for (let k = start[id]; k < start[id + 1]; k++) {
      const g = faces[k];
      const dot = (normals[f * 3] * normals[g * 3] + normals[f * 3 + 1] * normals[g * 3 + 1] + normals[f * 3 + 2] * normals[g * 3 + 2]) / (lengths[f] * lengths[g]);
      // Gewicht = Fläche: Große ebene Flächen bleiben eben, der Verlauf liegt allein auf der Fase.
      if (g === f || dot > limit) for (const a of [0, 1, 2]) sum[a] += normals[g * 3 + a];
    }
    const l = Math.hypot(...sum), n = l > 1e-14 ? sum.map((v) => v / l) : [0, 1, 2].map((a) => normals[f * 3 + a] / lengths[f]);
    const at = corners[i] * 3, p: V3 = [points[at], points[at + 1], points[at + 2]];
    const t = uv ? [uvs[i * 2], uvs[i * 2 + 1]] : projectUv(p, [0, 1, 2].map((a) => normals[f * 3 + a] / lengths[f]) as unknown as V3, "grain", axis);
    const key = `${id},${n.map((v) => Math.round(v * 2000)).join()},${t.map((v) => Math.round(v * 1e5)).join()}`;
    let at2 = known.get(key);
    if (at2 === undefined) { known.set(key, (at2 = P.length / 3)); P.push(...p); N.push(n[0], n[1], n[2]); UV.push(t[0], t[1]); }
    index.push(at2);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(N), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(UV), 2));
  g.setIndex(P.length / 3 < 65536 ? new BufferAttribute(new Uint16Array(index), 1) : new BufferAttribute(new Uint32Array(index), 1));
  return g;
}

/** Zerlegt eine Geometrie wieder in Punkte und Dreiecke. */
export function toSoup(g: BufferGeometry, keepUv = false): Soup {
  const points = Array.from(g.attributes.position.array as Float32Array), n = points.length / 3;
  const index = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i);
  const uv = keepUv && g.attributes.uv ? index.flatMap((i) => [g.attributes.uv.getX(i), g.attributes.uv.getY(i)]) : undefined;
  return { points, index, uv };
}

/** Setzt die UV neu. `offset` verschiebt das Muster, damit gleiche Bretter verschieden aussehen. */
export function projectAgain(g: BufferGeometry, kind: "grain" | "wall", { along, offset = [0, 0] }: { along?: Axis; offset?: V2 } = {}): BufferGeometry {
  const soup = toSoup(g), axis = along ?? longest(soup.points), uv: number[] = [];
  const at = (i: number): V3 => [soup.points[i * 3], soup.points[i * 3 + 1], soup.points[i * 3 + 2]];
  for (let i = 0; i < soup.index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3(...at(soup.index[i + k])));
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize().toArray() as unknown as V3;
    for (const p of [a, b, c]) { const t = projectUv(p.toArray() as unknown as V3, n, kind, axis); uv.push(t[0] + offset[0], t[1] + offset[1]); }
  }
  const next = splitCorners(g, uv);
  next.userData = { ...g.userData, uv: kind };
  return next;
}

/** Baut die Geometrie mit neuer UV je Ecke auf und behält Normale und Farbe. */
function splitCorners(g: BufferGeometry, uv: number[]): BufferGeometry {
  const index = toSoup(g).index, known = new Map<string, number>(), from: number[] = [], out: number[] = [], UV: number[] = [];
  index.forEach((v, i) => {
    const key = `${v},${Math.round(uv[i * 2] * 1e5)},${Math.round(uv[i * 2 + 1] * 1e5)}`;
    let at = known.get(key);
    if (at === undefined) { known.set(key, (at = from.length)); from.push(v); UV.push(uv[i * 2], uv[i * 2 + 1]); }
    out.push(at);
  });
  const next = pick(g, from, out);
  next.setAttribute("uv", new BufferAttribute(new Float32Array(UV), 2));
  return next;
}

/** Neue Geometrie aus ausgewählten Punkten der alten, mit allen Attributen. */
export function pick(g: BufferGeometry, from: ArrayLike<number>, index: ArrayLike<number>): BufferGeometry {
  const next = new BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const size = a.itemSize, source = a.array, data = new (source.constructor as Float32ArrayConstructor)(from.length * size);
    for (let i = 0; i < from.length; i++) for (let k = 0; k < size; k++) data[i * size + k] = source[from[i] * size + k];
    next.setAttribute(name, new BufferAttribute(data, size, a.normalized));
  }
  next.setIndex(from.length < 65536 ? new BufferAttribute(new Uint16Array(index), 1) : new BufferAttribute(new Uint32Array(index), 1));
  next.userData = { ...g.userData };
  return next;
}

export type Placement = { at?: V3; /** Grad, Reihenfolge XYZ. */ rotate?: V3; /** Dreht +Y der Form in diese Richtung. */ up?: V3; scale?: number | V3 };

export function toMatrix({ at = [0, 0, 0], rotate, up, scale = 1 }: Placement): Matrix4 {
  const q = new Quaternion();
  if (up) q.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...up).normalize());
  if (rotate) q.multiply(new Quaternion().setFromEuler(new Euler(...(rotate.map((v) => (v * Math.PI) / 180) as [number, number, number]))));
  return new Matrix4().compose(new Vector3(...at), q, typeof scale === "number" ? new Vector3(scale, scale, scale) : new Vector3(...scale));
}

/** Kopie der Geometrie an einem anderen Ort. Gespiegelte Formen bleiben richtig herum. */
export function place(g: BufferGeometry, placement: Placement | Matrix4): BufferGeometry {
  const matrix = placement instanceof Matrix4 ? placement : toMatrix(placement);
  const next = g.clone().applyMatrix4(matrix);
  next.userData = { ...g.userData };
  if (matrix.determinant() < 0 && next.index) {
    const a = next.index.array;
    for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]];
  }
  return next;
}

/** Fasst Geometrien zusammen. Fehlt einem Teil die Farbe, bekommt es Vorgabewerte. */
export function merge(...parts: (BufferGeometry | BufferGeometry[])[]): BufferGeometry {
  const list = parts.flat();
  if (!list.length) throw new Error("merge braucht mindestens eine Geometrie");
  if (list.length === 1) return list[0];
  const colored = list.some((g) => g.attributes.color);
  const merged = mergeGeometries(list.map((g) => {
    if (!g.index) throw new Error("Nur Geometrien aus dem Kit lassen sich zusammenfassen (Index fehlt)");
    if (colored) colorOf(g);
    return g;
  }));
  if (!merged) throw new Error("Geometrien passen nicht zusammen, eine hat andere Attribute");
  const kinds = new Set(list.map((g) => g.userData.uv));
  merged.userData = { uv: kinds.size === 1 ? [...kinds][0] : "mixed", painted: list.some((g) => g.userData.painted) };
  if (merged.index && merged.attributes.position.count < 65536 && !(merged.index.array instanceof Uint16Array)) merged.setIndex(new BufferAttribute(new Uint16Array(merged.index.array), 1));
  return merged;
}

/** Vertexfarbe nach Vertrag: R Verdeckung (255 frei), G Abnutzung, B Schmutz, A Tönung (128 neutral). Legt sie an, wenn sie fehlt. */
export function colorOf(g: BufferGeometry): BufferAttribute {
  let color = g.attributes.color as BufferAttribute | undefined;
  if (!color) {
    const data = new Uint8Array(g.attributes.position.count * 4);
    for (let i = 0; i < data.length; i += 4) { data[i] = 255; data[i + 3] = 128; }
    color = new BufferAttribute(data, 4, true);
    g.setAttribute("color", color);
  }
  return color;
}

export const triangles = (g: BufferGeometry): number => (g.index?.count ?? g.attributes.position.count) / 3;
