// Beine und Stiefel: Wade, Fessel, Knie, Gewölbe und Absatz statt gleich dicker Röhren, dazu Falten im Schaft. Verformt wird der Raum
// um die Beine, deshalb rücken Riemen, Schnallen, Sohle und Strumpf mit und nichts sticht durch.
// Für die nächste Figur: Höhen in `legShape` sind Anteile der Kniehöhe und passen auf jedes Bein, die Fußmaße und `CREASES` sind in Metern.
import { Matrix3, Matrix4, Vector3 } from "three";
import type { Source, SourceName, SourcePart } from "./source.ts";
import { ridge, smooth, type Relief } from "../kit/figur/shape.ts";

const bump = (at: number, width: number, t: number) => Math.exp(-(((t - at) / width) ** 2));
type Move = (p: Vector3) => Vector3;

/** Verschiebt jeden Punkt und dreht seine Normale mit der Verformung */
export function reshape(part: SourcePart, move: Move): SourcePart {
  const position = part.position.slice(), normal = part.normal.slice(), p = new Vector3(), q = new Vector3(), n = new Vector3(), step = 0.0008, axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)] as const;
  for (let i = 0; i < position.length; i += 3) {
    p.fromArray(part.position, i); const to = move(p); if (to.distanceToSquared(p) < 1e-14) continue;
    const [x, y, z] = axes.map((a) => move(q.copy(p).addScaledVector(a, step)).sub(move(q.copy(p).addScaledVector(a, -step))).divideScalar(2 * step)) as [Vector3, Vector3, Vector3];
    n.fromArray(part.normal, i).applyMatrix3(new Matrix3().setFromMatrix4(new Matrix4().makeBasis(x, y, z)).invert().transpose()).normalize().toArray(normal, i);
    to.toArray(position, i);
  }
  return { ...part, position, normal };
}

/** Beinachse und Form je Höhe. `back`: Zuschlag auf der Rückseite (Wade), `all`: ringsum */
export function legShape(source: Source): Move {
  const at = (name: string) => source.bones.find((b) => b.name === name)!.getWorldPosition(new Vector3());
  const legs = (["l", "r"] as const).map((s) => ({ hip: at(`thigh_${s}`), knee: at(`shin_${s}`), foot: at(`foot_${s}`) }));
  return (p) => {
    if (p.y > 0.86 || Math.hypot(p.x, p.z) > 0.2) return p.clone();
    const { hip, knee, foot } = legs[p.x < 0 ? 0 : 1]!, upper = p.y > knee.y, [a, b] = upper ? [knee, hip] : [foot, knee], t = Math.max(0, (p.y - a.y) / (b.y - a.y)), cx = a.x + (b.x - a.x) * t, cz = a.z + (b.z - a.z) * t, x = p.x - cx, z = p.z - cz, out = p.clone();
    const down = p.y / knee.y, r = Math.hypot(x, z) || 1, behind = smooth(0.2, -0.9, z / r), front = smooth(0.2, 0.9, z / r);
    if (p.y > 0.085) {
      const all = 1 - 0.13 * bump(0.27, 0.1, down) - 0.05 * bump(0.93, 0.07, down) + 0.04 * bump(1.5, 0.3, down), calf = 0.2 * bump(0.66, 0.17, down) * behind - 0.05 * bump(0.6, 0.25, down) * front + 0.07 * bump(1.02, 0.05, down) * front - 0.07 * bump(1.0, 0.07, down) * behind;
      const blend = smooth(0.085, 0.12, p.y) * smooth(0.86, 0.78, p.y), scale = 1 + (all + calf - 1) * blend;
      out.x = cx + x * scale; out.z = cz + z * scale;
      return out;
    }
    // Fuß: Spitze schmaler, Spann höher, Gewölbe vor dem Absatz
    const tip = smooth(0.035, 0.1, p.z), low = smooth(0.085, 0.05, p.y);
    out.x = cx + x * (1 - 0.16 * tip * low); out.y += (0.0095 * bump(0.008, 0.017, p.z) * smooth(0.05, 0.004, p.y) - 0.004 * tip * smooth(0.015, 0.05, p.y)) * low;
    return out;
  };
}

/** Falten im Schaft: quer über der Fessel und unter jedem Riemen, vorn und hinten verschieden */
const CREASES = [[0.118, 0.0026, 0.4], [0.137, 0.0022, 2.6], [0.158, 0.0028, 0.9], [0.182, 0.0019, 3.4], [0.226, 0.0016, 2.9], [0.262, 0.0015, 0.2], [0.3, 0.0013, 3.6], [0.352, 0.0016, 2.7], [0.386, 0.0014, 0.6]] as const;
export const shaft: Relief = (p) => {
  if (p.y < 0.09 || p.y > 0.41) return 0;
  const turn = Math.atan2(p.x - Math.sign(p.x) * 0.052, p.z + 0.004);
  return smooth(0.09, 0.11, p.y) * smooth(0.41, 0.39, p.y) * CREASES.reduce((sum, [y, high, side]) => sum + high * ridge(p.y - y - 0.011 * Math.cos(turn - side + 0.9), 0.0048) * smooth(-0.45, 0.6, Math.cos(turn - side)), 0);
};
export const LEGS: readonly SourceName[] = ["stiefel", "leder-dunkel", "leder", "messing", "strumpf", "schnur", "bluse"];
