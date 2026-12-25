// Vitas Clips für die Demo: die Bewegungen der Vorlage, der Gang mit stehenden Füßen (kit/import/gait.ts), dazu `klatschen` und ein `reach`
// mit der freien Hand. `_l` liegt bei −X, das ist ihre eigene rechte Hand. In `_r` hält sie den Kolben.
import { AnimationClip, Quaternion, QuaternionKeyframeTrack } from "three";
import { keyed } from "../kit/clip.ts";
import { plantWalk } from "../kit/import/gait.ts";
import { putAway } from "./ablegen.ts";
import { regrip } from "./regrip.ts";
import type { Source } from "./source.ts";
import { createStage, facing, mix, v3, yxz, type Stage } from "../kit/import/poseStage.ts";

const smooth = (a: number, b: number, t: number) => { const c = Math.min(1, Math.max(0, (t - a) / (b - a))); return c * c * (3 - 2 * c); };

/** Schläge von `klatschen` in Sekunden: der erste und der Abstand, wie im Geräusch (`features/sound/blocks/show.ts`) */
export const CLAP = { first: 0.56, beat: 0.24, count: 5 };

/**
 * Klatschen mit dem Kolben in der Hand: Er bleibt am Hals gehalten und hängt vor dem Bauch, die freie Hand klopft auf den
 * Handrücken. Bei jedem Schlag gibt die Hand nach, der Kolben pendelt ein wenig, der Kopf wippt mit.
 */
function klatschen(stage: Stage): AnimationClip {
  const { first, beat, count } = CLAP, last = first + beat * (count - 1), hip = stage.read("idle", 0), open = stage.read("winken", 1.3), loose = stage.read("walk", 0); // im Gang liegen seine Finger am engsten beieinander (20°)
  // Handrücken nach vorn oben, Finger schräg nach unten, damit der Kolben daran hängt
  const down = v3(-0.3, -0.8, 0.5).normalize(), back = v3(0.16, 0.55, 0.82).addScaledVector(down, -v3(0.16, 0.55, 0.82).dot(down)).normalize(), across = v3(0.94, 0.05, 0.12);
  return stage.record("klatschen", 2, 50, (t) => {
    const up = smooth(0.02, 0.42, t) * (1 - smooth(1.62, 1.97, t)), clapping = smooth(first - beat * 0.9, first, t) * (1 - smooth(last + beat * 0.3, last + beat * 1.2, t));
    const u = (((t - first) / beat) % 1 + 1) % 1, apart = Math.sin(Math.PI * u ** 1.15) ** 0.85, since = t < first ? 9 : t - first - beat * Math.min(count - 1, Math.floor((t - first) / beat)), hit = Math.exp(-since / 0.05) * Math.cos(since * 38), sway = Math.exp(-since / 0.3) * Math.sin(since * 17);
    const side = Math.sin(((t - first) / (beat * 2)) * Math.PI) * clapping;
    const wristL = stage.at("hand_l"), wristR = stage.at("hand_r"), handL = stage.world("hand_l"), handR = stage.world("hand_r"), elbowL = stage.at("forearm_l").sub(stage.at("upperarm_l").lerp(wristL, 0.5)), elbowR = stage.at("forearm_r").sub(stage.at("upperarm_r").lerp(wristR, 0.5));
    const plant = stage.holdFeet();
    stage.bone("hips").position.add(v3(0.004 * side - 0.003 * up, -0.005 * up - 0.0025 * hit * clapping, 0));
    stage.turn("hips", 0, 1.5 * up, 0.8 * side); stage.turn("spine", 1 * up, 1.5 * up, -0.9 * side); stage.turn("chest", -2 * up + 0.8 * hit * clapping, 2 * up, -1.1 * side);
    stage.turn("neck", 1.5 * up, -2 * up, 1.2 * side); stage.turn("head", 3 * up + 1.6 * hit * clapping, -2 * up, 3 * up + 1.6 * side);
    for (const [s, sign] of [["l", -1], ["r", 1]] as const) stage.turn(`shoulder_${s}`, 0, 0, sign * (3.5 * up + 1 * hit * clapping));
    plant();
    // Kolbenhand vor den Bauch
    const grip = v3(0.045, 1.11, 0.18).addScaledVector(back, -0.005 * hit * clapping), turnR = facing("r", down, back.clone().negate());
    const pathR = wristR.clone().lerp(grip, up).addScaledVector(v3(0.03, -0.012, 0.035), Math.sin(Math.PI * up));
    stage.arm("r", pathR, handR.clone().slerp(turnR, up), elbowR.lerp(v3(0.75, -0.75, -0.25), up), smooth(0, 0.1, up));
    // Freie Hand: aus der Hüfte in einem Bogen davor, dann klopfen
    const rR = stage.world("hand_r"), realBack = v3(1, 0, 0).applyQuaternion(rR), spot = stage.at("hand_r").addScaledVector(v3(0, -1, 0).applyQuaternion(rR), 0.04), gap = PAT.touch + (0.062 * clapping + 0.03 * (1 - clapping)) * Math.max(apart, 1 - clapping);
    const flick = Math.sin(Math.PI * 2 * u) * clapping, turnL = facing("l", across.clone().addScaledVector(realBack, 0.16 * flick + 0.25 * (1 - clapping)), realBack.clone().negate());
    const goal = spot.addScaledVector(across.clone().normalize(), -PAT.reach).addScaledVector(realBack, gap), pathL = wristL.clone().lerp(goal, up).addScaledVector(v3(-0.055, 0.01, 0.075), Math.sin(Math.PI * up));
    stage.arm("l", pathL, handL.clone().slerp(turnL, smooth(0.15, 0.95, up)), elbowL.lerp(v3(-0.8, -0.7, -0.05), up), smooth(0, 0.1, up));
    stage.fingers("l", up < 0.5 ? hip : loose, up < 0.5 ? loose : open, up < 0.5 ? up * 2 : (up * 2 - 1) * 0.3);
    hang(stage, up, 5 * sway * clapping, 3.5 * sway * clapping);
  }, { clip: "winken", time: (s) => keyed(s, [[0, 0], [0.4, 0.3], [2.35, 1.72], [2.8, 2]]) });
}
/** Abstand der Handgelenke, damit die Handfläche den Handrücken gerade berührt, in Metern: quer dazu und entlang der Finger */
const PAT = { touch: 0.03, reach: 0.055 };

