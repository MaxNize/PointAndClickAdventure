// Lios Bewegungen. Längen stehen in animations.json. Alle Clips außer `walk` beginnen und enden in derselben
// lockeren Haltung: Gewicht auf dem rechten Bein, linker Fuß etwas vor, Kopf leicht vorgestreckt, neugierig.
import type { AnimationClip } from "three";
import type { Kit } from "../kit/index.ts";
import type { Poser } from "../kit/clip.ts";
import type { Rig } from "../kit/rig.ts";
import { HAND_ROLL } from "./body.ts";

const SIDES = [["l", -1], ["r", 1]] as const;
type Stand = { /** Hüfte in Metern dazu. */ x?: number; y?: number; z?: number; /** Füße in der Luft: Höhe und Spitze. */ air?: number; /** Atem −1 bis 1. */ breath?: number; /** Haltung lösen, 0 bis 1. */ loose?: number };

export function clips(kit: Kit, rig: Rig): AnimationClip[] {
  const { keyed, wave } = kit, ankle = rig.at("foot_l")[1];

  /** Grundhaltung im Stand, die jeder Clip benutzt. */
  const stand = (p: Poser, { x = 0, y = 0, z = 0, air = 0, breath = 0, loose = 1 }: Stand = {}) => {
    p.move("hips", 0.013 * loose + x, -0.009 + y, z);
    p.turn("hips", 1, -4 * loose, 2.6 * loose);
    p.turn("spine", 1.5 - breath * 0.5, 2 * loose, -2.4 * loose);
    p.turn("chest", 2.5 - breath * 1.3, 4 * loose, -2.2 * loose);
    p.turn("neck", 4, 0, 1 * loose);
    p.turn("head", -5 + breath * 0.5, -3 * loose, 2.2 * loose);
    for (const [side, s] of SIDES) {
      const ahead = side === "l" ? 0.024 : -0.012, dx = side === "l" ? -0.012 : 0.004;
      p.foot(side, { at: [s * 0.054 + dx, ankle + air, ahead + air * -0.12], yaw: side === "l" ? 16 : 7, knee: side === "l" ? 4 : 0, pitch: air * 260 });
      p.turn(`shoulder_${side}`, 0, 0, s * (0.6 + breath * 1.5));
    }
    p.turn("upperarm_l", 1, 0, -0.5 - breath * 0.4); p.turn("forearm_l", -13 + breath * 1.2, 4, 0); p.turn("hand_l", -3, 0, 3);
    p.turn("upperarm_r", -2, 0, 0.5 + breath * 0.4); p.turn("forearm_r", -18 + breath * 1.2, -5, 0); p.turn("hand_r", -6, 0, -3);
  };

  const idle = kit.clip(rig, {
    name: "idle", seconds: 4, fps: 20,
    pose(p, t, phase) {
      const breath = wave(phase * 2, 0.02);
      stand(p, { breath, x: 0.009 * wave(phase, 0.1), y: 0.0025 * breath });
      // Zweimal in vier Sekunden fällt ihm etwas auf: erst links oben, dann rechts
      const look = keyed(t, [[0, 0], [1.15, 0], [1.5, 1], [2.25, 1], [2.65, -0.75], [3.2, -0.65], [3.8, 0], [4, 0]]), up = keyed(t, [[0, 0], [1.15, 0], [1.55, 1], [2.3, 0.9], [2.7, -0.3], [3.2, -0.2], [3.8, 0], [4, 0]]);
      p.turn("chest", 0, look * 4, look); p.turn("neck", -up * 2, look * 7, 0); p.turn("head", -up * 6, look * 13, -look * 5);
      p.turn("forearm_r", -3 * keyed(t, [[0, 0], [1.3, 0], [1.8, 1], [2.6, 0], [4, 0]]), 0, 0);
    },
  });

  const STRIDE = 1.15;
  const walk = kit.clip(rig, {
    name: "walk", seconds: 0.72, fps: 50, extras: { stride: STRIDE, steps: [{ t: 0, foot: "l" }, { t: 0.36, foot: "r" }] },
    pose: (p, _, phase) => kit.walk(p, phase, { seconds: 0.72, stride: STRIDE, heel: 0.047, ball: 0.062, ballHeight: 0.018, drop: 0.041, bob: 0.012, shift: -0.022, lift: 0.045, push: 58, strike: 22, lean: 6, arms: 28, elbow: 24, spread: 4, toes: 6, width: -0.014 }),
  });

  const talk = kit.clip(rig, {
    name: "talk", seconds: 2.4,
    pose(p, t, phase) {
      stand(p, { breath: wave(phase * 2) * 0.6, x: 0.004 * wave(phase, 0.2), z: 0.004 * wave(phase) });
      // Linke Hand erklärt: heben, aufklappen, zwei kleine Schläge, sinken. Die rechte antwortet kurz.
      const up = keyed(t, [[0, 0], [0.34, 1], [1.5, 0.92], [2.05, 0], [2.4, 0]]), beat = keyed(t, [[0, 0], [0.42, 0], [0.56, 1], [0.74, 0], [1.02, 0], [1.16, 1.2], [1.36, 0], [2.4, 0]]), open = keyed(t, [[0, 0], [0.3, 0], [0.62, 1], [1.4, 1], [1.9, 0], [2.4, 0]]);
      const other = keyed(t, [[0, 0], [0.85, 0], [1.2, 1], [1.55, 0.8], [2.1, 0], [2.4, 0]]);
      p.turn("upperarm_l", -24 * up + beat * 3, 0, -7 * up - open * 4); p.turn("forearm_l", -66 * up + beat * 11, open * -16, 0); p.turn("hand_l", 14 * up - beat * 14, -62 * open, -8 * open);
      p.turn("upperarm_r", -9 * other, 0, 4 * other); p.turn("forearm_r", -34 * other, 10 * other, 0); p.turn("hand_r", 8 * other, 38 * other, 0);
      p.turn("shoulder_l", 0, 0, -3 * up);
      const nod = keyed(t, [[0, 0], [0.3, 3], [0.65, -2], [1.15, 3.5], [1.6, -2.5], [2, 1], [2.4, 0]]);
      p.turn("chest", nod * 0.35, 3 * up - 3 * other, 0); p.turn("neck", nod * 0.4, 0, 0); p.turn("head", nod, 5 * up - 4 * other, -3 * open + 2 * other);
      p.turn("jaw", keyed(t, [[0, 0], [0.2, 4], [0.3, 9], [0.45, 1], [0.6, 8], [0.8, 9], [1, 3], [1.15, 8], [1.5, 0], [1.7, 4], [1.85, 10], [2, 3], [2.3, 0], [2.4, 0]]), 0, 0);
    },
  });

  const jubeln = kit.clip(rig, {
    name: "jubeln", seconds: 1.8, fps: 40,
    pose(p, t) {
      // Ausholen, Sprung mit dem höchsten Punkt bei 0,4 s, weich landen, zweimal nachfedern, Arme sinken lassen
      const air = Math.max(0, 1 - ((t - 0.4) / 0.19) ** 2) * 0.135, dip = keyed(t, [[0, 0], [0.14, 1], [0.21, 0.25], [0.24, 0], [0.57, 0], [0.68, 0.85], [0.84, 0.05], [1, 0.38], [1.16, 0.05], [1.32, 0.25], [1.48, 0], [1.8, 0]]);
      const up = keyed(t, [[0, 0], [0.12, -0.1], [0.36, 1], [1.42, 0.97], [1.72, 0.05], [1.8, 0]]), shake = up * wave(t / 0.36) * keyed(t, [[0, 0], [0.5, 0], [0.7, 1], [1.3, 1], [1.5, 0], [1.8, 0]]), joy = keyed(t, [[0, 0], [0.25, 0.6], [0.42, 1], [1.3, 0.8], [1.8, 0]]);
      stand(p, { y: air - dip * 0.042, air, loose: 1 - joy * 0.7, z: -dip * 0.012 });
      if (air > 0) for (const [side, s] of SIDES) { const free = Math.min(1, air / 0.05), ground = side === "l" ? -0.066 : 0.058; p.foot(side, { at: [ground + (s * 0.062 - ground) * free, ankle + air * 0.98, side === "l" ? 0.024 - air * 0.75 : -0.012 - air * 0.35], yaw: side === "l" ? 16 - 6 * free : 7 + 3 * free, pitch: Math.min(42, air * 420), knee: 6 }); }
      p.turn("spine", dip * 7 - joy * 5, 0, shake * 2); p.turn("chest", dip * 5 - joy * 7, shake * 3, shake * 2); p.turn("neck", dip * 2 - joy * 4, 0, 0); p.turn("head", -joy * 9 + dip * 3, shake * -4, shake * 3);
      p.turn("jaw", joy * 11, 0, 0);
      for (const [side, s] of SIDES) {
        const high = side === "l" ? 1 : 0.94;
        p.turn(`shoulder_${side}`, -8 * up, 0, s * 27 * up); // Schlüsselbein nimmt einen Teil des Wegs ab
        p.turn(`upperarm_${side}`, -46 * Math.sin(Math.PI * Math.min(1, Math.max(0, up))) - 16 * up, 0, s * (118 * high * up + shake * 7));
        p.turn(`forearm_${side}`, up > 0 ? -16 * up : -40 * up, 0, s * (12 * up + shake * 9)); p.turn(`hand_${side}`, 0, s * -50 * up, s * shake * 10);
      }
    },
  });

  const klatschen = kit.clip(rig, {
    name: "klatschen", seconds: 2, fps: 40,
    pose(p, t) {
      const up = keyed(t, [[0, 0], [0.34, 1], [1.6, 1], [1.96, 0], [2, 0]]), first = 0.6, beat = 0.22, clapping = keyed(t, [[0, 0], [0.32, 0], [0.45, 1], [1.5, 1], [1.7, 0], [2, 0]]);
      // Schlag bei 0,60 / 0,82 / 1,04 / 1,26 / 1,48 s: schnell zu, langsamer auf
      const apart = Math.abs(Math.sin(((t - first) / beat) * Math.PI)) ** 0.8, gap = 0.014 + (0.075 * clapping + 0.05 * (1 - clapping)) * (clapping > 0 ? Math.max(apart, 1 - clapping) : 1), hit = clapping * (1 - apart) ** 2;
      stand(p, { y: -0.004 * up - hit * 0.004, loose: 1 - up * 0.5 });
      p.turn("spine", -1 * up, 0, 0); p.turn("chest", hit * 1.5, 0, 0); p.turn("head", -3 * up + hit * 4, 0, 4 * up); p.turn("jaw", 5 * up, 0, 0);
      for (const [side, s] of SIDES) {
        p.turn(`shoulder_${side}`, -6 * up, 0, s * 3 * up);
        p.turn(`upperarm_${side}`, -30 * up, 0, s * 6 * up); p.turn(`forearm_${side}`, -70 * up, 0, 0);
        p.hand(side, { at: [s * gap, 1.17 + (side === "l" ? 0.012 : -0.004) - hit * 0.004, 0.262], turn: [-128, s * (14 - apart * 10), 0], roll: s * HAND_ROLL, elbow: [s * 0.75, -0.8, -0.1], weight: up });
      }
    },
  });

  // Greifen mit der rechten Hand nach vorn. Den genauen Ort setzt zur Laufzeit der Griff (`reach` im characterRig).
  const reach = kit.clip(rig, {
    name: "reach", seconds: 0.7, fps: 40, extras: { hold: [0.28, 0.42] },
    pose(p, t) {
      const go = keyed(t, [[0, 0], [0.06, -0.06], [0.3, 1], [0.42, 1], [0.7, 0]]), body = keyed(t, [[0, 0], [0.24, 1], [0.44, 1], [0.7, 0]]);
      stand(p, { z: 0.02 * body, y: -0.012 * body, loose: 1 - 0.3 * body });
      p.turn("hips", 3 * body, 5 * body, 0); p.turn("spine", 5 * body, 7 * body, 0); p.turn("chest", 4 * body, 9 * body, 0); p.turn("neck", -3 * body, -8 * body, 0); p.turn("head", -2 * body, -11 * body, -3 * body);
      p.turn("shoulder_r", -10 * go, 8 * go, 4 * go); p.turn("upperarm_r", -66 * go, 0, 3 * go); p.turn("forearm_r", 8 * go - 26 * Math.sin(Math.PI * Math.max(0, Math.min(1, go))), 0, 0); p.turn("hand_r", -14 * go, 30 * go, 0);
      p.turn("upperarm_l", 10 * body, 0, -3 * body); p.turn("forearm_l", -8 * body, 0, 0);
    },
  });

  // Umwenden auf der Stelle: zwei kurze Schritte, die Drehung selbst macht die Laufzeit
  const turn = kit.clip(rig, {
    name: "turn", seconds: 0.4, fps: 40, extras: { steps: [{ t: 0.2, foot: "l" }, { t: 0.38, foot: "r" }] },
    pose(p, t) {
      const l = Math.sin(Math.PI * Math.min(1, t / 0.2)) ** 2 * (t < 0.2 ? 1 : 0), r = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.18) / 0.2))) ** 2, mid = Math.sin((Math.PI * t) / 0.4) ** 2;
      stand(p, { y: -0.012 * mid, x: 0.006 * (l - r), loose: 1 - mid });
      p.foot("l", { at: [-0.066, ankle + l * 0.042, 0.024 - l * 0.02], yaw: 16 - 8 * l, pitch: l * 9 });
      p.foot("r", { at: [0.058, ankle + r * 0.042, -0.012 + r * 0.012], yaw: 7, pitch: r * 9 });
      p.turn("spine", 2 * mid, 0, 0); p.turn("head", 2 * mid, 0, 0);
      for (const [side, s] of SIDES) { p.turn(`upperarm_${side}`, 0, 0, s * 6 * mid); p.turn(`forearm_${side}`, -12 * mid, 0, 0); }
    },
  });
  return [idle, walk, talk, jubeln, klatschen, reach, turn];
}
