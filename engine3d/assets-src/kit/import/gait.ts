// Setzt die Füße einer Figur beim Gang auf ihre Bahn. Der gelieferte Clip bleibt, wie er ist. Hier entsteht eine Kopie, in der
// nur Oberschenkel, Unterschenkel und Fuß andere Drehungen haben. Fußhaltung, Knierichtung, Hüfte, Oberkörper und Takt bleiben.
//
// Was nicht stimmt, ist bei allen gelieferten Figuren dasselbe: Beim Abstoßen bleibt die Schuhspitze am Boden, während der Fuß
// schon nach vorn zieht. Jetzt steht die Spitze still, bis der Fuß sich löst, und hebt sich dann zügig. Den Rückstand holt er
// im Durchschwingen auf, mit so wenig Ruck wie möglich. Die Zeiten dafür sucht gaitSearch.ts je Figur.
import { AnimationClip, AnimationMixer, Quaternion, QuaternionKeyframeTrack, Vector3, type Bone } from "three";
import { setWorldQuaternion, solveTwoBone } from "../../../src/world/ik.ts";
import { bend, type Points, type Pose } from "./bend.ts";
import { fail, type Source } from "./read.ts";
import { smoothest } from "./smoothest.ts";

export type Side = "l" | "r";
export const SIDES = ["l", "r"] as const;
export type GaitChange = { /** Größte Verschiebung des Fußgelenks am Boden und nach oben, in Metern */ shift: number; lift: number; /** Größte Änderung eines Gelenks in Grad */ turn: number };

/** Zeiten als Anteil der Runde, gezählt ab dem Aufsetzen dieses Fußes. */
export type GaitTiming = {
  /** Bis hierhin liegt die Spitze still. */ release: number;
  /** So lange braucht sie danach, bis sie `clear` Meter über dem Boden ist. */ rise: number; clear: number;
  /** So lange bleibt sie mindestens so hoch. */ until: number;
  /** Ab hier geht der Fuß wieder auf die gelieferte Bahn. */ home: number;
  /** Wie weich er sich hebt. */ calm: number;
};
/** Vitas Zeiten. Von hier aus sucht gaitSearch.ts. */
export const TIMING: GaitTiming = { release: 0.56, rise: 0.055, clear: 0.0045, until: 0.7, home: 0.86, calm: 20 };
/** Der ganze Fuß liegt flach. Aus dieser Zeit kommt der Ort der Spitze. */
const FLAT = [0.13, 0.36];
/** So nah am Boden zählt ein Punkt in Ruhe zur Sohle, wie in tools/check/figure.ts */
const SOLE = 0.004;

/** Weg der Sohle eines Fußes, je Schlüsselbild des Gangs. */
export type FootTrack = {
  side: Side; /** Anteil der Runde seit dem Aufsetzen */ phase: number[];
  /** Tiefster Punkt der Sohle */ low: number[];
  /** Ort der Spitze auf dem Boden: nach vorn und zur Seite */ ahead: number[]; aside: number[];
  /** Alle Sohlenpunkte, nach vorn schon auf dem Boden gemessen */ points: Float64Array[];
};
/** Verschiebung des Fußes je Schlüsselbild */
export type FootShift = { dx: number[]; dy: number[]; dz: number[] };
type Walk = { clip: AnimationClip; stride: number; times: number[]; count: number };

export function walkOf(source: Pick<Source, "clips">): Walk {
  const clip = source.clips.find((c) => c.name === "walk") ?? fail("figure.gait-walk", "kein Clip „walk“"), stride = clip.userData.stride as number | undefined, track = clip.tracks.find((t) => t.name === "foot_l.quaternion");
  if (stride === undefined || !track) return fail("figure.gait-walk", "walk ohne extras.stride oder ohne Spur für foot_l");
  return { clip, stride, times: [...track.times], count: track.times.length - 1 };
}

/** Haltung des Skeletts an einem Schlüsselbild des Gangs. */
function player({ root, bones, inverses }: Source, { clip, times }: Walk) {
  const mixer = new AnimationMixer(root);
  return {
    at(k: number): void { mixer.stopAllAction(); mixer.clipAction(clip).play(); mixer.setTime(Math.min(times[k], clip.duration - 1e-6)); root.updateMatrixWorld(true); },
    pose(): Pose { const out = new Float64Array(bones.length * 16); bones.forEach((b, i) => out.set(b.matrixWorld.clone().multiply(inverses[i]).elements, i * 16)); return out; },
    stop(): void { mixer.stopAllAction(); mixer.uncacheRoot(root); },
  };
}