/** Der Hals des Kolbens liegt locker in der Faust: `free` 1 heißt, er hängt senkrecht. Er dreht sich um den Griff, nicht um das Handgelenk. */
function hang(stage: Stage, free: number, swayX = 0, swayZ = 0): void {
  const prop = stage.bone("prop_r"), hand = stage.world("hand_r"), rest = prop.quaternion.clone(), neck = v3(0, 0.062, 0), held = prop.position.clone().add(neck.clone().applyQuaternion(rest));
  const world = hand.clone().multiply(rest), up = v3(0, 1, 0).applyQuaternion(world), level = new Quaternion().setFromUnitVectors(up, v3(0, 1, 0)).multiply(world);
  prop.quaternion.copy(rest.slerp(hand.invert().multiply(yxz(swayX, 0, swayZ).multiply(level)), free));
  prop.position.copy(held).sub(neck.applyQuaternion(prop.quaternion));
  prop.updateWorldMatrix(false, true);
}

/**
 * Greifen mit der freien Hand. Rumpf, Kopf und Beine sind das `reach` der Vorlage: Es dreht die Schulter dieser Seite schon nach vorn.
 * Der Kolbenarm bleibt wie im Stehen. Den genauen Ort setzt im Spiel der Griff (`characterRig`).
 */
