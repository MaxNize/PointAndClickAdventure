// Bemalt die Vertexfarbe: Abnutzung an konvexen Kanten, Schmutz in Kehlen, Tönung. Verdeckung steht in ao.ts.
import type { BufferGeometry } from "three";
import { Vector3 } from "three";
import { edgeKey } from "./refine.ts";
import { colorOf, weld, type V3 } from "./solid.ts";

/** Zufall aus einem Text (mulberry32). Gleicher Text, gleiche Folge. */
export function rng(seed: string): () => number {
  let a = 2166136261;
  for (let i = 0; i < seed.length; i++) a = Math.imul(a ^ seed.charCodeAt(i), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Weiches Rauschen von 0 bis 1 im Raum, eine Zelle je Einheit. */
export function noise(x: number, y: number, z: number, seed = 0): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = [x - X, y - Y, z - Z].map((t) => t * t * (3 - 2 * t));
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    const dx = i & 1, dy = (i >> 1) & 1, dz = i >> 2;
    let h = Math.imul(X + dx, 374761393) ^ Math.imul(Y + dy, 668265263) ^ Math.imul(Z + dz, 2147483647) ^ Math.imul(seed + 1, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    sum += (((h ^ (h >>> 16)) >>> 0) / 4294967295) * (dx ? f[0] : 1 - f[0]) * (dy ? f[1] : 1 - f[1]) * (dz ? f[2] : 1 - f[2]);
  }
  return sum;
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/**
 * Krümmung je verschweißtem Punkt in 1/m, konvex und konkav getrennt. Eine Fase von 3 mm hat etwa 300, ein Rohr mit
 * 3 cm Radius etwa 33. Breite Nachbarflächen zählen nur 12 mm weit, sonst verschwände jede Kante an großen Flächen.
 */
function curvature(g: BufferGeometry): { ids: Uint32Array; convex: Float64Array; concave: Float64Array } {
  const p = g.attributes.position, index = g.index!.array, { ids, count } = weld(p.array);
  const convex = new Float64Array(count), concave = new Float64Array(count);
  type Side = { n: Vector3; far: Vector3; height: number };
  const open = new Map<number, Side & { a: number; b: number; at: Vector3 }>();
  const v = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < index.length; i += 3) {
    for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, index[i + k]);
    const cross = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])), area = cross.length(), n = cross.divideScalar(area || 1);
    for (let k = 0; k < 3; k++) {
      const a = ids[index[i + k]], b = ids[index[i + ((k + 1) % 3)]], length = v[k].distanceTo(v[(k + 1) % 3]);
      if (a === b || length < 1e-7) continue;
      const key = edgeKey(a, b, count), side: Side = { n, far: v[(k + 2) % 3].clone(), height: Math.min(0.012, area / length) }, other = open.get(key);
      if (!other) { open.set(key, { ...side, a, b, at: v[k].clone() }); continue; }
      open.delete(key);
      const angle = Math.acos(Math.min(1, Math.max(-1, other.n.dot(n))));
      if (angle < 0.02) continue;
      const bend = angle / Math.max(0.0008, (other.height + side.height) / 2);
      const target = side.far.sub(other.at).dot(other.n) < 0 ? convex : concave;
      for (const id of [a, b]) target[id] = Math.max(target[id], bend);
    }
  }
  return { ids, convex, concave };
}

export type WearOptions = {
  /** 0 neu, 1 überall an Kanten blank. */
  amount?: number;
  /** Ab diesem Kantenradius (m) beginnt Abnutzung. Kleiner heißt schärfere Kanten nötig. */
  radius?: number;
  /** Wie ungleichmäßig, 0 bis 1. */
  variation?: number;
  /** Größe der Flecken in Metern. */
  scale?: number;
  /** Schmutz in Kehlen, 0 bis 1. */
  dirt?: number;
  seed?: string;
};

