// Kolbens Bewegungen aus dem Original: Längen stehen in animations.json. Immer in Eile, dabei sehr aufrecht.
// Die vier Ruhe- und Bühnenclips der Erweiterung stehen in clipsExtra.ts.
import { QuaternionKeyframeTrack, VectorKeyframeTrack, type AnimationClip } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig } from "../kit/rig.ts";
import { extraClips } from "./clipsExtra.ts";
import { READ, readBoard } from "./grips.ts";
import { MEASURES } from "./measures.ts";
import { BALL, HEEL } from "./shoes.ts";
import { foot, stand, vowels } from "./stand.ts";

const TAU = Math.PI * 2, STRIDE = 0.9;

export function clips(kit: Kit, rig: Rig): AnimationClip[] {
  const { keyed, wave } = kit;

  const idle = kit.clip(rig, {
    name: "idle", seconds: 4, fps: 24,
    pose(p, t, phase) {
      const breath = wave(phase * 2, 0.02);
      // Blick aufs Brett bei 1,0 bis 2,4 s, danach tippt der rechte Fuß zweimal: Wo bleiben denn alle?
      const check = keyed(t, [[0, 0], [0.95, 0], [1.35, 1], [2.2, 1], [2.6, 0], [4, 0]]), tap = keyed(t, [[0, 0], [2.74, 0], [2.86, 1], [2.98, 0], [3.1, 1], [3.22, 0], [4, 0]]), away = keyed(t, [[0, 0], [2.5, 0], [2.85, 1], [3.35, 0.9], [3.85, 0], [4, 0]]);
      stand(p, { breath, y: 0.0015 * breath, x: -0.003 * away, feet: false });
      foot(p, "l"); foot(p, "r", -15 * tap);
      readBoard(p, [-0.09, 0.885, 0.17], check * 0.92, { ...READ, face: [0.14, 0.76, -0.64] });
      p.turn("chest", 2 * check, -4 * check + 3 * away, 0); p.turn("neck", 5 * check - 2 * away, -5 * check + 8 * away, 0); p.turn("head", 12 * check - 3 * away, -10 * check + 14 * away, -3 * check + 4 * away);
      p.turn("forearm_r", -7 * away, 0, 0); p.turn("hand_r", -6 * tap, 0, 0);
    },
  });

  const walk = kit.clip(rig, {
    name: "walk", seconds: 0.5, fps: 60, extras: { stride: STRIDE, steps: [{ t: 0, foot: "l" }, { t: 0.25, foot: "r" }] },
    pose(p, _, phase) {
      kit.walk(p, phase, { seconds: 0.5, stride: STRIDE, duty: 0.5, heel: HEEL, ball: BALL, ballHeight: MEASURES.toeHeight, drop: 0.035, bob: 0.009, sway: 0.008, yaw: 12, roll: 4.5, twist: 12, lean: 6, arms: 25, elbow: 22, spread: 5, strike: 10, push: 50, lift: 0.034, shift: -0.018, toes: 5, width: -0.014 });
      // Der Arm mit dem Brett schwingt nur halb so weit, das Brett bleibt neben dem Rock
      const arm = Math.cos((phase - 0.03) * TAU);
      p.turn("upperarm_l", -16 * arm + 4, 0, -3); p.turn("forearm_l", 6 + 6 * arm, 6, 0); p.turn("hand_l", 4, 0, 0); p.turn("prop_l", 20 - 9 * Math.cos((phase - 0.16) * TAU), 0, 3);
      p.turn("forearm_r", 0, -12, 0); p.turn("neck", 2, 0, 0);
    },
  });

  const talk = kit.clip(rig, {
    name: "talk", seconds: 2.4,
    pose(p, t, phase) {
      stand(p, { breath: wave(phase * 2) * 0.5, x: 0.004 * wave(phase, 0.1) });
      // Der Zeigefinger doziert: hoch, drei Schläge im Takt der Wörter, kurz zum Brett, zurück
      const up = keyed(t, [[0, 0], [0.08, -0.06], [0.36, 1], [1.62, 0.94], [2.05, 0], [2.4, 0]]), beat = keyed(t, [[0, 0], [0.38, 0], [0.5, 1], [0.64, 0], [0.8, 0], [0.92, 1], [1.06, 0], [1.24, 0], [1.38, 1.3], [1.6, 0], [2.4, 0]]), open = keyed(t, [[0, 0], [0.7, 0], [1, 1], [1.5, 0.6], [1.9, 0], [2.4, 0]]);
      p.turn("shoulder_r", -4 * up, 0, 3 * up); p.turn("upperarm_r", -34 * up + beat * 5, 4 * up, 15 * up + open * 6); p.turn("forearm_r", -98 * up + beat * 17, 6 * up, 0); p.turn("hand_r", 10 * up + beat * 14, -30 * up, 0);
      const board = keyed(t, [[0, 0], [1.05, 0], [1.4, 1], [1.8, 0.9], [2.25, 0], [2.4, 0]]);
      readBoard(p, [-0.1, 0.875, 0.165], board * 0.8, { ...READ, face: [0.14, 0.76, -0.64] });
      const nod = keyed(t, [[0, 0], [0.3, -3], [0.52, 2], [0.78, -2.5], [0.95, 2], [1.4, 4], [1.8, -1], [2.4, 0]]);
      p.turn("chest", nod * 0.3 - 1.5 * up, 5 * up - 6 * board, 0); p.turn("neck", nod * 0.4, -2 * up - 3 * board, 0); p.turn("head", nod + 3 * board, -3 * up - 4 * board, 4 * open - 2 * board);
      p.turn("jaw", vowels(t, [[0.22, 8], [0.4, 10], [0.55, 6], [0.76, 9], [0.93, 7], [1.12, 10], [1.4, 9], [1.56, 6], [1.8, 8], [1.98, 10], [2.14, 5]]), 0, 0);
    },
  });

  const verbeugen = kit.clip(rig, {
    name: "verbeugen", seconds: 2.2, fps: 40,
    pose(p, t) {
      // Ausholen bis 0,35 s, hinab bis 0,95 s, halten, ab 1,45 s wieder auf. Die Hüfte bleibt stehen und mit ihr der Rock
      const wind = keyed(t, [[0, 0], [0.33, 1], [0.6, 0], [1.75, 0], [1.98, 0.3], [2.2, 0]]), bow = keyed(t, [[0, 0], [0.38, 0], [0.95, 1], [1.45, 1.03], [1.9, 0], [2.2, 0]]);
      const step = keyed(t, [[0, 0], [0.42, 0], [0.78, 1], [1.5, 1], [1.84, 0], [2.2, 0]]), air = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.42) / 0.36))) + Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 1.5) / 0.34)));
      stand(p, { y: 0.004 * wind - 0.05 * bow, z: 0.014 * bow, x: -0.01 * step, loose: 1 - 0.6 * bow, feet: false });
      foot(p, "l", 0, { knee: 5 * bow }); foot(p, "r", 30 * step, { x: -0.012 * step, z: -0.095 * step, lift: 0.022 * Math.max(0, air), knee: 10 * step });
      p.turn("hips", 6 * bow - 1 * wind, 0, 0); p.turn("spine", 21 * bow - 2.5 * wind, 0, 0); p.turn("chest", 14 * bow - 3 * wind, 3 * bow, 0); p.turn("neck", 7 * bow - 3 * wind, 0, 0); p.turn("head", 12 * bow - 5 * wind, -4 * bow + 4 * wind, -3 * bow);
      // Rechts: großer Bogen über oben nach außen. Links: das Brett schwingt nach hinten außen
      const high = keyed(t, [[0, 0], [0.33, 1], [0.95, 0.52], [1.45, 0.49], [1.95, 0], [2.2, 0]]), back = keyed(t, [[0, 0], [0.33, -0.12], [0.95, 1], [1.45, 1], [1.95, 0], [2.2, 0]]);
      p.turn("shoulder_r", 0, 0, 20 * high); p.turn("upperarm_r", -16 * high * (1 - bow) - 22 * bow, 0, 124 * high); p.turn("forearm_r", -4 * high + 6 * bow, -30 * high, 0); p.turn("hand_r", 6 * wave(high * 0.5), -20 * high, 8 * bow);
      p.turn("upperarm_l", 26 * back, 0, -44 * back); p.turn("forearm_l", 9 * back, 0, 0); p.turn("hand_l", 8 * back, 0, 6 * back);
    },
  });

  const zeigen = kit.clip(rig, {
    name: "zeigen", seconds: 1.8, fps: 40,
    pose(p, t) {
      // Kurz ausholen, der Finger schnellt vor, federt nach und bleibt bis 1,4 s stehen
      const go = keyed(t, [[0, 0], [0.1, -0.07], [0.4, 1.06], [0.52, 0.97], [0.66, 1], [1.38, 0.97], [1.74, 0], [1.8, 0]]), body = keyed(t, [[0, 0], [0.12, -0.15], [0.45, 1], [1.35, 1], [1.72, 0], [1.8, 0]]), poke = keyed(t, [[0, 0], [0.78, 0], [0.9, 1], [1.04, 0], [1.8, 0]]);
      stand(p, { z: 0.016 * body, x: 0.008 * body, y: -0.002 * body });
      p.turn("hips", 1.5 * body, 3 * body, 0); p.turn("spine", 2.5 * body, 5 * body, 0); p.turn("chest", 1 * body, 8 * body, 1 * body); p.turn("neck", 0, 4 * body, 0); p.turn("head", -2 * body + 3 * poke, 6 * body, 3 * body);
      p.turn("shoulder_r", -9 * go, 9 * go, 5 * go); p.turn("upperarm_r", -80 * go - 4 * poke, 14 * go, 0); p.turn("forearm_r", 19 * go - 34 * Math.sin(Math.PI * Math.min(1, Math.max(0, go))) - 5 * poke, -34 * go, 0); p.turn("hand_r", 2 * go + 4 * poke, -28 * go, 0);
      p.turn("upperarm_l", 9 * body, 0, -5 * body); p.turn("forearm_l", -16 * body, 0, 0);
      p.turn("jaw", 6 * keyed(t, [[0, 0], [0.4, 0], [0.55, 1], [0.85, 0.3], [0.95, 1], [1.2, 0], [1.8, 0]]), 0, 0);
    },
  });
  return complete([idle, walk, talk, verbeugen, zeigen, ...extraClips(kit, rig)], rig);
}

/**
 * Jeder Clip schreibt jedes Gelenk, das irgendein Clip bewegt, notfalls in Ruhe. Sonst bliebe beim Wechsel ohne Überblendung
 * der Bleistift aus `notieren` in der Luft stehen: Was ein Clip nicht nennt, behält zur Laufzeit seinen letzten Wert.
 */
function complete(clips: AnimationClip[], rig: Rig): AnimationClip[] {
  const names = new Set(clips.flatMap((c) => c.tracks.map((t) => t.name))), rest = rig.skeleton();
  for (const clip of clips) for (const name of names) {
    if (clip.tracks.some((t) => t.name === name)) continue;
    const [bone, property] = name.split("."), times = [0, clip.duration];
    clip.tracks.push(property === "position" ? new VectorKeyframeTrack(name, times, [0, 1].flatMap(() => rest.get(bone)!.position.toArray())) : new QuaternionKeyframeTrack(name, times, [0, 0, 0, 1, 0, 0, 0, 1]));
  }
  return clips;
}
