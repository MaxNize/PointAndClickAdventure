// Iuvares freier Ärmel sitzt an einem engen Armloch. Winkt er, hebt sich der Arm um gut achtzig Grad und dreht sich dabei um sich selbst. Das Tuch
// am Ansatz müsste beides auf wenigen Zentimetern mitmachen und fiele zu einem Keil zusammen. Dafür trägt er dort zwei Gelenke mehr, beide am
// Ort von `upperarm_r`: `cap_r` hängt am Schultergürtel und hebt sich halb so weit wie der Arm, `sleeve_r` hängt am Arm und nimmt den größten
// Teil seiner Eigendrehung zurück. So bleibt der Ansatz rund, und das Tuch verdreht sich erst zum Ellbogen hin. Der Arm bewegt sich wie zuvor.
import { Bone, Quaternion, QuaternionKeyframeTrack, type Vector3, VectorKeyframeTrack } from "three";
import { v3 } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";

export const CAP = "cap_r", SLEEVE = "sleeve_r";
const ARM = "upperarm_r", ELBOW = "forearm_r", HALF = 0.5;
/** Anteil der Eigendrehung nach innen, den der Ansatz mitmacht. Nach außen macht er sie ganz mit: So liegt der Ärmel im Stand und im Gang */
const INWARD = 0.25;
/** So weit schiebt sich das Tuch oben auf der Schulter bei waagrechtem Arm nach oben, in Metern. Es wächst mit dem Quadrat der Hebung */
const LIFT = 0.014;
const liftAt = (swing: Quaternion): number => LIFT * (swing.angleTo(new Quaternion()) / (Math.PI / 2)) ** 2;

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
      const turned = poses.flatMap(({ swing, kept }) => rest.clone().multiply(new Quaternion().slerp(swing, HALF)).multiply(about(kept * HALF)).toArray());
      const lifted = poses.flatMap(({ swing }) => arm.position.clone().add(v3(0, liftAt(swing), 0)).toArray()), untwisted = poses.flatMap(({ twist, kept }) => about(kept - twist).toArray());
      next.tracks = [...clip.tracks, new QuaternionKeyframeTrack(`${CAP}.quaternion`, track.times, turned), new VectorKeyframeTrack(`${CAP}.position`, track.times, lifted), new QuaternionKeyframeTrack(`${SLEEVE}.quaternion`, track.times, untwisted)];
    }
    next.userData = clip.userData;
    return next;
  });
  return { ...source, bones: [...source.bones, cap, sleeve], inverses: [...source.inverses, source.inverses[at]!.clone(), source.inverses[at]!.clone()], clips };
}