/** Malt G (Abnutzung) an konvexe Kanten und B (Schmutz) in Kehlen. Kommt zum Vorhandenen dazu. */
export function paintWear(g: BufferGeometry, { amount = 0.7, radius = 0.02, variation = 0.6, scale = 0.09, dirt = 0.5, seed = "" }: WearOptions = {}): BufferGeometry {
  const color = colorOf(g), { ids, convex, concave } = curvature(g), p = g.attributes.position, s = Math.floor(rng(seed || g.userData.seed || "wear")() * 65536), at = 1 / radius;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i) / scale, p.getY(i) / scale, p.getZ(i) / scale];
    const spots = noise(x, y, z, s) * 0.65 + noise(x * 3.1, y * 3.1, z * 3.1, s + 7) * 0.35;
    const edge = smooth(at * 0.7, at * 4, convex[ids[i]]) * amount * (1 - variation + variation * 1.7 * spots);
    const crack = smooth(at * 0.7, at * 3, concave[ids[i]]) * dirt * (0.6 + 0.6 * spots);
    color.array[i * 4 + 1] = Math.round(255 * clamp(Math.max(color.array[i * 4 + 1] / 255, edge)));
    color.array[i * 4 + 2] = Math.round(255 * clamp(Math.max(color.array[i * 4 + 2] / 255, crack)));
  }
  g.userData.painted = true;
  return g;
}

export type PaintOptions = {
  /** Neuer Wert für Abnutzung, Schmutz (0 bis 1), Tönung (−1 bis 1). Fehlt einer, bleibt er. */
  wear?: number; dirt?: number; tone?: number;
  /** Wie stark an diesem Punkt, 0 bis 1. Vorgabe überall 1. Bekommt Ort und Normale in Metern der Geometrie. */
  where?: (p: V3, n: V3) => number;
};

/** Malt von Hand: Griffstellen blank, Ölnasen, Rußfahnen, einzelne Bretter heller. Braucht Punkte an der Stelle, sonst `refine`. */
export function paint(g: BufferGeometry, { wear, dirt, tone, where = () => 1 }: PaintOptions): BufferGeometry {
  const color = colorOf(g), p = g.attributes.position, n = g.attributes.normal, a = color.array;
  for (let i = 0; i < p.count; i++) {
    const k = clamp(where([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)]));
    if (k <= 0) continue;
    const set = (channel: number, value: number) => { a[i * 4 + channel] = Math.round(a[i * 4 + channel] + (value * 255 - a[i * 4 + channel]) * k); };
    if (wear !== undefined) set(1, clamp(wear));
    if (dirt !== undefined) set(2, clamp(dirt));
    if (tone !== undefined) set(3, clamp(tone * 0.5 + 0.502));
  }
  return g;
}

/** Was in A steht, siehe `paintColor`. Ohne Angabe 1. */
function alphaFor(occlusion?: number, rough?: number): number {
  if (occlusion !== undefined && rough !== undefined) throw new Error("paintColor: occlusion gilt für bild, rough für bild-fels, nie beides");
  return clamp(rough ?? occlusion ?? 1);
}

/**
 * Malt die sichtbare Farbe für `bild` und `bild-fels`, z. B. "#e0a84f". Nur dafür: Alle anderen Materialien lesen aus den
 * Kanälen Verdeckung, Abnutzung und Schmutz. A gehört bei `bild` der Umgebungsverdeckung (`occlusion`, 0 oder 1), bei `bild-fels`
 * der Rauheit der Stelle (`rough`, 0 glatte Bruchfläche bis 1 rauer Abschlag). Nur eins von beiden angeben.
 */
export function paintColor(g: BufferGeometry, hex: string, { occlusion, rough, where = () => 1 }: { occlusion?: number; rough?: number; where?: (p: V3, n: V3) => number } = {}): BufferGeometry {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`paintColor: „${hex}“ ist keine Farbe wie #e0a84f`);
  const color = colorOf(g), p = g.attributes.position, n = g.attributes.normal, a = color.array;
  const to = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(alphaFor(occlusion, rough) * 255);
  for (let i = 0; i < p.count; i++) {
    const k = clamp(where([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)]));
    for (let c = 0; k > 0 && c < 4; c++) a[i * 4 + c] = Math.round(a[i * 4 + c] + (to[c] - a[i * 4 + c]) * k);
  }
  return g;
}
