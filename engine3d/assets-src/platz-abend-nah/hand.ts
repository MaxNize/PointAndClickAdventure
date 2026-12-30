// Eine Hand in beliebiger Haltung für die Nahaufnahme: Gelenke und Dicken aus `kit/figur/hand.ts`, damit sie zu den Figuren passt.
// Raum der Hand wie dort: Finger nach −y, Handfläche nach −x, Daumen nach +z. Das ist eine linke Hand, die rechte ist ihr Spiegelbild.
import { Matrix4, Quaternion, Vector3 } from "three";
import { JOINTS, THICK, type Finger } from "../kit/figur/hand.ts";
import { limbDistance, type Limb } from "../kit/figur/field.ts";

export const NAMES: readonly Finger[] = ["thumb", "index", "middle", "ring", "pinky"];
/** Beugung der drei Gelenke in Grad, `spread` dreht den Finger am Grundgelenk zum Daumen hin */
export type Curl = { bend: [number, number, number]; spread?: number };
export type Build = {
  /** Größe gegenüber `JOINTS` */ size: number; /** Dicke der Finger und der Handfläche dazu */ stout: number; /** 1: linke Hand, −1: rechte */ side: 1 | -1;
  /** Handgelenk */ at: Vector3; /** Richtung der Finger und des Handrückens */ along: Vector3; back: Vector3;
};
export type Group = { name: Finger | "palm"; limbs: Limb[]; /** Nagel: Mitte, Richtung zur Kuppe, nach außen */ nail?: { at: Vector3; dir: Vector3; up: Vector3; wide: number; long: number } };

const mm = (x: number, y: number, z: number) => new Vector3(x, y, z).multiplyScalar(0.001), RAD = Math.PI / 180;
const BACK = new Vector3(1, 0, 0), THUMB_BACK = new Vector3(-0.62, 0.24, 0.75).normalize();
const backOf = (f: Finger) => (f === "thumb" ? THUMB_BACK : BACK);

/** Handfläche, Ballen, Knöchel und Sehnen. Die Kehlen zu den Fingern sind weich, zwischen den Fingern bleiben sie scharf. */
function palmLimbs(): Limb[] {
  const out: Limb[] = [{ a: mm(0, 34, 0), b: mm(0, 2, 0), ra: 0.0112, rb: 0.0104, k: 0.004 }];
  for (const [f, z, r] of [["index", 6, 6.8], ["middle", 2, 7.1], ["ring", -2.2, 6.8], ["pinky", -5.8, 6]] as const) {
    const knuckle = JOINTS[f][0], high = THICK[f][0] / 1000;
    out.push({ a: mm(0.4, 0, z), b: knuckle.clone().add(mm(-0.6, 3, 0)), ra: 0.0084, rb: r / 1000, k: 0.008, flat: 1.1 });
    out.push({ a: knuckle.clone().add(mm(3, 2, 0)), b: knuckle.clone().add(mm(2.6, -2, 0)), ra: high * 0.74, rb: high * 0.7, k: 0.0026 });
    out.push({ a: knuckle.clone().add(mm(4.7, 6, 0)), b: mm(6.4, -12, knuckle.z * 550), ra: 0.0017, rb: 0.0011, k: 0.0045 });
  }
  out.push({ a: mm(-4, -10, -9), b: mm(-3.6, -34, -13), ra: 0.0078, rb: 0.0064, k: 0.006 }, { a: mm(-5, -8, 7), b: mm(-9.5, -22, 16), ra: 0.009, rb: 0.0078, k: 0.008 }, { a: mm(-4, -20, 13), b: mm(-2.4, -36, 14), ra: 0.005, rb: 0.0046, k: 0.009 });
  return out;
}

