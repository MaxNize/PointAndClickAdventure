// Huberts Bewegungen. Längen stehen in animations.json. Er ist schwer: Das Gewicht wandert vor jeder
// Bewegung, nichts beginnt plötzlich. Die linke Faust lässt den Besen nie los, die Borsten bleiben am Boden.
import type { AnimationClip } from "three";
import type { Kit } from "../kit/index.ts";
import type { Poser } from "../kit/clip.ts";
import type { Rig } from "../kit/rig.ts";
import { hold, type BroomPose } from "./broom.ts";
import { SIDES } from "./measures.ts";

/** Besen in Ruhe: neben dem linken Stiefel, er stützt sich darauf. */
const IDLE: BroomPose = { x: -0.355, z: 0.345, lean: 11.5, toward: 12, y: -0.003 }, IDLE_GRIP = 1.19;
/** Beide Fäuste am Stiel, Kopf links vorn. Die obere (rechte) Faust liegt vor dem Bauch. */
const READY: BroomPose = { x: -0.42, z: 0.8, lean: 21.5, toward: 50, y: -0.004 }, LOWER = 1, UPPER = 1.345;
/** Richtung des Zugs am Boden: weg von ihm, nach links vorn. */
const STROKE = [-0.743, 0.669] as const;

type Stand = { x?: number; y?: number; z?: number; /** Atem −1 bis 1. */ breath?: number; /** Rechter Arm: Anteil der lockeren Haltung. */ right?: number };

