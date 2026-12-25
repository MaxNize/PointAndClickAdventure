// Schlaufe an Vitas Gürtel: Braucht sie beide Hände, hängt der Kolben mit dem Hals darin, der Bauch liegt auf dem Rock. Die Schlaufe ist
// immer da, der Anker `anchor:guertel` an der Hüfte sagt dem Spiel, wo der Kolben dann hängt (features/director/scenes/gives/hold.ts).
import { Quaternion, Vector3, type Bone } from "three";
import type { Kit } from "../kit/index.ts";
import { Net } from "../kit/figur/mesh.ts";
import { v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";

const DEG = Math.PI / 180;
/** Winkel von vorn zu ihrer rechten Seite, Mitte der Schlaufe (Abstand von der Körpermitte, Höhe) und Neigung des Kolbens gegen das Lot, der Schräge des Rocks nach */
const TURN = 68 * DEG, OUT = 0.105, HIGH = 1.045, TILT = 30 * DEG;
/** So weit über der Mitte des Bauchs umschließt sie den Hals, knapp unter seinem Rand (`PROFILE` in flask.ts) */
export const HELD = 0.0858;
/** Riemen: Abstand seiner Mitte vom Hals, halbe Breite und Dicke, Länge bis in den Gürtel */
const AROUND = 0.0119, WIDE = 0.0046, THICK = 0.00125, BACK = 0.034;

const outward = v3(Math.sin(TURN), 0, Math.cos(TURN)), ring = outward.clone().multiplyScalar(OUT).setY(HIGH);
/** Achse des hängenden Kolbens, zum Kork hin */
const axis = outward.clone().multiplyScalar(-Math.sin(TILT)).setY(Math.cos(TILT)).normalize();
/** Mitte des Kolbenbauchs, wenn er hängt, in der Bindehaltung */
export const HANGS = { at: ring.clone().addScaledVector(axis, -HELD), axis } as const;

export function buildLoop(paint: RGB, hips: number): FreshPart {
  const net = new Net("schlaufe", paint), side = axis.clone().cross(outward).normalize(), back = side.clone().cross(axis).normalize();
  if (back.dot(outward) > 0) back.negate();
  const arc = Math.PI * AROUND, long = 2 * BACK + arc;
  /** Vom Gürtel um den Hals und zurück */
  const path = (t: number): Vector3 => {
    const s = t * long, turn = Math.min(Math.PI, Math.max(0, (s - BACK) / AROUND)), away = Math.max(0, BACK - s, s - BACK - arc);
    return ring.clone().addScaledVector(side, Math.cos(turn) * AROUND).addScaledVector(back, away - Math.sin(turn) * AROUND);
  };
  net.tube(34, 10, path, (_, a) => ((Math.abs(Math.cos(a)) / THICK) ** 4 + (Math.abs(Math.sin(a)) / WIDE) ** 4) ** -0.25, { up: axis, length: long });
  return net.part([], () => [[hips, 1]]);
}

/** Wo der Kolben am Gürtel hängt, als Anker an der Hüfte */
export function addBelt(kit: Kit, bones: readonly Bone[]): void {
  const hips = bones.find((b) => b.name === "hips")!, anchor = kit.marker("anchor", "guertel", hips.worldToLocal(HANGS.at.clone()).toArray() as [number, number, number]);
  anchor.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), HANGS.axis)).premultiply(hips.getWorldQuaternion(new Quaternion()).invert());
  hips.add(anchor);
}
