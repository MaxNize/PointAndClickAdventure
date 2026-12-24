// Das Bild schwankt: Die Kamera rollt, driftet und atmet ein wenig. Weil sie sich wirklich bewegt, stimmen Bewegungsvektoren,
// Klicks und Beschriftungen, und nichts zieht nach. Wie stark, sagt die Bildstimmung (`sway`). Bei „Bewegung verringern“ aus.
import { MathUtils, type PerspectiveCamera } from "three";
import type { SwayValues } from "../render/grade.ts";

/** Drehungen in Grad, `fov` als Faktor auf den Bildwinkel */
export type SwayPose = { roll: number; yaw: number; pitch: number; fov: number };

/** `phase`: Umläufe seit Beginn. Nur ganze Vielfache davon, der Umlauf schließt sich also ohne Sprung. */
export function swayAt({ roll, drift, zoom }: SwayValues, phase: number): SwayPose {
  const a = phase * 2 * Math.PI;
  return { roll: roll * Math.sin(a), yaw: drift * Math.sin(2 * a + 0.8), pitch: 0.7 * drift * Math.sin(a + 2.1), fov: 1 + zoom * Math.sin(a + 4) };
}

export function applySway(camera: PerspectiveCamera, { roll, yaw, pitch, fov }: SwayPose): void {
  camera.rotateY(yaw * MathUtils.DEG2RAD);
  camera.rotateX(pitch * MathUtils.DEG2RAD);
  camera.rotateZ(roll * MathUtils.DEG2RAD);
  if (fov !== 1) { camera.fov *= fov; camera.updateProjectionMatrix(); }
}

/** So lange klingt es aus und kommt es zurück (s) */
export const EASE_SEC = 0.8;

/**
 * Läuft jedes Bild, nachdem die Kamera steht. `frei`: schwankt. `still`: klingt aus, weil das Bild auf etwas passen muss.
 * `fahrt`: klingt in die Türfahrt hinein aus. Deren Fahrt beginnt schon am gedrehten Blick, nur Rollen und Bildwinkel kennt
 * sie nicht. Drift käme sonst doppelt.
 */
export function createSway(calm: () => boolean) {
  let phase = 0, level = 1;
  return {
    update(dt: number, values: SwayValues, mode: "frei" | "still" | "fahrt"): SwayPose | undefined {
      // Der Umlauf (`sec`) ändert sich, wenn Stimmungen sich mischen. Aus der Gesamtzeit gerechnet spränge das Bild dann.
      phase = (phase + dt / values.sec) % 1;
      level = MathUtils.clamp(level + (mode === "frei" ? dt : -dt) / EASE_SEC, 0, 1);
      if (level === 0 || calm() || (values.roll === 0 && values.drift === 0 && values.zoom === 0)) return undefined;
      const k = level * level * (3 - 2 * level), pose = swayAt({ ...values, roll: values.roll * k, drift: values.drift * k, zoom: values.zoom * k }, phase);
      return mode === "fahrt" ? { ...pose, yaw: 0, pitch: 0 } : pose;
    },
  };
}