/** Punkte der Sohle eines Fußes und welche davon die Spitze sind. Was nicht am Fuß hängt, etwa ein Besen, zählt nicht. */
function soleOf({ parts, bones }: Source, rest: Pose, side: Side): { part: Points; tip: number[] } {
  const position: number[] = [], joint: number[] = [], weight: number[] = [], z: number[] = [], foot = new Set(bones.flatMap((b, i) => (b.name === `foot_${side}` || b.name === `toe_${side}` ? [i] : [])));
  for (const p of parts.values()) {
    const at = bend(p, rest), share = (i: number) => [0, 1, 2, 3].reduce((s, k) => s + (foot.has(p.joint[i * 4 + k]) ? p.weight[i * 4 + k] : 0), 0);
    for (let i = 0; i < at.length / 3; i++) if (at[i * 3 + 1] < SOLE && share(i) > 0.5) {
      position.push(...p.position.subarray(i * 3, i * 3 + 3)); joint.push(...p.joint.subarray(i * 4, i * 4 + 4)); weight.push(...p.weight.subarray(i * 4, i * 4 + 4)); z.push(at[i * 3 + 2]);
    }
  }
  if (!z.length) fail("figure.gait-sole", `Fuß ${side}: keine Sohle am Boden gefunden`);
  const front = z.reduce((m, v) => Math.max(m, v), -Infinity);
  return { part: { position: Float32Array.from(position), normal: new Float32Array(0), joint: Uint16Array.from(joint), weight: Float32Array.from(weight) }, tip: z.flatMap((v, k) => (v > front - 0.006 ? [k] : [])) };
}

/** Beginn der Runde dieses Fußes: `extras.steps` nennt das Aufsetzen, sonst links am Anfang, rechts nach der Hälfte. */
function lateOf({ clip }: Walk, side: Side): number {
  const step = (clip.userData.steps as { t: number; foot: Side }[] | undefined)?.find((s) => s.foot === side), late = step ? 1 - step.t / clip.duration : side === "l" ? 0 : 0.5;
  return (Math.round(late * 1e6) / 1e6) % 1;
}

/** Wo die Sohlen im gelieferten Gang sind. Einmal je Figur, alles Weitere rechnet darauf. */
export function footTracks(source: Source): Record<Side, FootTrack> {
  const walk = walkOf(source), { at, pose, stop } = player(source, walk);
  source.root.updateMatrixWorld(true);
  const rest = pose(), tracks = SIDES.map((side) => {
    const { part, tip } = soleOf(source, rest, side), late = lateOf(walk, side), mean = (p: Float64Array, axis: number) => tip.reduce((s, i) => s + p[i * 3 + axis], 0) / tip.length;
    const track: FootTrack = { side, phase: [], low: [], ahead: [], aside: [], points: [] };
    for (let k = 0; k < walk.count; k++) {
      at(k);
      const p = bend(part, pose()), phase = (k / walk.count + late) % 1;
      let low = Infinity;
      for (let i = 1; i < p.length; i += 3) low = Math.min(low, p[i]);
      track.phase.push(phase); track.low.push(low); track.ahead.push(mean(p, 2) + walk.stride * phase); track.aside.push(mean(p, 0));
      for (let i = 2; i < p.length; i += 3) p[i] += walk.stride * phase;
      track.points.push(p);
    }
    return track;
  });
  stop();
  return { l: tracks[0], r: tracks[1] };
}

const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

/** Wie weit der Fuß in jedem Schlüsselbild zur Seite, nach oben und nach vorn muss. */
export function shiftFoot({ phase, low, ahead, aside }: FootTrack, { release, rise, clear, until, home, calm }: GaitTiming): FootShift {
  // Wo die Spitze liegt, während der ganze Fuß flach steht: Dort bleibt sie, bis er sich löst
  const flat = low.map((_, k) => k).filter((k) => phase[k] > FLAT[0] && phase[k] < FLAT[1]), mean = (list: number[]) => flat.reduce((s, k) => s + list[k], 0) / flat.length, z0 = mean(ahead), x0 = mean(aside);
  const stands = phase.map((p) => p > FLAT[1] && p <= release), swings = phase.map((p) => p > release && p < home), hold = stands.map((s, k) => (s ? 1e3 : swings[k] ? 0 : 1e3));
  const dz = smoothest(ahead.map((z, k) => (stands[k] ? z0 - z : 0)), hold), dx = smoothest(aside.map((x, k) => (stands[k] ? x0 - x : 0)), hold);
  const up = low.map((y, k) => (phase[k] > FLAT[1] && phase[k] < until ? Math.max(0, clear * smooth((phase[k] - release + 0.004) / rise) - y) : 0));
  const dy = smoothest(up, phase.map((p, k) => (p > FLAT[1] && p < release + rise + 0.03 ? 50 : swings[k] ? 0.4 : 1e3)), calm);
  return { dx, dy, dz };
}

