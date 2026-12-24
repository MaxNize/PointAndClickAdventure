// Ruhe- und Bühnenclips der fünf Räume (plan/erweiterung/raeume.md): auf Zehenspitzen wippen, Ohren zuhalten, Theater
// spielen, Notizen machen. Das Spiel wählt sie je Raum statt `idle` oder `talk`.
import { Vector3, type AnimationClip } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig } from "../kit/rig.ts";
import type { V3 } from "../kit/solid.ts";
import { HAND_ROLL } from "./body.ts";
import { holdBoard, onBoard, palm, READ, readBoard, type BoardPose } from "./grips.ts";
import { PENCIL } from "./measures.ts";
import { addPencil, TIP, WRITE } from "./pencilTrack.ts";
import { foot, stand, vowels } from "./stand.ts";

export function extraClips(kit: Kit, rig: Rig): AnimationClip[] {
  const { keyed, wave } = kit;

  // Bühne: Sie hält das Brett mit beiden Händen vor den Rock und wippt zweimal auf die Zehenspitzen
  const wippen = kit.clip(rig, {
    name: "wippen", seconds: 2, fps: 40,
    pose(p, t) {
      const rise = keyed(t, [[0, 0], [0.1, -0.05], [0.42, 1], [0.6, 0.94], [0.88, 0], [0.98, -0.05], [1.3, 0.8], [1.44, 0.76], [1.7, 0], [2, 0]]), up = Math.max(0, rise), pitch = 31 * up;
      stand(p, { y: 0.026 * up + 0.05 * Math.min(0, rise), z: 0.03 * up, loose: 0.35, feet: false });
      foot(p, "l", pitch, { knee: 2 }); foot(p, "r", pitch, { knee: 2 });
      p.turn("spine", 1.5 * up, 0, 0); p.turn("chest", -3 * up, 0, 0); p.turn("neck", -2 * up, 0, 0); p.turn("head", -4 * up + 2, 3 * wave(t / 2), 5 * wave(t / 2, 0.1));
      for (const [side, s] of [["l", -1], ["r", 1]] as const) p.turn(`shoulder_${side}`, 0, 0, s * 5 * up);
      const lift = 0.024 * up, z = 0.158 + 0.03 * up, board: BoardPose = { face: [0, 0.14, 1], up: [0, 1, -0.14], shift: [0.045, -0.088, -0.0165] };
      const hand = palm(p, "l", { at: [-0.05, 0.716 + lift, z], turn: [-14, 26, 22], roll: -HAND_ROLL.l + 58, elbow: [-0.9, -0.25, -0.5], weight: 1 });
      holdBoard(p, hand, board, 1);
      palm(p, "r", { at: [0.04, 0.72 + lift, z + 0.002], turn: [-14, -26, -22], roll: HAND_ROLL.r - 56, elbow: [0.9, -0.25, -0.5], weight: 1 });
    },
  });

  // Maschinenraum: rechte Hand auf dem Ohr, links hält das Klemmbrett dicht. Sie wiegt sich im Takt und lauscht einmal kurz,
  // ob es noch lärmt. Die Hände bleiben oben, solange der Clip läuft, das Auf und Ab macht die Überblendung
  const ohrenZu = kit.clip(rig, {
    name: "ohren-zu", seconds: 3, fps: 30,
    pose(p, t, phase) {
      const peek = keyed(t, [[0, 0], [1.75, 0], [1.98, 1], [2.2, 1], [2.38, -0.15], [2.6, 0], [3, 0]]), sway = wave(phase * 2), squeeze = Math.max(0, -peek);
      stand(p, { breath: 0.6 * wave(phase * 2, 0.2), x: 0.005 * sway, y: -0.003, loose: 0.6 });
      p.turn("spine", 2, 2 * sway, 1.4 * sway); p.turn("chest", 2, 0, 1.2 * sway); p.turn("neck", 1, 0, 0); p.turn("head", 3 - 3 * peek, 5 * peek, 0);
      p.turn("jaw", 3, 0, 0);
      for (const [side, s] of [["l", -1], ["r", 1]] as const) p.turn(`shoulder_${side}`, 0, 0, s * (13 + 4 * squeeze - 3 * peek));
      const x = 0.006 * sway - 0.004, off = 0.036 * Math.max(0, peek);
      palm(p, "r", { at: [0.119 + x + off, 1.327, 0.016], turn: [-196, 0, 4], roll: HAND_ROLL.r, elbow: [1, -0.3, 0.3], weight: 1 });
      const hand = palm(p, "l", { at: [-0.13 + x - off * 0.5, 1.33, 0.02], turn: [-200, 0, -4], roll: -HAND_ROLL.l, elbow: [-1, -0.3, 0.3], weight: 1 });
      holdBoard(p, hand, { face: [-1, 0.06, 0.12], up: [0.06, 1, -0.12], shift: [0.0125, 0.008, -0.004] }, 1);
    },
  });

  // Bühne, statt `talk`: jede Silbe eine Geste. Arm hoch, Hand aufs Herz, beide Arme zum Publikum
  const spielen = kit.clip(rig, {
    name: "spielen", seconds: 2.4, fps: 36,
    pose(p, t) {
      const sky = keyed(t, [[0, 0], [0.12, -0.015], [0.46, 1], [0.84, 0.94], [1.12, 0], [2.4, 0]]), heart = keyed(t, [[0, 0], [0.82, 0], [1.14, 1], [1.46, 1], [1.72, 0], [2.4, 0]]), wide = keyed(t, [[0, 0], [1.42, 0], [1.8, 1], [2.04, 0.95], [2.36, 0], [2.4, 0]]), tremble = sky * wave(t / 0.13) * 0.8;
      stand(p, { x: 0.012 * sky - 0.012 * heart, y: 0.004 * sky - 0.02 * heart - 0.006 * wide, z: 0.012 * wide, loose: 1 - 0.5 * (sky + heart + wide), feet: false });
      foot(p, "l", 20 * sky, { knee: 3 * heart }); foot(p, "r", -10 * keyed(t, [[0, 0], [1.4, 0], [1.6, 1], [1.8, 0], [2.4, 0]]), { knee: 4 * heart });
      p.turn("spine", -5 * sky + 6 * heart - 1 * wide, 7 * sky - 6 * heart, 0); p.turn("chest", -7 * sky + 5 * heart - 6 * wide, 9 * sky - 8 * heart, -3 * sky); p.turn("neck", -4 * sky + 3 * heart - 3 * wide, 3 * sky, 0); p.turn("head", -9 * sky + 8 * heart - 6 * wide, 7 * sky - 4 * heart, 6 * sky - 9 * heart);
      p.turn("shoulder_r", 0, 0, 22 * sky + 6 * wide); p.turn("upperarm_r", -30 * sky - 14 * wide, 0, 108 * sky + 58 * wide + tremble); p.turn("forearm_r", -14 * sky - 6 * wide, -46 * sky - 70 * wide, 0); p.turn("hand_r", -8 * sky, -20 * sky - 30 * wide, 10 * sky + tremble);
      palm(p, "r", { at: [-0.012, 1.075, 0.118], turn: [-78, -78, 0], roll: HAND_ROLL.r - 6, elbow: [0.9, -0.35, 0.1], weight: heart });
      p.turn("shoulder_l", 0, 0, -6 * sky - 8 * wide); p.turn("upperarm_l", 10 * sky + 18 * heart - 12 * wide, 0, -38 * sky - 16 * heart - 62 * wide); p.turn("forearm_l", 6 * sky - 4 * wide, 0, 0); p.turn("hand_l", 0, 0, 14 * wide + 8 * sky);
      p.turn("jaw", vowels(t, [[0.18, 9], [0.4, 14], [0.62, 13], [0.86, 8], [1.08, 10], [1.3, 13], [1.52, 8], [1.76, 14], [1.96, 12], [2.16, 7]]), 0, 0);
    },
  });

  return [wippen, ohrenZu, spielen, notes(kit, rig)];
}

