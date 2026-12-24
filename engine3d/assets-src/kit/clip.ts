// Clips aus Haltungen: Eine Funktion stellt die Figur zu jedem Zeitpunkt, daraus werden Drehspuren. Füße und Hände
// lassen sich an einen Ort setzen, Knie und Ellbogen folgen. Beschreibung: docs/figuren-bauen.md
import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack, type Bone, type KeyframeTrack } from "three";
import { setWorldQuaternion, solveTwoBone } from "../../src/world/ik.ts";
import { walkPose } from "./gait.ts";
import type { Rig, Side } from "./rig.ts";
import type { V2, V3 } from "./solid.ts";
import type { KitExtension } from "./types.ts";

const RAD = Math.PI / 180;
export type FootTarget = { /** Fußgelenk in Weltmaßen. */ at: V3; /** Grad: Spitze runter, nach außen. */ pitch?: number; yaw?: number; /** Zehen gegen den Fuß, positiv hoch. */ toe?: number; /** Knie nach außen in Grad. */ knee?: number };
export type HandTarget = {
  /** Mitte der Handfläche in Weltmaßen. */ at: V3;
  /** Drehung der Hand in Grad gegen die Ruhe (Finger nach unten, Handfläche zum Körper). */ turn?: V3;
  /** Drehung um die Richtung der Finger, Grad, z. B. um eine eingedrehte Ruhelage auszugleichen. */ roll?: number;
  /** Wohin der Ellbogen zeigt. Vorgabe: nach unten außen hinten. */ elbow?: V3;
  /** Mischung mit der gedrehten Haltung, 0 bis 1. */ weight?: number;
};
export type Poser = {
  /** Dreht ein Gelenk zusätzlich, Grad um X (nicken, Arm nach hinten), Y (drehen), Z (neigen). Seiten ohne Umrechnung. */
  turn(bone: string, x: number, y?: number, z?: number): void;
  move(bone: string, x: number, y: number, z: number): void;
  foot(side: Side, target: FootTarget): void;
  hand(side: Side, target: HandTarget): void;
  /** Ruhelage eines Gelenks. */
  at(bone: string): V3;
};
export type ClipSpec = {
  name: string; seconds: number;
  /** `t` in Sekunden, `phase` 0 bis 1. Schleifen müssen bei 1 wieder wie bei 0 stehen. */
  pose(p: Poser, t: number, phase: number): void;
  /** Bilder je Sekunde. */ fps?: number;
  /** Landet als `extras` im Clip, z. B. `stride`. */ extras?: Record<string, unknown>;
};

/** Werte über der Zeit, weich, ohne Überschwingen, an Umkehrpunkten und Enden in Ruhe. */
export function keyed(t: number, keys: readonly V2[]): number {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1;
  while (keys[i][0] < t) i++;
  const slope = (k: number) => {
    if (k === 0 || k === n - 1) return 0;
    const l = (keys[k][1] - keys[k - 1][1]) / (keys[k][0] - keys[k - 1][0]), r = (keys[k + 1][1] - keys[k][1]) / (keys[k + 1][0] - keys[k][0]);
    return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
  };
  const w = keys[i][0] - keys[i - 1][0], u = (t - keys[i - 1][0]) / w, v = 1 - u;
  return keys[i - 1][1] * (1 + 2 * u) * v * v + slope(i - 1) * w * u * v * v + keys[i][1] * u * u * (3 - 2 * u) - slope(i) * w * u * u * v;
}
/** Welle mit Mittelwert 0 und Höhe 1, `shift` als Anteil der Runde. */
export const wave = (phase: number, shift = 0): number => Math.sin((phase - shift) * Math.PI * 2);