function reach(source: Source, stage: Stage): AnimationClip {
  const old = source.clips.find((c) => c.name === "reach")!, hip = stage.read("idle", 0), loose = stage.read("talk", 1), fist = stage.read("jubeln", 1.5), body = ["hips", "spine", "chest", "neck", "head", ...["thigh", "shin", "foot"].flatMap((b) => [`${b}_l`, `${b}_r`])];
  const clip = stage.record("reach", old.duration, 60, (t) => {
    const elbow0 = stage.at("forearm_l").sub(stage.at("upperarm_l").lerp(stage.at("hand_l"), 0.5)), bent = stage.read("reach", t), hips = stage.bone("hips").position.clone();
    stage.load("idle", 0);
    for (const n of body) stage.bone(n).quaternion.copy(bent.get(n)!);
    stage.bone("hips").position.copy(hips);
    const go = keyed(t, [[0, 0], [0.05, 0.02], [0.28, 1], [0.42, 1], [0.7, 0]]), grab = smooth(0.24, 0.4, t);
    stage.turn("shoulder_l", 0, 9 * go, -2 * go);
    stage.bone("root").updateMatrixWorld(true);
    const from = stage.at("hand_l"), hand = stage.world("hand_l"), to = stage.at("upperarm_l").add(v3(-0.03, -0.045, 0.262)), way = from.clone().lerp(to, go).addScaledVector(v3(-0.05, -0.005, 0.05), Math.sin(Math.PI * go));
    stage.arm("l", way, hand.slerp(facing("l", v3(0.05, -0.02 - 0.12 * grab, 1), v3(0.85, -0.5, 0)), smooth(0.05, 0.9, go)), elbow0.lerp(v3(-0.55, -0.8, -0.1), go), smooth(0, 0.12, go));
    const back = t > 0.42;
    stage.fingers("l", back ? hip : go < 0.5 ? hip : loose, back ? fist : go < 0.5 ? loose : fist, back ? 0.5 * go : go < 0.5 ? go * 2 : mix(0, 0.5, grab));
  });
  clip.userData = old.userData;
  return clip;
}

/** Derselbe Clip, nur der Trank steht im Stand waagerecht (`upright`). `share`: wie viel davon zu dieser Zeit gilt. */
function levelled(stage: Stage, clip: AnimationClip, share: (t: number) => number): AnimationClip {
  const old = clip.tracks.find((t) => t.name === "liquid.quaternion")!, values: number[] = [], times = [...old.times];
  for (const t of times) {
    stage.load(clip.name, t);
    values.push(...stage.world("prop_r").invert().multiply(new Quaternion().slerp(stage.upright, share(t))).multiply(stage.world("liquid")).toArray());
  }
  const out = new AnimationClip(clip.name, clip.duration, clip.tracks.map((t) => (t === old ? new QuaternionKeyframeTrack(t.name, times, values) : t)));
  out.userData = clip.userData;
  return out;
}

/** Alle Clips mit dem Kolben in der Hand, in der Reihenfolge der Vorlage, `klatschen` am Ende. Den neuen Griff legt danach `regrip` darüber. */
export function demoClips(source: Source): AnimationClip[] {
  const stage = createStage(source, { level: "liquid" }), clip = (name: string) => source.clips.find((c) => c.name === name)!;
  // Winken und Jubeln: Nur der Anfang und das Ende im Stand, dazwischen schwappt er wie in der Vorlage
  const ends = (length: number) => (t: number) => 1 - smooth(0.05, 0.3, t) + smooth(length - 0.3, length - 0.05, t);
  const own = new Map([["walk", plantWalk(source).clip], ["reach", reach(source, stage)], ...["idle", "talk"].map((n) => [n, levelled(stage, clip(n), () => 1)] as const), ...["winken", "jubeln"].map((n) => [n, levelled(stage, clip(n), ends(clip(n).duration))] as const)]);
  return [...source.clips.map((c) => own.get(c.name) ?? c), klatschen(stage)];
}

/** So stehen die Clips in der GLB. `box-ablegen` entsteht zuletzt: Dort hält die Hand die Box, und der Kolben hängt am Gürtel. */
export function allClips(source: Source): AnimationClip[] {
  const held = regrip(source, demoClips(source));
  return [...held, putAway(createStage({ ...source, clips: held }, { level: "liquid" }), source)];
}
