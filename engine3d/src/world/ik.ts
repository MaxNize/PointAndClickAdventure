// Zwei Glieder zum Ziel (Bein, Arm) und die Aufteilung eines Blicks auf mehrere Gelenke. Reine Rechnung ohne Browser.
// Die Clips im Figuren-Baukasten (assets-src/kit/clip.ts) benutzen dieselbe Rechnung wie die Laufzeit.
import { Matrix4, Quaternion, Vector3, type Object3D } from "three";

const UP = new Vector3(0, 1, 0), x = new Vector3(), y = new Vector3(), z = new Vector3(), m = new Matrix4();

/** Drehung, die eine Richtung und eine Nebenrichtung (Pol) auf eine andere abbildet. */
const frame = (direction: Vector3, pole: Vector3, out: Quaternion): Quaternion => {
  y.copy(direction).normalize();
  x.copy(y).cross(pole);
  if (x.lengthSq() < 1e-10) x.copy(y).cross(Math.abs(y.x) < 0.9 ? z.set(1, 0, 0) : UP);
  x.normalize();
  z.copy(x).cross(y);
  return out.setFromRotationMatrix(m.makeBasis(x, y, z));
};
const qa = new Quaternion(), qb = new Quaternion(), qp = new Quaternion();
export const swing = (fromDirection: Vector3, fromPole: Vector3, toDirection: Vector3, toPole: Vector3, out = new Quaternion()): Quaternion => out.copy(frame(toDirection, toPole, qa)).multiply(frame(fromDirection, fromPole, qb).invert());

/** Setzt die Drehung eines Knotens in Weltmaßen. Die Weltlage des Elternknotens muss aktuell sein. */
export function setWorldQuaternion(o: Object3D, q: Quaternion): void {
  o.quaternion.copy(o.parent!.getWorldQuaternion(qp).invert()).multiply(q);
  o.updateWorldMatrix(false, true);
}

export type TwoBone = { /** Oberes, unteres und Endglied. */ upper: Object3D; lower: Object3D; end: Object3D; /** Richtung des Knies oder Ellbogens in Ruhe, in Weltmaßen. */ restPole: Vector3 };

const from = new Vector3(), to = new Vector3(), axis = new Vector3(), bend = new Vector3(), joint = new Vector3(), restA = new Vector3(), restB = new Vector3(), q = new Quaternion(), old = new Quaternion();
/**
 * Beugt zwei Glieder so, dass das Endgelenk auf `target` liegt und das Mittelgelenk zu `pole` zeigt. Ruhelage aller Gelenke
 * ist ungedreht (so baut es der Baukasten). `weight` unter 1 mischt mit der vorhandenen Haltung. Gibt zurück, wie weit das
 * Ziel verfehlt wird, wenn es außer Reichweite liegt.
 */
export function solveTwoBone({ upper, lower, end, restPole }: TwoBone, target: Vector3, pole: Vector3, weight = 1): number {
  const scale = upper.getWorldScale(new Vector3()).x, a = lower.position.length() * scale, b = end.position.length() * scale;
  upper.getWorldPosition(from);
  axis.copy(target).sub(from);
  const wanted = axis.length(), reach = (a + b) * 0.9995, d = Math.min(reach, Math.max(Math.abs(a - b) + 1e-4, wanted));
  axis.normalize();
  to.copy(from).addScaledVector(axis, d);
  bend.copy(pole).addScaledVector(axis, -pole.dot(axis));
  if (bend.lengthSq() < 1e-8) bend.copy(restPole).addScaledVector(axis, -restPole.dot(axis));
  bend.normalize();
  const along = (a * a - b * b + d * d) / (2 * d), side = Math.sqrt(Math.max(0, a * a - along * along));
  joint.copy(from).addScaledVector(axis, along).addScaledVector(bend, side);
  restA.copy(lower.position); restB.copy(end.position);
  for (const [bone, rest, start, stop] of [[upper, restA, from, joint], [lower, restB, joint, to]] as const) {
    old.copy(bone.quaternion);
    // Der Pol steht quer zum Glied: im Kreis um die Beugeachse mitgedreht
    const direction = stop.clone().sub(start), normal = axis.clone().cross(bend), poleNow = normal.clone().cross(direction), restNormal = new Vector3(0, -1, 0).cross(restPole), poleRest = restNormal.cross(rest);
    setWorldQuaternion(bone, swing(rest, poleRest, direction, poleNow, q));
    if (weight < 1) { bone.quaternion.slerpQuaternions(old, bone.quaternion.clone(), weight); bone.updateWorldMatrix(false, true); }
  }
  return Math.max(0, wanted - reach);
}

/** Wendet `limit` weich an: kleine Winkel bleiben, große nähern sich der Grenze. */
export const softLimit = (angle: number, limit: number): number => limit * Math.tanh(angle / limit);

/** Blickwinkel von einem Ort zu einem Ziel im Bezug einer Drehung: um Y (links positiv) und nach unten positiv, Bogenmaß. */
export function lookAngles(eye: Vector3, target: Vector3, base: Quaternion): { yaw: number; pitch: number } {
  const v = target.clone().sub(eye).applyQuaternion(base.clone().invert());
  return { yaw: Math.atan2(v.x, v.z), pitch: -Math.atan2(v.y, Math.hypot(v.x, v.z)) };
}
