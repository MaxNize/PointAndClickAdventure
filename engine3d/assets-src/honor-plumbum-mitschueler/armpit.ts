// Unter der Achsel liegt das Tuch im Stand gestaucht und verdeckt. Zu sehen ist es nur am gehobenen Arm: Für ihn gelten dort die Normalen.
import { Matrix3, Matrix4, type Vector3 } from "three";
import { v3, type FreshPart } from "../kit/figur/shape.ts";
import { bend } from "../kit/import/bend.ts";
import { poser } from "../kit/import/pose.ts";
import type { Source } from "../kit/import/read.ts";

/** In diesem Augenblick ist der Arm ganz oben */
const RAISED = { clip: "winken", at: 0.4 };
const vec = (list: ArrayLike<number>, i: number): Vector3 => v3(list[i * 3]!, list[i * 3 + 1]!, list[i * 3 + 2]!);
/** Glatte Normalen der Fläche an den Orten `at`. Punkte an derselben Stelle der Ruheform teilen sich eine: So bleibt die Naht unsichtbar */
function smoothed(part: FreshPart, at: ArrayLike<number>): Vector3[] {
  const keys = Array.from({ length: part.position.length / 3 }, (_, i) => vec(part.position, i).toArray().map((v) => Math.round(v * 1e6)).join()), sums = new Map(keys.map((key) => [key, v3(0, 0, 0)] as const));
  for (let t = 0; t < part.index.length; t += 3) {
    const ids = [...part.index.subarray(t, t + 3)], [a, b, c] = ids.map((i) => vec(at, i)) as [Vector3, Vector3, Vector3], face = b.sub(a).cross(c.sub(a));
    for (const i of ids) sums.get(keys[i]!)!.add(face);
  }
  return keys.map((key) => sums.get(key)!.clone().normalize());
}
/** Drehung, die die Gewichte eines Punkts aus der Haltung machen */
function turnOf({ joint, weight }: FreshPart, pose: ArrayLike<number>, i: number): Matrix3 {
  const sum = new Array<number>(16).fill(0);
  for (let k = 0; k < 4; k++) for (let e = 0; e < 16; e++) sum[e]! += weight[i * 4 + k]! * pose[joint[i * 4 + k]! * 16 + e]!;
  return new Matrix3().setFromMatrix4(new Matrix4().fromArray(sum));
}
/** `share` sagt je Punkt, wie weit die Normale des gehobenen Arms gilt, 0 bis 1 */
export function lightRaised(source: Source, part: FreshPart, share: (i: number) => number): FreshPart {
  const pose = poser(source)(RAISED), wanted = smoothed(part, bend(part, pose)), normal = part.normal.slice();
  wanted.forEach((n, i) => { const own = share(i); if (own > 0) n.applyMatrix3(turnOf(part, pose, i).invert()).normalize().lerp(vec(normal, i), 1 - own).normalize().toArray(normal, i * 3); });
  return { ...part, normal };
}
