// Neue Bewegungen auf dem Skelett einer gelieferten Figur. Ausgangspunkt ist immer eine Haltung aus ihren Clips, dazu kommen Drehungen,
// Arme und Füße an einem Ort und Finger, die sie schon gezeigt hat. So stehen Anfang und Ende genau wie bei ihren eigenen Clips.
import { AnimationClip, AnimationMixer, Euler, Matrix4, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack, type Bone, type KeyframeTrack } from "three";
import { setWorldQuaternion, solveTwoBone } from "../../../src/world/ik.ts";
import { fail, type Source } from "./read.ts";

export type Side = "l" | "r";
export type Turns = ReadonlyMap<string, Quaternion>;
export const FINGERS = ["thumb", "index", "middle", "ring", "pinky"] as const;
const RAD = Math.PI / 180, FRONT = new Vector3(0, 0, 1), BACK = new Vector3(0, 0, -1);
/** So viel der Handdrehung übernimmt der Unterarm, der Rest bleibt im Handgelenk. Wert der Lieferungen. */
const FOREARM_SHARE = 0.45;

export const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const mix = (a: number, b: number, w: number) => a + (b - a) * w;
/** Drehung in Grad, Reihenfolge wie in den Lieferungen (`yxz`). */
export const yxz = (x: number, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x * RAD, y * RAD, z * RAD, "YXZ"));
/** Weltdrehung einer Hand aus der Richtung der Finger und der Richtung, in die die Handfläche zeigt. */
export function facing(side: Side, fingers: Vector3, palm: Vector3): Quaternion {
  const y = fingers.clone().normalize().negate(), p = palm.clone().addScaledVector(y, -palm.dot(y)).normalize(), x = side === "r" ? p.negate() : p, z = x.clone().cross(y);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}

export type Stage = {
  bone(name: string): Bone;
  /** Stellt die Figur in einen Augenblick eines Clips. */
  load(clip: string, t: number): void;
  /** Drehungen aller Gelenke in einem Augenblick, z. B. für die Finger. */
  read(clip: string, t: number): Turns;
  /** Dreht ein Gelenk zusätzlich, Grad. */
  turn(name: string, x: number, y?: number, z?: number): void;
  /** Weltlage eines Gelenks. */
  at(name: string): Vector3;
  world(name: string): Quaternion;
  /** Merkt sich, wo die Füße stehen, und stellt sie nach einer Bewegung der Hüfte wieder dorthin. */
  holdFeet(): () => void;
  /** Fußgelenk an einen Ort, Fuß in eine Weltdrehung, Knie in eine Richtung. */
  foot(side: Side, ankle: Vector3, turn: Quaternion, knee: Vector3): void;
  /** Handgelenk an einen Ort, Hand in eine Weltdrehung, Ellbogen in eine Richtung. `weight` unter 1 mischt mit der Haltung davor. Gibt zurück, wie viele Meter der Arm zu kurz ist. */
  arm(side: Side, wrist: Vector3, hand: Quaternion, elbow: Vector3, weight?: number): number;
  /** Finger zwischen zwei Haltungen derselben Hand. */
  fingers(side: Side, a: Turns, b: Turns, weight: number): void;
  /** Drehung in der Welt, die das Gelenk `level` in `idle` waagerecht stellt. Bei Vita steht der Trank dort 8° schräg: Die Hand ist nachgedreht, die Spur des Tranks nicht. */
  readonly upright: Quaternion;
  /** Spielt `pose` durch und macht einen Clip mit allen Spuren daraus, die auch `idle` hat. Das Gelenk `level` steht waagerecht. */
  record(name: string, seconds: number, fps: number, pose: (t: number) => void, face?: { clip: string; /** Zeiten im fremden Clip auf Zeiten hier */ time: (t: number) => number }): AnimationClip;
};

