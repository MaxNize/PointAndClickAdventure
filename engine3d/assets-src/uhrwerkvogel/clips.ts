// Clips des Vogels. `zucken`: auf der Bank, das Werk läuft stockend und reißt an allem. `fliegen`: Flügelschlag auf der Stelle,
// den Weg gibt die Regie (Knoten pivot:flug). Beide laufen als Schleife und beginnen in der Ruhelage aus index.ts.
import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, VectorKeyframeTrack, type Object3D } from "three";
import { keyed } from "../kit/clip.ts";
import type { V2, V3 } from "../kit/index.ts";
import { PERCHED, WORK } from "./layout.ts";

const RAD = Math.PI / 180;
export type Pose = Record<string, V3>;
/** Flügel aus Schlagwinkel, Pfeilung und Beugung. Links ist −Z, dort dreht alles andersherum. */
export const wings = (lift: number, sweep: number, hand: number): Pose => ({ "fluegel-l": [lift, 0, 0], "hand-l": [hand, sweep, 0], "fluegel-r": [-lift, 0, 0], "hand-r": [-hand, -sweep, 0] });
/** Winkel aller Räder, wenn das Federhaus um `deg` weiterläuft. */
const train = (deg: number): Pose => ({ "rad-feder": [0, 0, deg], "rad-mitte": [0, 0, deg * WORK.middle.ratio], "rad-antrieb": [0, 0, deg * WORK.drive.ratio] });

type Frame = { turn: Pose; y?: number };
function clip(root: Object3D, name: string, seconds: number, fps: number, frame: (t: number) => Frame): AnimationClip {
  const count = Math.round(seconds * fps), times: number[] = [], turns = new Map<string, number[]>(), moves: number[] = [], q = new Quaternion(), last = new Map<string, Quaternion>(), home = root.getObjectByName("vogel")!.position;
  for (let i = 0; i <= count; i++) {
    const { turn, y = 0 } = frame((i / count) * seconds);
    times.push((i / count) * seconds);
    moves.push(home.x, home.y + y, home.z);
    for (const [node, [x, ry, z]] of Object.entries(turn)) {
      q.setFromEuler(new Euler(x * RAD, ry * RAD, z * RAD, "XYZ"));
      const before = last.get(node);
      if (before && before.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      last.set(node, q.clone());
      if (!turns.has(node)) turns.set(node, []);
      turns.get(node)!.push(q.x, q.y, q.z, q.w);
    }
  }
  return new AnimationClip(name, seconds, [new VectorKeyframeTrack("vogel.position", times, moves), ...[...turns].map(([node, values]) => new QuaternionKeyframeTrack(`${node}.quaternion`, times, values))]);
}

/** Vier Sekunden: zwei Anläufe, dazwischen lauscht er. Das Federhaus rückt in acht Rasten um genau eine Speiche weiter. */
const TWITCH = 4, TICKS = [0.3, 0.42, 0.54, 1.5, 2.3, 2.42, 2.54, 2.66];
export function twitch(root: Object3D): AnimationClip {
  const spoke = 360 / WORK.spring.spokes;
  return clip(root, "zucken", TWITCH, 30, (t) => {
    const ticks = TICKS.reduce((sum, at) => sum + keyed(t, [[at, 0], [at + 0.045, 1.16], [at + 0.09, 1]]), 0), shake = (from: number, long: number, hz: number) => (t < from || t > from + long ? 0 : Math.sin((t - from) * hz * 2 * Math.PI) * Math.sin(((t - from) / long) * Math.PI));
    const jerk = shake(0.3, 0.5, 9), hard = shake(2.3, 0.75, 10), nod: V2[] = [[0, 0], [0.26, 0], [0.34, -9], [0.62, 4], [0.95, 0], [1.46, 0], [1.54, 6], [2.24, 6], [2.36, -13], [2.8, 5], [3.2, 0], [4, 0]], look: V2[] = [[0, 0], [1.46, 0], [1.58, 34], [2.2, 34], [2.34, 0], [3.1, 0], [3.22, -16], [3.7, -16], [3.84, 0], [4, 0]];
    const flap = keyed(t, [[0, 0], [0.3, 0], [0.4, -13], [0.52, 6], [0.72, 0], [2.3, 0], [2.42, -26], [2.54, 9], [2.66, -20], [2.84, 5], [3.1, 0], [4, 0]]) + hard * 2.5;
    return {
      y: hard * 0.0008 + jerk * 0.0004,
      turn: {
        vogel: [hard * 0.7, 0, hard * 0.9 + jerk * 0.5], kopf: [0, keyed(t, look), keyed(t, nod)], schwanz: [0, hard * 5, keyed(t, [[0, 0], [0.3, 0], [0.42, 10], [0.7, 0], [2.3, 0], [2.44, 15], [2.62, -4], [2.9, 0], [4, 0]])],
        ...wings(PERCHED.lift + flap, PERCHED.sweep + flap * 0.7, PERCHED.hand - flap * 0.4), schluessel: [0, -ticks * 22.5, 0], beine: [0, 0, 0],
        ...train(-(ticks / TICKS.length) * spoke), unruh: [0, 0, Math.sin(t * 2.5 * 2 * Math.PI) * (90 * keyed(t, [[0, 0.5], [0.4, 1], [1.4, 0.35], [2.4, 1], [3.6, 0.45], [4, 0.5]]))],
      },
    };
  });
}

/** Vier Schläge in 1,6 s. Der Abschlag ist schneller als das Heben, die Hand hinkt nach und faltet sich beim Heben ein. */
export const BEATS = 4, FLIGHT = 1.6;
export function flight(root: Object3D): AnimationClip {
  return clip(root, "fliegen", FLIGHT, 60, (t) => {
    const beat = ((t / FLIGHT) * BEATS) % 1, a = beat * 2 * Math.PI, wave = (lag: number) => Math.cos(a - lag + 0.45 * Math.sin(a - lag));
    const up = wave(0), fold = Math.max(0, Math.sin(a + Math.PI)) ** 1.5;
    return {
      y: -0.011 * wave(0.9),
      turn: {
        vogel: [0, 0, 5 + 2.2 * wave(1.6)], kopf: [0, 0, -5 - 2.6 * wave(1.9)], schwanz: [0, 0, 3 - 7 * wave(1.3)], beine: [0, 0, -74 + 3 * wave(2)],
        ...wings(8 + 44 * up, 6 + 26 * fold, -4 - 24 * wave(1.15)), schluessel: [0, (-t / FLIGHT) * 360, 0],
        ...train((-t / FLIGHT) * 360), unruh: [0, 0, Math.sin((t / FLIGHT) * 6 * 2 * Math.PI) * 120],
      },
    };
  });
}