/** Rotunde und Galerie: Stift aus dem Dutt, drei Zeilen, Stift zurück, dann eine gute Sekunde Pause. */
function notes(kit: Kit, rig: Rig): AnimationClip {
  const { keyed, wave } = kit, along = new Vector3(...PENCIL.tip).sub(new Vector3(...PENCIL.end)).normalize(), grip = new Vector3(...PENCIL.tip).addScaledVector(along, -WRITE.lead);
  const hold: V3 = [-0.072, 0.93, 0.185], center = hold.map((v, i) => v + READ.shift[i]) as unknown as V3;
  const clip = kit.clip(rig, {
    name: "notieren", seconds: 4, fps: 40,
    pose(p, t, phase) {
      const raise = keyed(t, [[0, 0], [0.12, 0], [0.7, 1], [2.5, 1], [3, 0], [4, 0]]), hair = keyed(t, [[0, 0], [0.06, 0], [0.5, 1], [2.66, 1], [3.08, 0], [4, 0]]), write = keyed(t, [[0, 0], [0.66, 0], [1.04, 1], [2.08, 1], [2.46, 0], [4, 0]]), look = keyed(t, [[0, 0], [0.5, 0.15], [0.95, 1], [2, 1], [2.3, 0.1], [2.9, 0], [4, 0]]), away = keyed(t, [[0, 0], [2.95, 0], [3.25, 1], [3.65, 0.9], [3.95, 0], [4, 0]]);
      stand(p, { breath: wave(phase * 2) * 0.8, y: -0.002 * look, loose: 1 - 0.3 * raise });
      p.turn("chest", 3 * look, 2 * look - 3 * away, 0); p.turn("neck", 8 * look - 2 * away, -7 * away, 0); p.turn("head", 15 * look - 3 * away, -3 * look - 12 * away, 2 * look - 3 * away);
      p.turn("shoulder_r", 0, 0, 12 * hair * (1 - write));
      readBoard(p, hold, raise);
      // Kopf und Dutt stehen in der Grundhaltung etwas anders als in Ruhe, deshalb der kleine Versatz
      palm(p, "r", { at: [grip.x - 0.004, grip.y - 0.004, grip.z + 0.002], turn: [-186, -8, 14], roll: HAND_ROLL.r + 10, elbow: [1, -0.1, 0.45], weight: hair }, new Vector3(...WRITE.grip));
      // Drei Zeilen: schnell hinüber mit kleinen Schlaufen, abheben, zurück an den Anfang der nächsten
      const s = Math.min(2.999, Math.max(0, (t - 1.06) / 0.325)), line = Math.floor(s), f = s - line, go = Math.min(1, f / 0.74), backward = Math.max(0, (f - 0.74) / 0.26), x = -0.03 + (line === 2 ? 0.036 : 0.056) * go * (1 - (line < 2 ? backward : 0)), y = 0.036 - 0.022 * (line + (line < 2 ? backward : 0)) + 0.0028 * wave(go * 5) * (1 - backward), air = 0.012 * Math.sin(Math.PI * backward) + 0.03 * (1 - write);
      palm(p, "r", { at: onBoard(center, READ, x, y, air), turn: [-58, -44, 0], roll: HAND_ROLL.r - 34, elbow: [0.85, -0.6, -0.1], weight: write }, TIP);
    },
  });
  return addPencil(clip, rig, { grab: 0.52, swap: 0.74, ready: 1.04, leave: 2.08, swapBack: 2.36, put: 2.6 }, 60);
}