type Joint = { at: Vector3; turn: Quaternion };
/** Gelenke eines Fingers in seiner Haltung: Drehung um die Querachse, am Grundgelenk dazu die Spreizung */
function chain(f: Finger, { bend, spread = 0 }: Curl): Joint[] {
  const j = JOINTS[f], back = backOf(f), out: Joint[] = [], turn = new Quaternion(), at = j[0].clone();
  for (let i = 0; i < 3; i++) {
    const dir = j[i + 1]!.clone().sub(j[i]!).normalize(), across = new Vector3().crossVectors(back, dir).normalize();
    if (i === 0) turn.multiply(new Quaternion().setFromAxisAngle(f === "thumb" ? new Vector3(0, -1, 0) : BACK, spread * RAD));
    turn.multiply(new Quaternion().setFromAxisAngle(across, bend[i]! * RAD));
    out.push({ at: at.clone(), turn: turn.clone() });
    at.add(j[i + 1]!.clone().sub(j[i]!).applyQuaternion(turn));
  }
  return [...out, { at, turn: turn.clone() }];
}
function finger(f: Finger, curl: Curl): Group {
  const j = JOINTS[f], r = THICK[f].map((v) => v / 1000), back = backOf(f), joints = chain(f, curl), limbs: Limb[] = [];
  const put = (i: number, p: Vector3) => p.clone().sub(j[i]!).applyQuaternion(joints[i]!.turn).add(joints[i]!.at);
  for (let i = 0; i < 3; i++) {
    const a = j[i]!, b = j[i + 1]!, half = a.clone().lerp(b, 0.5), slim = (r[i]! + r[i + 1]!) * 0.5 * 0.975;
    limbs.push({ a: put(i, a), b: put(i, half), ra: r[i]!, rb: slim, k: i ? 0.003 : 0.006 }, { a: put(i, half), b: put(i, b), ra: slim, rb: r[i + 1]!, k: 0.003 });
    // Fleisch auf der Innenseite, auch wenn sich der Finger beugt
    const soft = a.clone().lerp(b, i === 2 ? 0.55 : 0.5).addScaledVector(back, -0.001);
    limbs.push({ a: put(i, soft), b: put(i, soft.clone().addScaledVector(b.clone().sub(a), 0.16)), ra: r[i + 1]! * 1.02, rb: r[i + 1]! * 0.99, k: 0.004 });
  }
  const dir = j[3].clone().sub(j[2]).normalize(), up = back.clone().addScaledVector(dir, -back.dot(dir)).normalize(), root = j[2].clone().lerp(j[3], 0.8).addScaledVector(up, r[3]! * 1.02), q = joints[2]!.turn;
  return { name: f, limbs, nail: { at: put(2, root), dir: dir.applyQuaternion(q), up: up.applyQuaternion(q), wide: r[3]! * 0.86, long: r[3]! * 1.5 } };
}

/** Raum der Hand → Raum des Assets. Für die rechte Hand wird vorher an x = 0 gespiegelt. */
export function frameOf({ size, side, at, along, back }: Build): Matrix4 {
  const y = along.clone().normalize().negate(), x = back.clone().addScaledVector(y, -back.dot(y)).normalize(), z = new Vector3().crossVectors(x, y).multiplyScalar(side);
  return new Matrix4().makeBasis(x.multiplyScalar(size), y.multiplyScalar(size), z.multiplyScalar(size)).setPosition(at);
}

/** Alle Formen einer Hand am Ort. Die Dicke wächst mit `size` und `stout`. */
export function handAt(build: Build, curls: Record<Finger, Curl>): Group[] {
  const m = frameOf(build), thick = build.size * build.stout, move = (l: Limb): Limb => ({ ...l, a: l.a.clone().applyMatrix4(m), b: l.b.clone().applyMatrix4(m), ra: l.ra * thick, rb: l.rb * thick, k: l.k * build.size, flat: undefined });
  return [{ name: "palm" as const, limbs: palmLimbs() }, ...NAMES.map((f) => finger(f, curls[f]))].map((g: Group) => ({
    ...g, limbs: g.limbs.map(move),
    ...(g.nail && { nail: { at: g.nail.at.clone().applyMatrix4(m), dir: g.nail.dir.clone().transformDirection(m), up: g.nail.up.clone().transformDirection(m), wide: g.nail.wide * thick, long: g.nail.long * thick } }),
  }));
}

/** Kleinster Abstand der Kapseln zu einer fremden Form, an fünf Stellen je Kapsel gemessen */
export const clearance = (limbs: readonly Limb[], other: (p: Vector3) => number): number => {
  let least = Infinity; const p = new Vector3();
  for (const { a, b, ra, rb } of limbs) for (let i = 0; i <= 4; i++) least = Math.min(least, other(p.copy(a).lerp(b, i / 4)) - (ra + ((rb - ra) * i) / 4));
  return least;
};
/** Abstand zu einer Menge Kapseln, ohne Kehlen: für die Suche der Haltung */
export const solid = (groups: readonly Group[]) => { const limbs = groups.flatMap((g) => g.limbs); return (p: Vector3) => { let d = Infinity; for (const l of limbs) d = Math.min(d, limbDistance(l, p)); return d; }; };
