// Körper aus Abstandsfunktionen: weich verschmolzene Formen, daraus ein geschlossenes Netz mit Gewichten. Jede Form
// hängt an einem Knochen und wird in der Ruhehaltung angegeben. Beschreibung: docs/figuren-bauen.md
import { BufferAttribute, BufferGeometry, Vector3, type Matrix4 } from "three";
import { remesh, type RemeshOptions } from "./remesh.ts";
import { writeSkin, type Rig, type Skin, type Weights } from "./rig.ts";
import * as shapes from "./shapes.ts";
import type { Shape } from "./shapes.ts";
import { volume } from "./solid.ts";
import { tetraMesh } from "./tetra.ts";
import type { KitExtension } from "./types.ts";

export type BodyPart = {
  shape: Shape;
  /** Knochen, mit dem die Form in die Bindehaltung wandert. Bei Armen `upperarm_l`, sonst reicht `hips`. */
  on: string;
  /** Gewichte: Knochen, Gliedmaße (`arm_l`) oder Funktion. Vorgabe: ganz an `on`. */
  skin?: Skin;
  /** Breite der weichen Kehle zu allem davor, in Metern. */
  k?: number;
  /** Zieht die Form ab, z. B. die Öffnung eines Ärmels. */
  cut?: boolean;
};
export type BodyOptions = Partial<RemeshOptions> & {
  /** Raster des ersten Netzes. Dünner als zwei Raster darf nichts sein. */ cell?: number;
  /** Runden, in denen sich Gewichte mit den Nachbarn mischen. Mehr = weichere Gelenke. */ soften?: number;
  /** Reichweite in Metern, in der sich zwei Formen die Gewichte teilen. */ share?: number;
};

const FAR = 0.06;

/** Kasten um alles, was die Funktion füllt, auf ein grobes Raster genau. */
function bounds(d: Shape, rig: Rig): { min: [number, number, number]; max: [number, number, number] } {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity], p = new Vector3();
  for (const bone of rig.bones) { p.set(...rig.at(bone)).applyMatrix4(rig.toBind(bone)); p.toArray().forEach((v, k) => { low[k] = Math.min(low[k], v - 0.45); high[k] = Math.max(high[k], v + 0.45); }); }
  const min = [...high], max = [...low], s = 0.035;
  for (let x = low[0]; x <= high[0]; x += s) for (let y = low[1]; y <= high[1]; y += s) for (let z = low[2]; z <= high[2]; z += s) {
    if (d(x, y, z) > FAR) continue;
    [x, y, z].forEach((v, k) => { min[k] = Math.min(min[k], v - FAR); max[k] = Math.max(max[k], v + FAR); });
  }
  if (!(min[0] < max[0])) throw new Error("body: Die Formen sind leer");
  return { min: min as [number, number, number], max: max as [number, number, number] };
}

