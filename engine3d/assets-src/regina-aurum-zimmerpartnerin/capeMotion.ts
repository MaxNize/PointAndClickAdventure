// Bewegung des Umhangs. Er liegt auf dem Arm und fällt davor und dahinter: Hebt sich der Arm, heben sich die Ansätze der Tuchbahnen
// (`umhang_N`) mit, und die Bahnen drehen starr. Hinge das Tuch wie in der Vorlage am Oberarm selbst, mischte die Haut zwei weit
// verdrehte Knochen: Es schrumpfte auf zwei Drittel, die Borte wurde zum Wulst.
import { AnimationMixer, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack, type AnimationClip, type Object3D } from "three";
import { fail, type Source } from "../kit/import/read.ts";
import type { Skin } from "../kit/figur/weights.ts";
import { smooth, wrap } from "../kit/figur/shape.ts";

const DEG = Math.PI / 180;
/** Tuchbahnen von rechts vorn über den Rücken nach links vorn: Winkel ihres Ansatzes und wie stark sie dem Arm ihrer Seite folgen */
const LANES = [{ at: 78, share: 1, side: "r" }, { at: 118, share: 0.9, side: "r" }, { at: 161, share: 0.55, side: "r" }, { at: 199, share: 0.55, side: "l" }, { at: 242, share: 0.9, side: "l" }, { at: 282, share: 1, side: "l" }] as const;
/** Anteil, mit dem das Tuch einem gesenkten Arm folgt, und was dazukommt, sobald der Arm waagerecht darunter liegt und es trägt */
const LOOSE = 0.43, CARRIED = 30 * DEG, FROM = 72 * DEG, TO = 98 * DEG;
/** Drehung des Tuchs, wenn der Oberarm um `swing` aus der Ruhe gedreht ist */
export const liftOf = (swing: number): number => LOOSE * swing + CARRIED * smooth(FROM, TO, swing);

/** Gewichte aus Höhe und Winkel: am Hals die Brust, zum Saum hin die Bahnen, vorn an der Öffnung bleibt ein Rest an der Brust */
export function capeSkin(bone: (name: string) => number): Skin {
  const chest = bone("chest"), lanes = LANES.map((_, i) => bone(`umhang_${i}_0`));
  return (p) => {
    const turn = ((Math.atan2(p.x, p.z + 0.004) / DEG) + 360) % 360, i = LANES.findIndex((l) => l.at > turn), next = i < 0 ? LANES.length : i;
    const falls = smooth(1.284, 1.21, p.y), front = Math.abs(wrap(turn * DEG)) / DEG, keep = 0.25 * smooth(66, 34, front), share = falls * (1 - keep);
    if (next === 0 || next === LANES.length) return [[chest, 1 - share], [lanes[next === 0 ? 0 : LANES.length - 1]!, share]];
    const from = LANES[next - 1]!.at, k = (turn - from) / (LANES[next]!.at - from);
    return [[chest, 1 - share], [lanes[next - 1]!, share * (1 - k)], [lanes[next]!, share * k]];
  };
}

/** Spuren für die Ansätze der Bahnen in jedem Clip, aus der Haltung der Oberarme gerechnet */
export function withCape({ root, bones, clips }: Pick<Source, "root" | "bones" | "clips">): AnimationClip[] {
  const bone = (name: string): Object3D => bones.find((b) => b.name === name)!, chest = bone("chest"), home = bones.map((b) => [b, b.position.clone(), b.quaternion.clone()] as const);
  if (!root.getObjectByName("chest")) fail("figure.skin-mismatch", "der Umhang findet das Skelett nicht unter `source.root`, `withCape` gehört vor `bindFigure`");
  const lanes = LANES.map(({ at, share, side }, i) => ({ /** Achse, um die diese Bahn nach außen kippt */ tilt: new Vector3(-Math.cos(at * DEG), 0, Math.sin(at * DEG)), anchor: bone(`umhang_${i}`), rest: bone(`umhang_${i}`).quaternion.clone(), place: bone(`umhang_${i}`).position.clone(), share, side })), into = new Quaternion(), swing = new Quaternion(), from = new Vector3(), to = new Vector3();
  /** Richtung des Oberarms, von der Brust aus gesehen */
  const arm = (side: "l" | "r", out: Vector3) => { bone(`upperarm_${side}`).getWorldPosition(from); return bone(`forearm_${side}`).getWorldPosition(out).sub(from).normalize().applyQuaternion(chest.getWorldQuaternion(into).invert()); };
  /** Ort des Schultergelenks in der Brust: Beim Heben steigt es mit dem Schlüsselbein */
  const joint = (side: "l" | "r", out: Vector3) => chest.worldToLocal(bone(`upperarm_${side}`).getWorldPosition(out));
  root.updateWorldMatrix(true, true);
  const seat = { l: joint("l", new Vector3()), r: joint("r", new Vector3()) };
  const hang = { l: arm("l", new Vector3()), r: arm("r", new Vector3()) };
  const done = clips.map((clip) => {
    const mixer = new AnimationMixer(root), action = mixer.clipAction(clip).play(), count = Math.max(2, Math.ceil(clip.duration * 20)), times = Array.from({ length: count + 1 }, (_, i) => (i / count) * clip.duration), turns = lanes.map((): number[] => []), places = lanes.map((): number[] => []);
    for (const time of times) {
      action.time = Math.min(time, clip.duration - 1e-5); mixer.update(0); root.updateWorldMatrix(true, true);
      lanes.forEach(({ rest, place, tilt, share, side }, i) => {
        swing.setFromUnitVectors(hang[side], arm(side, to));
        const angle = 2 * Math.acos(Math.min(1, Math.abs(swing.w))), way = new Vector3(swing.x, swing.y, swing.z).multiplyScalar(Math.sign(swing.w) || 1);
        way.setLength(way.lengthSq() > 1e-12 ? liftOf(angle) * share : 0);
        // Nach innen kippt keine Bahn: Streckt sie den Arm nach vorn, zöge er die hinteren sonst durch den Rücken
        way.addScaledVector(tilt, -Math.min(0, way.dot(tilt)));
        const turned = way.length();
        if (turned > 1e-6) swing.setFromAxisAngle(way.divideScalar(turned), turned); else swing.identity();
        turns[i]!.push(...swing.multiply(rest).toArray());
        places[i]!.push(...joint(side, to).sub(seat[side]).multiplyScalar(share).add(place).toArray());
      });
    }
    mixer.stopAllAction(); mixer.uncacheRoot(root);
    for (const [b, p, q] of home) { b.position.copy(p); b.quaternion.copy(q); }
    const next = clip.clone(); next.userData = clip.userData;
    next.tracks.push(...lanes.flatMap(({ anchor }, i) => [new QuaternionKeyframeTrack(`${anchor.name}.quaternion`, times, turns[i]!), new VectorKeyframeTrack(`${anchor.name}.position`, times, places[i]!)]));
    return next;
  });
  root.updateWorldMatrix(true, true);
  return done;
}