/** `level`: Gelenk an `prop_r`, das in neuen Clips waagerecht bleibt, etwa ein Trank im Kolben */
export function createStage(source: Source, { level }: { level?: string } = {}): Stage {
  const { root, bones, clips } = source, byName = new Map(bones.map((b) => [b.name, b])), mixer = new AnimationMixer(root), clipOf = (name: string) => clips.find((c) => c.name === name) ?? fail("figure.clip-missing", `eine eigene Bewegung braucht den Clip „${name}“`), twists = new Map<Side, number>();
  const bone = (name: string) => { const b = byName.get(name); return b ?? fail("figure.stage-bone", `kein Gelenk „${name}“`); };
  const load = (clip: string, t: number) => { mixer.stopAllAction(); mixer.clipAction(clipOf(clip)).play(); mixer.setTime(Math.min(t, clipOf(clip).duration - 1e-6)); root.updateMatrixWorld(true); };
  load("idle", 0);
  const still = level === undefined ? new Quaternion() : bone(level).getWorldQuaternion(new Quaternion()), upright = new Quaternion().setFromUnitVectors(v3(0, 1, 0).applyQuaternion(still), v3(0, 1, 0));
  still.premultiply(upright);
  const stage: Stage = {
    bone, load, upright,
    read(clip, t) { load(clip, t); return new Map(bones.map((b) => [b.name, b.quaternion.clone()])); },
    turn(name, x, y, z) { bone(name).quaternion.multiply(yxz(x, y, z)); bone(name).updateWorldMatrix(false, true); },
    at: (name) => bone(name).getWorldPosition(new Vector3()),
    world: (name) => bone(name).getWorldQuaternion(new Quaternion()),
    holdFeet() {
      const feet = (["l", "r"] as const).map((s) => { const hip = stage.at(`thigh_${s}`), ankle = stage.at(`foot_${s}`), knee = stage.at(`shin_${s}`); return { s, ankle, turn: stage.world(`foot_${s}`), pole: knee.sub(hip.lerp(ankle, 0.5)).addScaledVector(FRONT, 0.01) }; });
      return () => {
        root.updateMatrixWorld(true);
        for (const { s, ankle, turn, pole } of feet) stage.foot(s, ankle, turn, pole);
      };
    },
    foot(s, ankle, turn, knee) {
      const miss = solveTwoBone({ upper: bone(`thigh_${s}`), lower: bone(`shin_${s}`), end: bone(`foot_${s}`), restPole: FRONT }, ankle, knee);
      if (miss > 0.0005) fail("figure.stage-reach", `Fuß ${s} ist ${(miss * 1000).toFixed(1)} mm zu weit weg`);
      setWorldQuaternion(bone(`foot_${s}`), turn);
    },
    arm(side, wrist, hand, elbow, weight = 1) {
      const [upper, lower, end] = [`upperarm_${side}`, `forearm_${side}`, `hand_${side}`].map(bone), before = [upper, lower, end].map((b) => b.quaternion.clone());
      const miss = solveTwoBone({ upper, lower, end, restPole: BACK }, wrist, elbow);
      const axis = end.position.clone().normalize(), forearm = lower.getWorldQuaternion(new Quaternion()), rel = forearm.clone().invert().multiply(hand), last = twists.get(side) ?? 0;
      // Stetig bleiben, sonst springt der Ärmel bei 180 Grad
      let twist = 2 * Math.atan2(v3(rel.x, rel.y, rel.z).dot(axis), rel.w);
      twist -= Math.PI * 2 * Math.round((twist - last) / (Math.PI * 2));
      twists.set(side, twist);
      setWorldQuaternion(lower, forearm.multiply(new Quaternion().setFromAxisAngle(axis, twist * FOREARM_SHARE)));
      setWorldQuaternion(end, hand);
      if (weight < 1) [upper, lower, end].forEach((b, i) => b.quaternion.slerpQuaternions(before[i], b.quaternion.clone(), weight));
      upper.updateWorldMatrix(false, true);
      return miss;
    },
    fingers(side, a, b, weight) { for (const f of FINGERS) for (let i = 0; i < 3; i++) { const n = `${f}_${side}_${i}`; bone(n).quaternion.slerpQuaternions(a.get(n)!, b.get(n)!, weight); } },
    record(name, seconds, fps, pose, face) {
      const like = clipOf("idle"), moving = like.tracks.map((t) => t.name.split(".") as [string, "quaternion" | "position" | "scale"]).filter(([b]) => !/^(eye|lid|mouth)/.test(b)), count = Math.round(seconds * fps), times = Array.from({ length: count + 1 }, (_, i) => (i / count) * seconds), values = moving.map((): number[] => []);
      twists.clear();
      for (const t of times) {
        load("idle", 0);
        pose(t);
        root.updateMatrixWorld(true);
        if (level !== undefined) bone(level).quaternion.copy(stage.world("prop_r").invert().multiply(still));
        moving.forEach(([b, key], i) => {
          const v = values[i], now = bone(b)[key].toArray() as number[];
          if (key === "quaternion" && v.length && now.reduce((s, x, k) => s + x * v[v.length - 4 + k], 0) < 0) now.forEach((x, k) => { now[k] = -x; });
          v.push(...now.slice(0, key === "quaternion" ? 4 : 3));
        });
      }
      const tracks: KeyframeTrack[] = moving.map(([b, key], i) => (key === "quaternion" ? new QuaternionKeyframeTrack(`${b}.${key}`, times, values[i]) : new VectorKeyframeTrack(`${b}.${key}`, times, values[i])));
      // Gesicht: Spuren aus einem fremden Clip mit eigenen Zeiten. Die Lider tauschen dort in 3 ms, das muss so bleiben.
      const from = clipOf(face?.clip ?? "reach");
      for (const t of from.tracks) if (/^(eye|lid|mouth)/.test(t.name)) {
        const c = t.clone(), at = [...c.times].map((s) => (face ? face.time(s) : (s / from.duration) * seconds));
        c.times = Float32Array.from(at.map((s, i) => Math.max(s, (at[i - 1] ?? -1) + 1e-4)));
        tracks.push(c);
      }
      mixer.stopAllAction();
      return new AnimationClip(name, seconds, tracks).optimize();
    },
  };
  return stage;
}