export function clips(kit: Kit, rig: Rig): AnimationClip[] {
  const { keyed, wave } = kit, ankle = rig.at("foot_l")[1], mix = (a: number, b: number, t: number) => a + (b - a) * t;
  /** Der Besen geht erst nach vorn und kippt dann, sonst führe der Stiel durch den Bauch. */
  const between = (a: BroomPose, b: BroomPose, t: number): BroomPose => ({ x: mix(a.x, b.x, t), z: mix(a.z, b.z, Math.max(0, t) ** 0.75), y: mix(a.y ?? 0, b.y ?? 0, t), lean: mix(a.lean, b.lean, t), toward: mix(a.toward ?? 0, b.toward ?? 0, Math.max(0, t) ** 1.7) });

  /** Breitbeinig, Bauch vor, Kopf zwischen den Schultern, rechte Faust vom Körper weg. */
  const stand = (p: Poser, { x = 0, y = 0, z = 0, breath = 0, right = 1 }: Stand = {}) => {
    p.move("hips", 0.012 + x, -0.022 + y, -0.012 + z);
    p.turn("hips", -1.5, 3, 1.2);
    p.turn("spine", -1 - breath * 0.5, -1.5, -0.8);
    p.turn("chest", 4 - breath * 1.4, -2, -0.6);
    p.turn("neck", 5, 0, 0);
    p.turn("head", -3 + breath * 0.6, -3, 0.8);
    for (const [side, s] of SIDES) { p.foot(side, { at: [s * (side === "l" ? 0.112 : 0.1), ankle, side === "l" ? 0.035 : -0.03], yaw: side === "l" ? 15 : 11, knee: 5 }); p.turn(`shoulder_${side}`, 0, 0, s * (3 + breath * 1.6)); }
    p.turn("upperarm_r", 3 * right, 0, 6 + breath * 0.5); p.turn("forearm_r", (-20 + breath) * right, -8 * right, 0); p.turn("hand_r", -4 * right, -14 * right, 0);
  };

  const idle = kit.clip(rig, {
    name: "idle", seconds: 4, fps: 24,
    pose(p, t, phase) {
      const breath = wave(phase * 2, 0.02), shift = wave(phase, 0.12);
      // Bei 1,1 s stützt er sich fester auf den Besen, bei 2,3 s schüttelt er brummend den Kopf
      const press = keyed(t, [[0, 0], [0.8, 0], [1.2, 1], [1.45, 0.6], [2, 0], [4, 0]]), grumble = keyed(t, [[0, 0], [2.2, 0], [2.34, 1], [2.8, 0.8], [3.05, 0], [4, 0]]), shake = grumble * wave((t - 2.3) / 0.29);
      stand(p, { breath, x: 0.01 * shift - 0.012 * press, y: 0.003 * breath - 0.006 * press });
      p.turn("chest", 1.5 * press, 0, 1.2 * press); p.turn("neck", 2 * grumble, shake * 2.5, 0); p.turn("head", 2 * press + 3 * grumble, shake * 7 - 4 * press, 0);
      p.turn("jaw", grumble * (2.5 + 2.5 * wave((t - 2.3) / 0.22)), 0, 0);
      p.turn("forearm_r", -5 * grumble, 0, 0);
      hold(p, { ...IDLE, y: IDLE.y! - 0.004 * press, lean: IDLE.lean + 0.8 * press }, { left: IDLE_GRIP });
    },
  });

  const STRIDE = 1.1;
  const walk = kit.clip(rig, {
    name: "walk", seconds: 1, fps: 40, extras: { stride: STRIDE, steps: [{ t: 0, foot: "l" }, { t: 0.5, foot: "r" }] },
    pose(p, _, phase) {
      kit.walk(p, phase, { seconds: 1, stride: STRIDE, duty: 0.57, heel: 0.103, ball: 0.13, ballHeight: 0.034, drop: 0.046, bob: 0.017, sway: 0.036, yaw: 6, roll: 5.5, twist: 8, lean: 6, arms: 21, elbow: 27, spread: 9, toes: 6, width: 0.016, strike: 15, push: 37, lift: 0.04, shift: -0.03 });
      // Jeder Tritt sackt durch Schultern und Kopf nach
      const thud = Math.exp(-((((phase * 2) % 1) - 0.14) ** 2) / 0.012);
      p.turn("chest", 1.8 * thud, 0, 0); p.turn("neck", 5 + 1.5 * thud, 0, 0); p.turn("head", -4 + 2 * thud, 0, 0);
      for (const [side, s] of SIDES) p.turn(`shoulder_${side}`, 0, 0, s * (2 - 3 * thud));
      // Er schiebt den Besen vor sich her, bei jedem Tritt ein kleiner Schub
      hold(p, { x: -0.43 - 0.03 * wave(phase), z: 0.54 + 0.022 * wave(phase * 2, 0.02), lean: 16 + 1.2 * wave(phase * 2, 0.02), toward: 10, y: -0.007 }, { left: 1.25, shoulders: [0, -0.03, 0.05], elbows: { l: [-0.8, -0.6, -0.4] } });
    },
  });

  const talk = kit.clip(rig, {
    name: "talk", seconds: 2.4,
    pose(p, t, phase) {
      // Die freie Faust hebt sich, pocht zweimal in die Luft und sinkt wieder. Der Besen bleibt stehen.
      const up = keyed(t, [[0, 0], [0.12, -0.08], [0.42, 1], [1.45, 0.92], [2, 0], [2.4, 0]]), beat = keyed(t, [[0, 0], [0.42, 0], [0.54, 1], [0.68, -0.1], [0.84, 0.9], [1, 0], [1.14, 1.1], [1.34, 0], [2.4, 0]]);
      const nod = keyed(t, [[0, 0], [0.3, 3], [0.55, -2.4], [0.8, 1.6], [1.15, 3.8], [1.6, 3.2], [1.95, -1], [2.4, 0]]);
      stand(p, { breath: wave(phase * 2) * 0.5, x: 0.012 * up, z: 0.012 * up - 0.006 * beat, y: -0.004 * beat });
      p.turn("spine", 2 * up, -4 * up, 0); p.turn("chest", 2.5 * up + beat * 1.6, -5 * up, -1.5 * up); p.turn("neck", nod * 0.4 + 2 * up, 2 * up, 0); p.turn("head", nod + 1.5 * beat, 5 * up, -2 * up);
      p.turn("shoulder_r", -4 * up, 0, 4 * up); p.turn("upperarm_r", -34 * up + beat * 5, 0, 9 * up); p.turn("forearm_r", -62 * up + beat * 17, -14 * up, 0); p.turn("hand_r", 10 * up - beat * 12, 24 * up, 0);
      p.turn("jaw", keyed(t, [[0, 0], [0.12, 6], [0.3, 2], [0.46, 10], [0.6, 0], [0.8, 8], [0.95, 2], [1.12, 10], [1.3, 0], [1.5, 0], [1.64, 8], [1.8, 2], [1.96, 9], [2.2, 0], [2.4, 0]]), 0, 0);
      hold(p, { ...IDLE, y: IDLE.y! - 0.003 * beat }, { left: IDLE_GRIP, shoulders: [0, 0, 0.03] });
    },
  });

  /** Fegen mit beiden Fäusten. `k`: Stand des Zugs, −0,4 nah bis 1 weit. `go`: 0 Ruhe, 1 ganz im Fegen. */
  const sweep = (p: Poser, k: number, go: number, grab: number, force: number, breath: number) => {
    const reach = 0.24 * k, push = Math.max(0, k);
    stand(p, { breath: breath * 0.6, right: 1 - go, x: go * (-0.02 - 0.032 * k), z: go * (0 + 0.034 * k), y: go * (-0.022 - 0.012 * push) });
    p.turn("hips", go * 5, go * (1 - 5 * k), go * 0.8 * k); p.turn("spine", go * (5 + 3.5 * push), go * (6 - 4 * k), go * 1.2); p.turn("chest", go * (6 + 3.5 * push), go * (9 - 5 * k), go * 2.5);
    // Der Blick bleibt am Besenkopf
    p.turn("neck", go * 6, go * (-13 + 3 * k), 0); p.turn("head", go * (9 - 5 * push), go * (-19 + 4 * k), go * -2);
    p.turn("jaw", go * force * 5 * push, 0, 0);
    p.turn("shoulder_l", go * -6, go * 14, go * 3); p.turn("shoulder_r", go * -8, go * -18, 0);
    // Auf dem Weg zum Stiel schwingt die rechte Faust um den Bauch herum
    const swing = 4 * grab * (1 - grab), out = Math.max(go, swing); p.turn("upperarm_r", -62 * out, 0, 22 * swing + 4 * go); p.turn("forearm_r", -48 * out, 0, 0);
    const far: BroomPose = { ...READY, x: READY.x + STROKE[0] * reach, z: READY.z + STROKE[1] * reach, lean: READY.lean + 4.2 * k, y: READY.y! - 0.009 * force * push };
    hold(p, between(IDLE, far, go), { left: mix(IDLE_GRIP, LOWER, go), right: UPPER, grab, shoulders: [0, -0.03 * go, 0.17 * go], elbows: { l: [mix(-0.75, -0.9, go), -0.55, mix(-0.6, -0.35, go)], r: [0.95, -0.4, -0.3] } });
  };

  // Drei wütende Züge, danach stellt er den Besen wieder neben sich
  const fegen = kit.clip(rig, {
    name: "fegen", seconds: 2.4, fps: 40,
    pose(p, t) {
      const go = keyed(t, [[0, 0], [0.34, 1], [1.96, 1], [2.36, 0], [2.4, 0]]), grab = keyed(t, [[0, 0], [0.06, 0], [0.3, 1], [2, 1], [2.24, 0], [2.4, 0]]);
      const k = keyed(t, [[0, 0], [0.42, -0.4], [0.5, -0.36], [0.72, 1], [0.8, 0.96], [1.04, -0.36], [1.1, -0.34], [1.3, 0.9], [1.37, 0.88], [1.6, -0.3], [1.66, -0.28], [1.84, 0.95], [1.92, 0.9], [2.3, 0], [2.4, 0]]);
      sweep(p, k, go, grab, 1, 0);
    },
  });
  // Ruheclip der Galerie: zwei ungleiche Züge, läuft endlos. Anfang und Ende sind die Haltung zwischen zwei Zügen.
  const calm = kit.clip(rig, {
    name: "fegen-ruhig", seconds: 2.4,
    pose(p, t, phase) { sweep(p, keyed(t, [[0, -0.35], [0.46, 0.74], [0.6, 0.7], [1.16, -0.3], [1.26, -0.28], [1.7, 1], [1.84, 0.95], [2.4, -0.35]]), 1, 1, 0.45, wave(phase * 2)); },
  });
  return [idle, walk, talk, fegen, calm];
}
