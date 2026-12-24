// Haltung des Skeletts zu einem Augenblick eines Clips, und die Punkte eines Teils darin. Rechnet nur, kennt kein Bild.
import { AnimationMixer, Euler, Matrix4, Quaternion } from "three";
import type { Source, SourcePart } from "./source.ts";

/** Matrizen aller Gelenke hintereinander, 16 Werte je Gelenk */
export type Pose = Float64Array;
export type Moment = { clip: string; /** Anteil der Länge, 0 bis 1 */ at: number; /** Rock, Schleppe und Haar so viele Grad ausgelenkt */ swing?: number };

/** Gleichmäßig verteilte Augenblicke jedes Clips, dazu die Bindehaltung nicht: Sie kommt im Spiel nie vor. */
export const moments = (source: Pick<Source, "clips">, count: number): Moment[] => source.clips.flatMap((c) => Array.from({ length: count }, (_, i) => ({ clip: c.name, at: i / count })));

/** Rock, Schleppe und Haar bewegt kein Clip, sondern erst das Spiel. Hier lenken Nachbarn verschieden weit aus, das ist strenger. */
const CHAIN = /^(skirt|train|hair)_/, RAD = Math.PI / 180;
const tilt = (i: number, degrees: number) => new Quaternion().setFromEuler(new Euler(Math.sin(i * 1.7) * degrees * RAD, 0, Math.cos(i * 1.1) * degrees * 0.6 * RAD));

/** Ohne Augenblick: Ruhehaltung der Datei. Rock, Schleppe und Haar hängen dabei in Ruhe, sie bewegt erst das Spiel. */
export function poser({ root, bones, inverses, clips }: Source): (moment?: Moment) => Pose {
  const mixer = new AnimationMixer(root), m = new Matrix4();
  return (moment) => {
    mixer.stopAllAction();
    if (moment) {
      const clip = clips.find((c) => c.name === moment.clip);
      if (!clip) throw new Error(`Kein Clip „${moment.clip}“`);
      mixer.clipAction(clip).play();
      mixer.setTime(Math.min(moment.at * clip.duration, clip.duration - 1e-6));
    }
    const chain = moment?.swing ? bones.filter((b) => CHAIN.test(b.name)) : [], rest = chain.map((b) => b.quaternion.clone());
    chain.forEach((b, i) => b.quaternion.multiply(tilt(i, moment!.swing!)));
    root.updateMatrixWorld(true);
    const out = new Float64Array(bones.length * 16);
    bones.forEach((b, i) => { m.multiplyMatrices(b.matrixWorld, inverses[i]); out.set(m.elements, i * 16); });
    chain.forEach((b, i) => b.quaternion.copy(rest[i]));
    mixer.stopAllAction();
    return out;
  };
}

/** Punkte eines Teils in dieser Haltung. `normals`: Normalen mitdrehen statt Punkte bewegen. */
export function bend(part: Pick<SourcePart, "position" | "normal" | "joint" | "weight">, pose: Pose, normals = false): Float64Array {
  const from = normals ? part.normal : part.position, { joint, weight } = part, count = from.length / 3, out = new Float64Array(from.length), w1 = normals ? 0 : 1;
  for (let i = 0; i < count; i++) {
    const x = from[i * 3], y = from[i * 3 + 1], z = from[i * 3 + 2];
    let a = 0, b = 0, c = 0;
    for (let k = 0; k < 4; k++) {
      const w = weight[i * 4 + k];
      if (!w) continue;
      const m = joint[i * 4 + k] * 16;
      a += w * (pose[m] * x + pose[m + 4] * y + pose[m + 8] * z + pose[m + 12] * w1);
      b += w * (pose[m + 1] * x + pose[m + 5] * y + pose[m + 9] * z + pose[m + 13] * w1);
      c += w * (pose[m + 2] * x + pose[m + 6] * y + pose[m + 10] * z + pose[m + 14] * w1);
    }
    if (normals) { const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l; }
    out[i * 3] = a; out[i * 3 + 1] = b; out[i * 3 + 2] = c;
  }
  return out;
}

/**
 * Die `count` verschiedensten Haltungen eines Teils: immer die, die von allen gewählten am weitesten weg ist. Verglichen wird,
 * wie die Gelenke eines Punkts zueinander stehen. Folgt jeder Punkt nur
 * einem Gelenk, ist die Liste leer: Dann verformt sich nichts, und die Bindehaltung genügt. Das gilt für Augen, Lider und Mund, die
 * ein Clip verschwinden lässt, indem er ihr Gelenk auf null schrumpft.
 */
export function distinct(part: SourcePart, poses: readonly Pose[], count: number): Pose[] {
  const all = part.position.length / 3, rows: number[] = [], m = new Matrix4(), other = new Matrix4();
  for (let i = 0; i < all; i++) if (part.weight[i * 4] < 0.97) rows.push(i); // nur, wo zwei Gelenke ziehen
  const pick = rows.filter((_, i) => i % Math.max(1, Math.floor(rows.length / 400)) === 0);
  if (!pick.length) return [];
  const shapes = poses.map((pose) => {
    const at = bend(part, pose), out = new Float64Array(pick.length * 3);
    pick.forEach((v, k) => {
      let main = 0;
      for (let j = 1; j < 4; j++) if (part.weight[v * 4 + j] > part.weight[v * 4 + main]) main = j;
      m.fromArray(pose, part.joint[v * 4 + main] * 16).invert();
      const e = other.copy(m).elements, x = at[v * 3], y = at[v * 3 + 1], z = at[v * 3 + 2];
      out.set([e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]], k * 3);
    });
    return out;
  });
  const apart = (a: Float64Array, b: Float64Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return s; };
  const chosen = [0], near = shapes.map((s) => apart(s, shapes[0]));
  while (chosen.length < count) { const next = near.reduce((a, d, i) => (d > near[a] ? i : a), 0); if (near[next] < 1e-9) break; chosen.push(next); shapes.forEach((s, i) => { near[i] = Math.min(near[i], apart(s, shapes[next])); }); }
  return chosen.map((i) => poses[i]);
}