/** Dreht `q` so, dass die Werte von Schlüssel zu Schlüssel nicht das Vorzeichen wechseln, und schließt die Runde. */
function closed(v: number[]): number[] {
  v.push(...v.slice(0, 4));
  for (let k = 4; k < v.length; k += 4) if (v[k] * v[k - 4] + v[k + 1] * v[k - 3] + v[k + 2] * v[k - 2] + v[k + 3] * v[k - 1] < 0) for (let j = 0; j < 4; j++) v[k + j] *= -1;
  return v;
}

type Leg = readonly [Bone, Bone, Bone];
/** Fußgelenk um `by` versetzen, Fuß behält seine Drehung in der Welt. Gibt zurück, wie weit das Ziel zu weit weg war. */
function moveFoot([thigh, shin, foot]: Leg, by: Vector3): number {
  const ankle = foot.getWorldPosition(new Vector3()), world = foot.getWorldQuaternion(new Quaternion()), knee = shin.getWorldPosition(new Vector3()), hip = thigh.getWorldPosition(new Vector3());
  const pole = knee.clone().sub(hip.clone().lerp(ankle, 0.5)), miss = solveTwoBone({ upper: thigh, lower: shin, end: foot, restPole: new Vector3(0, 0, 1) }, ankle.add(by), pole);
  setWorldQuaternion(foot, world);
  return miss;
}

export type Planted = { clip: AnimationClip; change: GaitChange; /** Weiteste Stelle, die ein Bein nicht erreicht, in Metern */ miss: number };
/** Gang mit den Verschiebungen aus `shiftFoot`. Alle anderen Spuren sind dieselben Objekte wie in der Quelle. */
export function applyShifts(source: Source, shifts: Record<Side, FootShift>): Planted {
  const walk = walkOf(source), { at, stop } = player(source, walk), change: GaitChange = { shift: 0, lift: 0, turn: 0 }, turned = new Map<string, number[]>();
  let miss = 0;
  for (const side of SIDES) {
    const { dx, dy, dz } = shifts[side], names = [`thigh_${side}`, `shin_${side}`, `foot_${side}`], leg = names.map((name) => source.bones.find((b) => b.name === name)!) as unknown as Leg, out: number[][] = [[], [], []];
    for (let k = 0; k < walk.count; k++) {
      at(k);
      const moved = Math.hypot(dx[k], dz[k]), before = leg.map((b) => b.quaternion.clone());
      change.shift = Math.max(change.shift, moved); change.lift = Math.max(change.lift, dy[k]);
      if (Math.hypot(moved, dy[k]) > 2e-5) miss = Math.max(miss, moveFoot(leg, new Vector3(dx[k], dy[k], dz[k])));
      leg.forEach((b, i) => { change.turn = Math.max(change.turn, (b.quaternion.angleTo(before[i]) * 180) / Math.PI); out[i].push(...b.quaternion.toArray()); });
    }
    out.forEach((v, i) => turned.set(`${names[i]}.quaternion`, closed(v)));
  }
  stop();
  const { clip } = walk, next = new AnimationClip("walk", clip.duration, clip.tracks.map((t) => (turned.has(t.name) ? new QuaternionKeyframeTrack(t.name, walk.times, turned.get(t.name)!) : t)));
  next.userData = clip.userData;
  return { clip: next, change, miss };
}

/** Gang mit stehenden Füßen zu festen Zeiten. */
export function plantWalk(source: Source, timing: GaitTiming = TIMING): Planted {
  const tracks = footTracks(source), planted = applyShifts(source, { l: shiftFoot(tracks.l, timing), r: shiftFoot(tracks.r, timing) });
  if (planted.miss > 0.0005) fail("figure.gait-reach", `ein Fuß ist um ${(planted.miss * 1000).toFixed(1)} mm zu weit weg`);
  return planted;
}
