// Honors Hemdärmel kommt aus dem engen Armloch der Weste. Winkt er, hebt sich der Arm um gut achtzig Grad und dreht sich dabei um sich selbst.
// Das Tuch am Ansatz müsste beides auf wenigen Zentimetern mitmachen und fiele zusammen. Dafür trägt er zwei Gelenke mehr, beide am Ort von
// `upperarm_r`: `cap_r` hängt am Schultergürtel und hebt sich halb so weit wie der Arm, `sleeve_r` hängt am Arm und nimmt den größten Teil
// seiner Eigendrehung zurück. Der obere Rand des Armlochs geht mit `cap_r` mit. Der Arm selbst bewegt sich wie zuvor.
import { Bone, Quaternion, QuaternionKeyframeTrack, type Vector3, VectorKeyframeTrack } from "three";
import { mix, smooth, v3, type FreshPart } from "../kit/figur/shape.ts";
import { weighted } from "../kit/figur/weights.ts";
import type { Source } from "../kit/import/read.ts";
import { HOLE } from "./vest.ts";

export const CAP = "cap_r", SLEEVE = "sleeve_r";
const ARM = "upperarm_r", ELBOW = "forearm_r", HALF = 0.5;
/** Anteil der Eigendrehung nach innen, den der Ansatz mitmacht. Nach außen macht er sie ganz mit: So liegt der Ärmel im Stand und im Gang */
const INWARD = 0.25;
/** So weit schiebt sich das Tuch auf der Schulter am ganz gehobenen Arm nach oben, in Metern */
const LIFT = 0.028;
/** Wie weit die Schulter dem Arm folgt, 0 bis 1. Bis 20 Grad gar nicht: Im Stand und im Gang liegt die Weste still */
const NEAR = Math.PI / 9, HIGH = Math.PI * 0.42;
const followAt = (swing: Quaternion): number => smooth(NEAR, HIGH, swing.angleTo(new Quaternion()));

/** Zerlegt eine Drehung in den Schwenk des Arms und die Drehung um seine eigene Achse, in Radiant */
function split(turn: Quaternion, axis: Vector3): { swing: Quaternion; twist: number } {
  const twist = Math.atan2(axis.x * turn.x + axis.y * turn.y + axis.z * turn.z, turn.w) * 2, near = Math.atan2(Math.sin(twist), Math.cos(twist));
  return { swing: turn.clone().multiply(new Quaternion().setFromAxisAngle(axis, -twist)), twist: near };
}

export function withShoulder(source: Source): Source {
  const at = source.bones.findIndex((b) => b.name === ARM), arm = source.bones[at]!, rest = arm.quaternion.clone(), back = rest.clone().invert(), axis = source.bones.find((b) => b.name === ELBOW)!.position.clone().normalize(), about = (angle: number) => new Quaternion().setFromAxisAngle(axis, angle);
  const [cap, sleeve] = [CAP, SLEEVE].map((name) => Object.assign(new Bone(), { name })) as [Bone, Bone];
  cap.position.copy(arm.position); cap.quaternion.copy(rest);
  arm.parent!.add(cap); arm.add(sleeve); arm.parent!.updateWorldMatrix(true, true);
  const clips = source.clips.map((clip) => {
    const track = clip.tracks.find((t) => t.name === `${ARM}.quaternion`), next = clip.clone();
    if (track) {
      const poses = Array.from(track.times, (_, i) => { const { swing, twist } = split(back.clone().multiply(new Quaternion().fromArray(track.values, i * 4)), axis); return { swing, twist, kept: twist < 0 ? twist * INWARD : twist }; });
      const turned = poses.flatMap(({ swing }) => rest.clone().multiply(new Quaternion().slerp(swing, HALF * followAt(swing))).toArray());
      const pushed = poses.flatMap(({ swing }) => arm.position.clone().add(v3(0, LIFT * followAt(swing), 0)).toArray()), untwisted = poses.flatMap(({ twist, kept }) => about(kept - twist).toArray());
      next.tracks = [...clip.tracks, new QuaternionKeyframeTrack(`${CAP}.quaternion`, track.times, turned), new VectorKeyframeTrack(`${CAP}.position`, track.times, pushed), new QuaternionKeyframeTrack(`${SLEEVE}.quaternion`, track.times, untwisted)];
    }
    next.userData = clip.userData;
    return next;
  });
  return { ...source, bones: [...source.bones, cap, sleeve], inverses: [...source.inverses, source.inverses[at]!.clone(), source.inverses[at]!.clone()], clips };
}

/** Wie weit das Tuch am Rand des Armlochs mit `cap_r` mitgeht: oben auf der Schulter am meisten, unter der Achsel kaum */
const TOP = 0.42, SIDE = 0.3, LOW = 0.1;
/** Anteil von `cap_r` an einer Stelle des Rumpfs, nach dem Abstand vom Armloch seiner linken Seite. Vorn endet er vor der Plakette: Sie ist aus Metall und biegt sich nicht */
export function capShare(x: number, y: number, z: number): number {
  if (x <= 0) return 0;
  const high = (y - (HOLE.top + HOLE.low) / 2) / ((HOLE.top - HOLE.low) / 2), wide = z / 0.041, far = Math.hypot(high, wide), up = high / Math.max(far, 1e-6);
  return mix(mix(LOW, SIDE, smooth(-0.9, 0.1, up)), TOP, smooth(0.1, 0.9, up)) * smooth(mix(1.65, 1.3, smooth(0.3, 0.8, wide / Math.max(far, 1e-6))), 1, far) * smooth(0.02, 0.045, x);
}
/** Ein Teil auf dem Rumpf geht am Armloch mit der Schulter mit. Was weiter weg sitzt, bleibt, wie es ist */
export function lifted(source: Source, part: FreshPart): FreshPart {
  const cap = source.bones.findIndex((b) => b.name === CAP), shares = Array.from({ length: part.position.length / 3 }, (_, i) => capShare(part.position[i * 3]!, part.position[i * 3 + 1]!, part.position[i * 3 + 2]!));
  if (cap < 0 || !shares.some((own) => own > 0)) return part;
  return { ...part, ...weighted(part.position, (_, i) => { const own = shares[i]!; return [[cap, own], ...[0, 1, 2, 3].map((k) => [part.joint[i * 4 + k]!, part.weight[i * 4 + k]! * (1 - own)] as const)]; }) };
}
