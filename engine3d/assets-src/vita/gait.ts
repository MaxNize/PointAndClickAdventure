// Setzt Vitas Füße beim Gang auf ihre Bahn. Der Clip der Vorlage bleibt, wie er ist. Hier entsteht eine Kopie, in der nur Oberschenkel,
// Unterschenkel und Fuß andere Drehungen haben. Fußhaltung, Knierichtung, Hüfte, Oberkörper und Takt sind die seinen.
//
// Was nicht stimmte: Beim Abstoßen blieb die Schuhspitze flach am Boden, während der Fuß schon nach vorn zog, 3,9 cm weit.
// Jetzt steht die Spitze still, bis der Fuß sich löst, und hebt sich dann zügig. Den Rückstand von gut einem Zentimeter holt
// er im Durchschwingen auf, mit so wenig Ruck wie möglich.
import { AnimationClip, AnimationMixer, Quaternion, QuaternionKeyframeTrack, Vector3 } from "three";
import { setWorldQuaternion, solveTwoBone } from "../../src/world/ik.ts";
import { bend, type Pose } from "./pose.ts";
import type { Source } from "./source.ts";

type Side = "l" | "r";
export type GaitChange = { /** Größte Verschiebung des Fußgelenks am Boden und nach oben, in Metern */ shift: number; lift: number; /** Größte Änderung eines Gelenks in Grad */ turn: number };

/** Zeiten als Anteil der Runde, gezählt ab dem Aufsetzen dieses Fußes. */
export type GaitTiming = {
  /** Bis hierhin liegt die Spitze still. */ release: number;
  /** So lange braucht sie danach, bis sie `clear` Meter über dem Boden ist. */ rise: number; clear: number;
  /** Ab hier geht der Fuß wieder auf der Bahn der Vorlage. */ home: number;
  /** Wie weich er sich hebt. */ calm: number;
};
export const TIMING: GaitTiming = { release: 0.56, rise: 0.055, clear: 0.0045, home: 0.86, calm: 20 };
/** Der ganze Fuß liegt flach. Aus dieser Zeit kommt der Ort der Spitze. */
const FLAT = [0.13, 0.36];

/**
 * Runde Folge mit kleinstem Ruck: Wo `hold` groß ist, trifft sie `goal`, sonst geht sie den weichsten Weg. So glättet auch
 * die Vorlage ihre Fußbahnen.
 */
export function smoothest(goal: readonly number[], hold: readonly number[], calm = 1): number[] {
  const n = goal.length, a = Array.from({ length: n }, () => new Float64Array(n + 1)), third = [-1, 3, -3, 1], scale = calm * 1e-9 * n ** 6 / n;
  for (let i = 0; i < n; i++) {
    for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) a[(i + p) % n][(i + q) % n] += scale * third[p] * third[q];
    a[i][i] += hold[i]; a[i][n] += hold[i] * goal[i];
  }
  for (let c = 0; c < n; c++) {
    let best = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[best][c])) best = r;
    [a[c], a[best]] = [a[best], a[c]];
    for (let r = c + 1; r < n; r++) { const f = a[r][c] / a[c][c]; if (f) for (let k = c; k <= n; k++) a[r][k] -= f * a[c][k]; }
  }
  const out = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = a[r][n]; for (let k = r + 1; k < n; k++) s -= a[r][k] * out[k]; out[r] = s / a[r][r]; }
  return out;
}

const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

