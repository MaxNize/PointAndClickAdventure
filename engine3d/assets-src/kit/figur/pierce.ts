// Misst für Tests, ob ein Ärmel durch ein Tuch sticht (`outsideOf` in touch.ts). Das Ergebnis stimmt aus jeder Richtung gesehen und
// auch, wenn der Unterarm vor dem Tuch steht: Dort kommt er unter dem Saum hervor und schneidet nichts.
import { Matrix4, Triangle, Vector3 } from "three";
import type { Source, SourcePart } from "../import/read.ts";
import type { FreshPart, Surface } from "./shape.ts";
import { joint, SIDES, type Side } from "./limbs.ts";
import { createSleeve, hitsOn, outsideOf } from "./touch.ts";
import type { Skin } from "./weights.ts";

export type Pierced = { /** So weit liegt der ärgste Punkt vor dem Tuch, in Metern */ depth: number; /** Punkte, die mehr als 2 mm davor liegen */ count: number; /** Länge des Saums gegen die Ruhe */ hem: number; /** So hoch steht das Tuch einer Seite über der höchsten Stelle ihres Arms, in Metern */ above: number };
const SEEN = 0.002, GRID = [80, 16] as const;

/** Tuch als Raster mit Gewichten. Gibt je Haltung die Punkte in Weltmaßen */
function createSheet({ bones, inverses }: Pick<Source, "bones" | "inverses">, surface: Surface, skin: Skin) {
  const [nu, nv] = GRID, w = nu + 1, rest = Array.from({ length: w * (nv + 1) }, (_, i) => surface((i % w) / nu, Math.floor(i / w) / nv)), bound = rest.map((p, i) => skin(p, i)), used = [...new Set(bound.flatMap((b) => b.map(([j]) => j)))], faces: number[] = [], q = new Vector3();
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; faces.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const hem = (at: ArrayLike<number>) => { let s = 0; for (let i = nv * w; i < nv * w + nu; i++) s += Math.hypot(at[i * 3]! - at[i * 3 + 3]!, at[i * 3 + 1]! - at[i * 3 + 4]!, at[i * 3 + 2]! - at[i * 3 + 5]!); return s; };
  const still = hem(rest.flatMap((p) => p.toArray()));
  /** Höchster Punkt der unteren Hälfte des Tuchs auf einer Seite. Die Figur steht dabei am Ursprung */
  const top = (at: ArrayLike<number>, side: Side) => rest.reduce((m, p, i) => (i >= (nv / 2) * w && p.x * (side === "l" ? -1 : 1) > 0.05 ? Math.max(m, at[i * 3 + 1]!) : m), -Infinity);
  return { faces, top, hem: (at: ArrayLike<number>) => hem(at) / still, pose(): Float64Array {
    const place = new Map(used.map((b) => [b, new Matrix4().multiplyMatrices(bones[b]!.matrixWorld, inverses[b]!)])), at = new Float64Array(rest.length * 3);
    rest.forEach((p, i) => { for (const [b, share] of bound[i]!) { q.copy(p).applyMatrix4(place.get(b)!); at[i * 3]! += q.x * share; at[i * 3 + 1]! += q.y * share; at[i * 3 + 2]! += q.z * share; } });
    return at;
  } };
}
/** Abstand eines Punkts vom Tuch */
function farFrom(at: ArrayLike<number>, faces: readonly number[], p: Vector3): number {
  const t = new Triangle(), near = new Vector3(), read = (v: Vector3, i: number) => v.set(at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!);
  let best = Infinity;
  for (let i = 0; i < faces.length; i += 3) { read(t.a, faces[i]!); read(t.b, faces[i + 1]!); read(t.c, faces[i + 2]!); best = Math.min(best, t.closestPointToPoint(p, near).distanceTo(p)); }
  return best;
}

/** Misst in der jetzigen Haltung, Weltlagen müssen aktuell sein. `every`: nur jeder wievielte Punkt des Ärmels */
export function createPierce(source: Pick<Source, "bones" | "inverses">, sleeve: SourcePart, surface: Surface, skin: Skin, every = 2): () => Pierced {
  const sheet = createSheet(source, surface, skin), read = createSleeve(source, sleeve, every, true), at = (name: string) => joint(source, name).getWorldPosition(new Vector3());
  return () => {
    const cloth = sheet.pose(), sleeves = read(), far = outsideOf(cloth, sheet.faces, sleeves, at("chest").lerp(at("neck"), 0.5)).map(({ p }) => farFrom(cloth, sheet.faces, p));
    return { depth: Math.max(0, ...far), count: far.filter((d) => d > SEEN).length, hem: sheet.hem(cloth), above: Math.max(...SIDES.map((s) => sheet.top(cloth, s) - Math.max(...Object.values(sleeves.arms[s]).map((p) => p.y)))) };
  };
}

/** Schnitte je Strähne von der Wurzel zur Spitze, je Schnitt seine Punkte. Die zweite UV sagt, wo ein Punkt sitzt und zu welcher Strähne er gehört */
function cutsOf({ second }: Pick<FreshPart, "second">): number[][][] {
  const all = new Map<number, Map<number, number[]>>();
  for (let i = 0; i < second!.length / 2; i++) { const t = second![i * 2]!, id = second![i * 2 + 1]!, one = all.get(id) ?? all.set(id, new Map()).get(id)!; (one.get(t) ?? one.set(t, []).get(t)!).push(i); }
  return [...all.values()].map((one) => [...one].sort(([a], [b]) => a - b).map(([, points]) => points));
}
/** Zählt Strähnen, die in der jetzigen Haltung durch das Tuch gehen und mit der Spitze darunter stecken. `below`: Höhe in der Bindehaltung, ab der das Haar über dem Tuch hängt */
export function createStrandPierce(source: Pick<Source, "bones" | "inverses">, hair: FreshPart, surface: Surface, skin: Skin, below: number): () => number {
  const sheet = createSheet(source, surface, skin), strands = cutsOf(hair).map((cuts) => cuts.filter((points) => hair.position[points[0]! * 3 + 1]! < below)).filter((cuts) => cuts.length > 1), v = new Vector3();
  return () => {
    const cloth = sheet.pose(), place = source.bones.map((b, i) => new Matrix4().multiplyMatrices(b.matrixWorld, source.inverses[i]!));
    const at = (i: number, out: Vector3) => { for (let k = 0; k < 4; k++) { const w = hair.weight[i * 4 + k]!; if (w) out.addScaledVector(v.fromArray(hair.position, i * 3).applyMatrix4(place[hair.joint[i * 4 + k]!]!), w); } return out; };
    return strands.filter((cuts) => {
      const line = cuts.map((points) => points.reduce((sum, i) => at(i, sum), new Vector3()).divideScalar(points.length));
      return line.slice(1).reduce((n, p, k) => n + hitsOn(cloth, sheet.faces, line[k]!, p).length, 0) % 2 === 1;
    }).length;
  };
}