export function body(rig: Rig, parts: readonly BodyPart[], options: BodyOptions = {}): BufferGeometry {
  const { cell = 0.012, soften = 6, share = 0.012, tolerance = 0.0006, min = 0.005, max = 0.03, ...rest } = options;
  const list = parts.map((p) => ({ ...p, ball: p.shape.ball && { at: new Vector3(p.shape.ball[0], p.shape.ball[1], p.shape.ball[2]).applyMatrix4(rig.toBind(p.on)), r: p.shape.ball[3] }, back: rig.toBind(p.on).invert().elements, still: isIdentity(rig.toBind(p.on)) }));
  const value = (p: (typeof list)[number], x: number, y: number, z: number) => {
    if (p.still) return p.shape(x, y, z);
    const m = p.back;
    return p.shape(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
  };
  const d: Shape = (x, y, z) => {
    let sum = Infinity;
    for (const p of list) {
      const k = p.k ?? (p.cut ? 0.003 : 0.01);
      if (p.ball && sum !== Infinity) {
        const u = x - p.ball.at.x, v = y - p.ball.at.y, w = z - p.ball.at.z, least = Math.sqrt(u * u + v * v + w * w) - p.ball.r;
        if (p.cut ? least + sum > k : least - sum > k) continue; // zu weit weg, um etwas zu ändern
      }
      const v = value(p, x, y, z);
      sum = p.cut ? shapes.carve(sum, v, k) : sum === Infinity ? v : shapes.blend(sum, v, k);
    }
    return sum;
  };
  const box = bounds(d, rig), { points, index } = keepLarge(tetraMesh(d, box.min, box.max, cell), cell);
  const net = remesh(points, index, d, { tolerance, min, max, ...rest }), count = net.points.length / 3;

  // Gewichte: Wem gehört der Punkt? Nahe Formen teilen ihn, dann mischt sich alles mit den Nachbarn.
  const solid = list.filter((p) => !p.cut), p = new Vector3();
  let rows: Weights[] = Array.from({ length: count }, (_, i) => {
    p.fromArray(net.points, i * 3);
    const near = solid.map((q) => value(q, p.x, p.y, p.z)), best = Math.min(...near), row: Weights = {};
    solid.forEach((q, k) => { const w = Math.exp(-(near[k] - best) / share); if (w > 0.01) for (const [bone, b] of Object.entries(rig.weigh(q.skin ?? q.on, typeof q.skin === "function" ? p.clone().applyMatrix4(rig.toBind(q.on).invert()) : p, typeof q.skin === "function" ? "rest" : "bind"))) row[bone] = (row[bone] ?? 0) + b * w; });
    return normalize(row);
  });
  const next: Set<number>[] = Array.from({ length: count }, () => new Set());
  for (let i = 0; i < net.index.length; i += 3) for (let k = 0; k < 3; k++) { next[net.index[i + k]].add(net.index[i + ((k + 1) % 3)]); next[net.index[i + ((k + 1) % 3)]].add(net.index[i + k]); }
  for (let round = 0; round < soften; round++) rows = rows.map((row, i) => {
    const sum: Weights = {};
    for (const u of next[i]) for (const [bone, w] of Object.entries(rows[u])) sum[bone] = (sum[bone] ?? 0) + w / next[i].size;
    for (const [bone, w] of Object.entries(row)) sum[bone] = (sum[bone] ?? 0) + w;
    return normalize(sum);
  });

  const g = new BufferGeometry(), uv = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) { uv[i * 2] = net.points[i * 3] + net.points[i * 3 + 2]; uv[i * 2 + 1] = net.points[i * 3 + 1]; }
  g.setAttribute("position", new BufferAttribute(new Float32Array(net.points), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(net.normals), 3));
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setIndex(net.index);
  return writeSkin(g, rows, rig.bones);
}

/** Trennt das Netz in Stücke und lässt weg, was niemand sieht: Krümel aus dem Raster und Hohlräume. */
function keepLarge({ points, index }: { points: number[]; index: number[] }, cell: number): { points: number[]; index: number[] } {
  const root = Int32Array.from({ length: points.length / 3 }, (_, i) => i), find = (v: number): number => { while (root[v] !== v) { root[v] = root[root[v]]; v = root[v]; } return v; };
  for (let i = 0; i < index.length; i += 3) { root[find(index[i + 1])] = find(index[i]); root[find(index[i + 2])] = find(index[i]); }
  const sets = new Map<number, number[]>(), kept: number[] = [], map = new Map<number, number>(), out: number[] = [];
  for (let i = 0; i < index.length; i += 3) { const r = find(index[i]), list = sets.get(r); if (list) list.push(index[i], index[i + 1], index[i + 2]); else sets.set(r, [index[i], index[i + 1], index[i + 2]]); }
  for (const list of sets.values()) if (volume(points, list) > cell ** 3 * 12) for (const v of list) kept.push(v);
  for (const v of kept) if (!map.has(v)) { map.set(v, out.length / 3); out.push(points[v * 3], points[v * 3 + 1], points[v * 3 + 2]); }
  return { points: out, index: kept.map((v) => map.get(v)!) };
}
const normalize = (row: Weights): Weights => { const sum = Object.values(row).reduce((s, w) => s + w, 0), out: Weights = {}; for (const [bone, w] of Object.entries(row)) if (w / sum > 1e-3) out[bone] = w / sum; return out; };
const isIdentity = (m: Matrix4) => m.elements.every((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) < 1e-9);

declare module "./types.ts" {
  interface KitExtensions {
    /** Formen (`ball`, `limb`, `torso`, …) und `body(rig, teile)`, das sie zu einem Netz mit Gewichten verschmilzt. */
    sdf: typeof shapes & { body: typeof body };
  }
}
export const extend: KitExtension = () => ({ sdf: { ...shapes, body } });
