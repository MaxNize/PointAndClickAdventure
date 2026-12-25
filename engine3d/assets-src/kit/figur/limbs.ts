// Was unter einem Umhang steckt: Arme mit Ärmel und Hand als Strecken mit Halbmesser, der Rumpf als Umriss je Höhe und Winkel.
// Gemessen an den Teilen der Figur, gerechnet im Raum der Brust.
import { Vector3, type Object3D } from "three";
import type { Source, SourcePart } from "../import/read.ts";
import { AIR, gapTo, type Limb } from "./drape.ts";

type Bones = Pick<Source, "bones">;
export type Side = "l" | "r";
export const SIDES = ["l", "r"] as const;
/** Stellen je Glied, an denen der Halbmesser steht. Hand in Metern, ihre Länge als Vielfaches der Strecke bis zum Mittelfinger */
const PLACES = 12, HAND = { radius: 0.024, long: 1.9 };

export const joint = ({ bones }: Bones, name: string): Object3D => bones.find((b) => b.name === name)!;
/** Ort eines Gelenks im Raum der Brust */
export const seen = (source: Bones, name: string): Vector3 => joint(source, "chest").worldToLocal(joint(source, name).getWorldPosition(new Vector3()));

/** Gewicht eines Punkts an einem Gelenk */
function weightOn({ joint: j, weight }: SourcePart, i: number, bone: number): number { let s = 0; for (let k = i * 4; k < i * 4 + 4; k++) if (j[k] === bone) s += weight[k]!; return s; }
/** Größter Halbmesser des Ärmels je Stelle, aus den Punkten, die vor allem an diesem Knochen hängen */
function girth(source: Bones, sleeve: SourcePart, from: string, a: Vector3, b: Vector3): Float64Array {
  const out = new Float64Array(PLACES + 1), d = b.clone().sub(a), bone = source.bones.findIndex((o) => o.name === from), into = joint(source, "chest").matrixWorld.clone().invert(), p = new Vector3();
  for (let i = 0; i < sleeve.position.length / 3; i++) {
    if (weightOn(sleeve, i, bone) < 0.6) continue;
    const t = p.fromArray(sleeve.position, i * 3).applyMatrix4(into).sub(a).dot(d) / d.lengthSq(), k = Math.round(Math.min(1, Math.max(0, t)) * PLACES), r = p.addScaledVector(d, -t).length();
    for (const j of [k - 1, k, k + 1]) if (j >= 0 && j <= PLACES) out[j] = Math.max(out[j]!, r);
  }
  return out;
}
/** Kein Glied ist dicker, als das Tuch in Ruhe Platz lässt: Hängende Arme bewegen es nicht. */
function fitted(limb: Limb, cloth: readonly Vector3[]): Limb {
  const r = Float64Array.from(limb.r), d = limb.b.clone().sub(limb.a), bare = { ...limb, r: new Float64Array(PLACES + 1) }, way = new Vector3();
  for (const p of cloth) {
    const t = Math.min(1, Math.max(0, way.copy(p).sub(limb.a).dot(d) / d.lengthSq())) * PLACES, room = gapTo(bare, p, way) - AIR;
    for (const k of [Math.floor(t), Math.ceil(t)]) r[k] = Math.min(r[k]!, room);
  }
  return { ...limb, r };
}

/** Arme und Hände in der jetzigen Haltung. `cloth`: Punkte des Tuchs in Ruhe, `sleeve`: das Teil mit den Ärmeln */
export function createLimbs(source: Bones, sleeve: SourcePart, cloth: readonly Vector3[]): () => (Limb & { hand: boolean })[] {
  const ways = SIDES.flatMap((s) => [[`upperarm_${s}`, `forearm_${s}`], [`forearm_${s}`, `hand_${s}`], [`hand_${s}`, `middle_${s}_0`]] as const);
  const ends = ([from, to]: readonly [string, string]) => { const a = seen(source, from), b = seen(source, to); return { a, b: from.startsWith("hand") ? b.sub(a).multiplyScalar(HAND.long).add(a) : b }; };
  const radii = ways.map((way) => { const { a, b } = ends(way); return fitted({ a, b, r: way[0].startsWith("hand") ? new Float64Array(PLACES + 1).fill(HAND.radius) : girth(source, sleeve, way[0], a, b) }, cloth).r; });
  return () => ways.map((way, i) => ({ ...ends(way), r: radii[i]!, hand: way[0].startsWith("hand") }));
}

const ROUND = 24, HIGH = 14;
/** Abstand zum Rumpf: größter Halbmesser von Hemd und Mieder je Höhe und Winkel, mit `air` Metern Luft */
export function createTrunk(source: Bones, shell: readonly SourcePart[], air: number): (p: Vector3, out: Vector3) => number {
  const low = seen(source, "spine").y, high = seen(source, "neck").y, table = new Float64Array((HIGH + 1) * ROUND), own = new Set(source.bones.flatMap((b, i) => (/^(hips|spine|chest)$/.test(b.name) ? [i] : []))), into = joint(source, "chest").matrixWorld.clone().invert(), q = new Vector3();
  const row = (y: number) => ((y - low) / (high - low)) * HIGH, column = (p: Vector3) => (Math.atan2(p.x, p.z) / (2 * Math.PI) + 1) * ROUND;
  for (const part of shell) for (let i = 0; i < part.position.length / 3; i++) {
    const j = row(q.fromArray(part.position, i * 3).applyMatrix4(into).y);
    if (j < 0 || j > HIGH || [...own].reduce((s, b) => s + weightOn(part, i, b), 0) < 0.8) continue;
    for (const k of [Math.floor(j), Math.ceil(j)]) { const c = k * ROUND + (Math.round(column(q)) % ROUND); table[c] = Math.max(table[c]!, Math.hypot(q.x, q.z)); }
  }
  return (p, out) => {
    const j = row(p.y), x = column(p), i = Math.floor(x), far = Math.hypot(p.x, p.z);
    if (j < 0 || j > HIGH) return 1;
    const base = Math.round(j) * ROUND, r = table[base + (i % ROUND)]! * (1 - x + i) + table[base + ((i + 1) % ROUND)]! * (x - i);
    out.set(p.x / far, 0, p.z / far);
    return far - r - air;
  };
}
