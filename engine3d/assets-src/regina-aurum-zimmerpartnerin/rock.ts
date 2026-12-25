// Reginas Rock fällt, wenn sie sich beugt: Hinten hängt er gerade herunter, vorn liegt er auf den Schenkeln. Acht Gelenke am Becken
// geben ihm die Form, den Schwung gibt die Laufzeit. Sonst kippte er steif mit dem Becken, und die Schenkel träten durch den Stoff.
import { Quaternion, type Vector3 } from "three";
import { setWorldQuaternion } from "../../src/world/ik.ts";
import { v3, type Stage } from "../kit/import/poseStage.ts";

const PANELS = 8, DOWN = v3(0, -1, 0);
/** Halbmesser des Schenkels mit Luft für den Stoff, in Metern. Größter Winkel, um den sich eine Bahn hebt, in Bogenmaß */
const THIGH = 0.088, MOST = 1.6;

type Leg = { hip: Vector3; axis: Vector3 };
type Panel = { name: string; world: Quaternion; /** So fällt die Bahn im Stehen */ down: Vector3; length: number; /** Abstand vom Schenkel im Stehen, höchstens 0. Enger wird es auch gebeugt nicht. */ near: number };

/** Kleinster Abstand der Bahn von beiden Schenkeln. Ein Schenkel zählt über das Knie hinaus, sonst knickte der Saum davor ein. */
function gap(from: Vector3, way: Vector3, length: number, legs: readonly Leg[]): number {
  let least = 1;
  for (let k = 2; k <= 6; k++) for (const { hip, axis } of legs) {
    const p = from.clone().addScaledVector(way, (length * k) / 6).sub(hip), along = Math.max(0, p.dot(axis));
    least = Math.min(least, p.addScaledVector(axis, -along).length() - THIGH);
  }
  return least;
}

/** Hebt die Bahn nach außen, gerade so weit, dass sie auf dem Schenkel liegt */
function lifted({ down, length, near }: Panel, from: Vector3, legs: readonly Leg[]): Quaternion {
  const out = down.clone().setY(0).normalize(), axis = DOWN.clone().cross(out), turn = new Quaternion(), clear = (angle: number) => gap(from, down.clone().applyQuaternion(turn.setFromAxisAngle(axis, angle)), length, legs) >= near;
  if (clear(0)) return turn;
  let low = 0, high = MOST;
  for (let i = 0; i < 14; i++) { const mid = (low + high) / 2; if (clear(mid)) high = mid; else low = mid; }
  return turn.setFromAxisAngle(axis, high);
}

/** Aufrufen, solange `stage` aufrecht steht. Das Ergebnis danach in jeder Haltung, nach Hüfte und Beinen. */
export function createSkirt(stage: Stage): () => void {
  const legs = () => (["l", "r"] as const).map((s): Leg => { const hip = stage.at(`thigh_${s}`); return { hip, axis: stage.at(`shin_${s}`).sub(hip).normalize() }; }), standing = legs();
  const panels = Array.from({ length: PANELS }, (_, k): Panel => {
    const name = `rock_${k}`, from = stage.at(name), way = stage.at(`${name}_1`).sub(from), length = way.length() * 2, down = way.normalize();
    return { name, world: stage.world(name), down, length, near: Math.min(0, gap(from, down, length, standing)) };
  });
  return () => {
    const now = legs();
    for (const p of panels) setWorldQuaternion(stage.bone(p.name), lifted(p, stage.at(p.name), now).multiply(p.world));
  };
}
