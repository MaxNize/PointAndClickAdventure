// Wo der Ärmel an ein Tuch stößt. Jeder Punkt des Ärmels hat einen Fußpunkt auf der Achse seines Arms. Schneidet die Strecke vom Fuß
// zum Punkt das Tuch, liegt der Punkt außerhalb. Das gilt in jeder Haltung, auch bei erhobenem Arm und wenn die Hand vor dem Tuch steht.
import { Matrix4, Vector3 } from "three";
import type { Source, SourcePart } from "../import/read.ts";
import { joint, SIDES, type Side } from "./limbs.ts";

/** Dreieck des Tuchs, das getroffen ist, Anteile seiner Ecken, Anteil der Strecke */
export type Hit = { triangle: number; u: number; v: number; share: number };
/** Alle Treffer der Strecke von `a` nach `b` auf ein Netz. `at` Punkte, `faces` Dreiecke */
export function hitsOn(at: ArrayLike<number>, faces: ArrayLike<number>, a: Vector3, b: Vector3): Hit[] {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, hits: Hit[] = [], length = Math.sqrt(dx * dx + dy * dy + dz * dz), mx = a.x + dx / 2, my = a.y + dy / 2, mz = a.z + dz / 2;
  for (let t = 0; t < faces.length; t += 3) {
    const A = faces[t]! * 3, B = faces[t + 1]! * 3, C = faces[t + 2]! * 3, ax = at[A]!, ay = at[A + 1]!, az = at[A + 2]!, e1x = at[B]! - ax, e1y = at[B + 1]! - ay, e1z = at[B + 2]! - az, e2x = at[C]! - ax, e2y = at[C + 1]! - ay, e2z = at[C + 2]! - az;
    // Zu weit weg: die längste Kante ab der Ecke und die halbe Strecke reichen nicht
    const far = Math.sqrt((mx - ax) ** 2 + (my - ay) ** 2 + (mz - az) ** 2) - length / 2;
    if (far > 0 && far * far > Math.max(e1x * e1x + e1y * e1y + e1z * e1z, e2x * e2x + e2y * e2y + e2z * e2z)) continue;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz, sx = a.x - ax, sy = a.y - ay, sz = a.z - az, u = (sx * px + sy * py + sz * pz) / det;
    if (!(u >= 0 && u <= 1)) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) / det, share = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (v >= 0 && u + v <= 1 && share > 0 && share < 1) hits.push({ triangle: t, u, v, share });
  }
  return hits;
}

export type Arm = { shoulder: Vector3; elbow: Vector3; wrist: Vector3 };
export type SleevePoint = { p: Vector3; /** Fußpunkt auf der Achse */ foot: Vector3; side: Side; lower: boolean; /** Lage des Fußes auf Ober- oder Unterarm, 0 bis 1 */ along: number };
/** Punkte des Ärmels in der jetzigen Haltung, im Raum der Welt. `every`: nur jeder wievielte. `lower`: auch der Unterarm */
export function createSleeve({ bones, inverses }: Pick<Source, "bones" | "inverses">, { position, joint: j, weight }: SourcePart, every: number, lower: boolean): () => { points: SleevePoint[]; arms: Record<Side, Arm> } {
  const kind = bones.map((b) => /^(shoulder|upperarm|forearm)_([lr])$/.exec(b.name)), used = new Set<number>(), picked: { i: number; side: Side; lower: boolean }[] = [];
  for (let i = 0; i < position.length / 3; i++) {
    let best = i * 4;
    for (let k = best + 1; k < i * 4 + 4; k++) if (weight[k]! > weight[best]!) best = k;
    const found = kind[j[best]!];
    if (found && (lower || found[1] !== "forearm")) picked.push({ i, side: found[2] as Side, lower: found[1] === "forearm" });
  }
  const kept = picked.filter((_, k) => k % every === 0), q = new Vector3(), axis = new Vector3(), at = (name: string) => joint({ bones }, name).getWorldPosition(new Vector3());
  for (const { i } of kept) for (let k = i * 4; k < i * 4 + 4; k++) if (weight[k]) used.add(j[k]!);
  return () => {
    const place = new Map([...used].map((b) => [b, new Matrix4().multiplyMatrices(bones[b]!.matrixWorld, inverses[b]!)])), arms = Object.fromEntries(SIDES.map((s) => [s, { shoulder: at(`upperarm_${s}`), elbow: at(`forearm_${s}`), wrist: at(`hand_${s}`) }])) as Record<Side, Arm>;
    return { arms, points: kept.map(({ i, side, lower: low }) => {
      const p = new Vector3(), { shoulder, elbow, wrist } = arms[side], [from, to] = low ? [elbow, wrist] : [shoulder, elbow];
      for (let k = i * 4; k < i * 4 + 4; k++) if (weight[k]) p.addScaledVector(q.fromArray(position, i * 3).applyMatrix4(place.get(j[k]!)!), weight[k]!);
      const along = Math.min(1, Math.max(0, q.copy(p).sub(from).dot(axis.copy(to).sub(from)) / axis.lengthSq()));
      return { p, foot: axis.multiplyScalar(along).add(from).clone(), side, lower: low, along };
    }) };
  };
}

/** Punkte des Ärmels, die vor dem Tuch liegen. Gezählt wird jeder Schnitt auf dem Weg Brust, Schulter, Achse des Arms, Punkt: eine
 *  ungerade Zahl heißt draußen. `heart`: Mitte der Brust */
export function outsideOf(at: ArrayLike<number>, faces: ArrayLike<number>, { points, arms }: ReturnType<ReturnType<typeof createSleeve>>, heart: Vector3): SleevePoint[] {
  const cuts = (a: Vector3, b: Vector3) => hitsOn(at, faces, a, b).map((h) => h.share), before = (list: readonly number[], along: number) => list.filter((c) => c < along).length;
  const axes = Object.fromEntries(SIDES.map((s) => { const { shoulder, elbow, wrist } = arms[s]; return [s, { first: cuts(heart, shoulder).length, upper: cuts(shoulder, elbow), fore: cuts(elbow, wrist) }]; })) as Record<Side, { first: number; upper: number[]; fore: number[] }>;
  return points.filter(({ p, foot, side, lower, along }) => { const { first, upper, fore } = axes[side], passed = lower ? upper.length + before(fore, along) : before(upper, along); return (first + passed + cuts(foot, p).length) % 2 === 1; });
}