export function makeClip(rig: Rig, { name, seconds, pose, fps = 30, extras }: ClipSpec): AnimationClip {
  const bones = rig.skeleton(), list = [...bones.values()], rest = new Map(list.map((b) => [b, b.position.clone()])), root = bones.get("root")!, bone = (n: string): Bone => { const b = bones.get(n); if (!b) throw new Error(`Clip ${name}: kein Gelenk „${n}“`); return b; };
  const count = Math.max(2, Math.round(seconds * fps)) + 1, times: number[] = [], turns = new Map<Bone, number[]>(list.map((b) => [b, []])), moves = new Map<Bone, number[]>(list.map((b) => [b, []]));
  const e = new Euler(), q = new Quaternion(), last = new Map<Bone, Quaternion>();
  for (let i = 0; i < count; i++) {
    const t = (i / (count - 1)) * seconds, feet: [Side, FootTarget][] = [], hands: [Side, HandTarget][] = [];
    times.push(t);
    for (const b of list) { b.quaternion.identity(); b.position.copy(rest.get(b)!); }
    pose({
      turn: (n, x, y = 0, z = 0) => { bone(n).quaternion.multiply(q.setFromEuler(e.set(x * RAD, y * RAD, z * RAD, "YXZ"))); },
      move: (n, x, y, z) => { bone(n).position.add(new Vector3(x, y, z)); },
      foot: (side, target) => { feet.push([side, target]); }, hand: (side, target) => { hands.push([side, target]); }, at: rig.at,
    }, t, i / (count - 1));
    root.updateMatrixWorld(true);
    for (const [side, f] of feet) {
      const s = side === "l" ? -1 : 1, yaw = (f.yaw ?? 0) * RAD * s, knee = yaw + (f.knee ?? 0) * RAD * s, foot = bone(`foot_${side}`);
      const miss = solveTwoBone({ upper: bone(`thigh_${side}`), lower: bone(`shin_${side}`), end: foot, restPole: new Vector3(0, 0, 1) }, new Vector3(...f.at), new Vector3(Math.sin(knee), 0, Math.cos(knee)));
      if (miss > 0.004) throw new Error(`Clip ${name} bei ${t.toFixed(2)} s: Fuß ${side} ist ${(miss * 100).toFixed(1)} cm zu weit weg, Hüfte tiefer setzen oder Schritt kürzen`);
      setWorldQuaternion(foot, new Quaternion().setFromEuler(new Euler((f.pitch ?? 0) * RAD, yaw, 0, "YXZ")));
      bone(`toe_${side}`).quaternion.setFromEuler(new Euler(-(f.toe ?? 0) * RAD, 0, 0));
    }
    for (const [side, h] of hands) {
      const s = side === "l" ? -1 : 1, hand = bone(`hand_${side}`), world = new Quaternion().setFromEuler(new Euler(...((h.turn ?? [0, 0, 0]).map((v) => v * RAD) as [number, number, number]), "YXZ")).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (h.roll ?? 0) * RAD)), palm = new Vector3(0, -0.075, 0.012).applyQuaternion(world), w = h.weight ?? 1, before = hand.getWorldQuaternion(new Quaternion());
      solveTwoBone({ upper: bone(`upperarm_${side}`), lower: bone(`forearm_${side}`), end: hand, restPole: new Vector3(0, 0, -1) }, new Vector3(...h.at).sub(palm), new Vector3(...(h.elbow ?? [s * 0.5, -0.75, -0.5])), w);
      setWorldQuaternion(hand, before.slerp(world, w));
    }
    for (const b of list) {
      const now = b.quaternion.clone(), prev = last.get(b);
      if (prev && prev.dot(now) < 0) now.set(-now.x, -now.y, -now.z, -now.w);
      last.set(b, now);
      turns.get(b)!.push(...now.toArray().map((v) => Math.round(v * 1e6) / 1e6));
      moves.get(b)!.push(...b.position.toArray().map((v) => Math.round(v * 1e6) / 1e6));
    }
  }
  const tracks: KeyframeTrack[] = [];
  for (const b of list) {
    const r = turns.get(b)!, m = moves.get(b)!, p = rest.get(b)!.toArray();
    if (r.some((v, i) => Math.abs(v - (i % 4 === 3 ? 1 : 0)) > 1e-5)) tracks.push(new QuaternionKeyframeTrack(`${b.name}.quaternion`, times, r));
    if (m.some((v, i) => Math.abs(v - p[i % 3]) > 1e-5)) tracks.push(new VectorKeyframeTrack(`${b.name}.position`, times, m));
  }
  const clip = new AnimationClip(name, seconds, tracks);
  Object.assign(clip.userData, extras ?? {});
  return clip.optimize();
}

declare module "./types.ts" {
  interface KitExtensions {
    clip: typeof makeClip; keyed: typeof keyed; wave: typeof wave; walk: typeof walkPose;
  }
}
export const extend: KitExtension = () => ({ clip: makeClip, keyed, wave, walk: walkPose });