export function plantWalk(source: Source, { release, rise, clear, home, calm }: GaitTiming = TIMING): { clip: AnimationClip; change: GaitChange } {
  const { root, bones, inverses } = source, walk = source.clips.find((c) => c.name === "walk")!, stride = walk.userData.stride as number, bone = (name: string) => bones.find((b) => b.name === name)!;
  const times = [...walk.tracks.find((t) => t.name === "foot_l.quaternion")!.times], n = times.length - 1, mixer = new AnimationMixer(root), change: GaitChange = { shift: 0, lift: 0, turn: 0 };
  // Sohlenpunkte je Fuß in Ruhe, dieselben wie in tools/check/figure.ts
  const poseNow = (): Pose => { const out = new Float64Array(bones.length * 16); bones.forEach((b, i) => out.set(b.matrixWorld.clone().multiply(inverses[i]).elements, i * 16)); return out; };
  root.updateMatrixWorld(true);
  const restPose = poseNow(), sole = (side: Side) => {
    const position: number[] = [], joint: number[] = [], weight: number[] = [], z: number[] = [];
    for (const p of source.parts.values()) { const rest = bend(p, restPose); for (let i = 0; i < rest.length / 3; i++) if (rest[i * 3 + 1] < 0.004 && rest[i * 3] < 0 === (side === "l")) { position.push(...p.position.subarray(i * 3, i * 3 + 3)); joint.push(...p.joint.subarray(i * 4, i * 4 + 4)); weight.push(...p.weight.subarray(i * 4, i * 4 + 4)); z.push(rest[i * 3 + 2]); } }
    if (!z.length) throw new Error("vita.gait-sole: keine Sohle am Boden gefunden");
    const front = z.reduce((m, v) => Math.max(m, v), -Infinity);
    return { part: { position: Float32Array.from(position), normal: new Float32Array(0), joint: Uint16Array.from(joint), weight: Float32Array.from(weight) }, tip: z.flatMap((v, k) => (v > front - 0.006 ? [k] : [])) };
  };
  const at = (k: number): void => { mixer.stopAllAction(); mixer.clipAction(walk).play(); mixer.setTime(Math.min(times[k], walk.duration - 1e-6)); root.updateMatrixWorld(true); };
  const turned = new Map<string, number[]>();
  for (const [side, late] of [["l", 0], ["r", 0.5]] as const) {
    const names = [`thigh_${side}`, `shin_${side}`, `foot_${side}`], [thigh, shin, foot] = names.map(bone), { part, tip } = sole(side);
    const phase = (k: number) => (k / n + late) % 1, low: number[] = [], ahead: number[] = [], aside: number[] = [];
    for (let k = 0; k < n; k++) {
      at(k);
      const p = bend(part, poseNow());
      let y = Infinity;
      for (let i = 1; i < p.length; i += 3) y = Math.min(y, p[i]);
      low.push(y); ahead.push(tip.reduce((s, i) => s + p[i * 3 + 2], 0) / tip.length + stride * phase(k)); aside.push(tip.reduce((s, i) => s + p[i * 3], 0) / tip.length);
    }
    // Wo die Spitze liegt, während der ganze Fuß flach steht: Dort bleibt sie, bis er sich löst
    const flat = low.map((_, k) => k).filter((k) => phase(k) > FLAT[0] && phase(k) < FLAT[1]), mean = (list: number[]) => flat.reduce((s, k) => s + list[k], 0) / flat.length, z0 = mean(ahead), x0 = mean(aside);
    const stands = low.map((_, k) => phase(k) > FLAT[1] && phase(k) <= release), swings = low.map((_, k) => phase(k) > release && phase(k) < home), hold = stands.map((s, k) => (s ? 1e3 : swings[k] ? 0 : 1e3));
    const dz = smoothest(ahead.map((z, k) => (stands[k] ? z0 - z : 0)), hold), dx = smoothest(aside.map((x, k) => (stands[k] ? x0 - x : 0)), hold);
    const wanted = low.map((_, k) => clear * smooth((phase(k) - release + 0.004) / rise)), up = low.map((y, k) => (phase(k) > FLAT[1] && phase(k) < 0.7 ? Math.max(0, wanted[k] - y) : 0));
    const dy = smoothest(up, low.map((_, k) => (phase(k) > FLAT[1] && phase(k) < release + rise + 0.03 ? 50 : swings[k] ? 0.4 : 1e3)), calm);
    const out: number[][] = [[], [], []], ankle = new Vector3(), knee = new Vector3(), hip = new Vector3(), world = new Quaternion();
    for (let k = 0; k < n; k++) {
      at(k);
      foot.getWorldPosition(ankle); foot.getWorldQuaternion(world); shin.getWorldPosition(knee); thigh.getWorldPosition(hip);
      const moved = Math.hypot(dx[k], dz[k]), before = [thigh, shin, foot].map((b) => b.quaternion.clone());
      change.shift = Math.max(change.shift, moved); change.lift = Math.max(change.lift, dy[k]);
      if (Math.hypot(moved, dy[k]) > 2e-5) {
        const pole = knee.clone().sub(hip.clone().lerp(ankle, 0.5)), miss = solveTwoBone({ upper: thigh, lower: shin, end: foot, restPole: new Vector3(0, 0, 1) }, ankle.add(new Vector3(dx[k], dy[k], dz[k])), pole);
        if (miss > 0.0005) throw new Error(`vita.gait-reach: Fuß ${side} ist bei ${phase(k).toFixed(2)} um ${(miss * 1000).toFixed(1)} mm zu weit weg`);
        setWorldQuaternion(foot, world);
      }
      [thigh, shin, foot].forEach((b, i) => { change.turn = Math.max(change.turn, (b.quaternion.angleTo(before[i]) * 180) / Math.PI); out[i].push(...b.quaternion.toArray()); });
    }
    out.forEach((v, i) => { v.push(...v.slice(0, 4)); for (let k = 4; k < v.length; k += 4) if (v[k] * v[k - 4] + v[k + 1] * v[k - 3] + v[k + 2] * v[k - 2] + v[k + 3] * v[k - 1] < 0) for (let j = 0; j < 4; j++) v[k + j] *= -1; turned.set(`${names[i]}.quaternion`, v); });
  }
  mixer.stopAllAction(); mixer.uncacheRoot(root);
  const clip = new AnimationClip("walk", walk.duration, walk.tracks.map((t) => (turned.has(t.name) ? new QuaternionKeyframeTrack(t.name, times, turned.get(t.name)!) : t)));
  clip.userData = walk.userData;
  return { clip, change };
}
