// Straßenbesen und wie Hubert ihn hält. Der Besen hat ein eigenes Bezugssystem: Ursprung ist die Mitte der Borsten am
// Boden, +Y läuft den Stiel hinauf, X liegt quer. `hold` rechnet daraus Fäuste und Gelenk `prop_l`.
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import type { Poser } from "../kit/clip.ts";
import type { Kit } from "../kit/index.ts";
import type { Rig, SkinnedPart, Weights } from "../kit/rig.ts";
import type { V3 } from "../kit/solid.ts";
import { GRIP_TILT, PALM } from "./limbs.ts";
import { u } from "./measures.ts";

const RAD = Math.PI / 180;
/** Bei dieser Neigung des Stiels steht der Kopf flach auf dem Boden. */
const HEAD_TILT = 15;
export const STICK = { length: 1.4, radius: 0.0155, /** Ort von `prop_l` auf dem Stiel. */ joint: 1.12 };
const HEAD = { width: 0.25, depth: 0.082, bristles: 0.088, block: 0.044 };
/** Vier Ketten zu zwei Gliedern quer über den Kopf: Die Borsten biegen sich am Boden und im Schwung. */
const CHAINS = [-0.094, -0.031, 0.031, 0.094];

export type BroomPose = {
  /** Mitte der Borsten am Boden, Meter. */ x: number; z: number; /** Höhe über dem Boden, negativ = aufgedrückt. */ y?: number;
  /** Neigung des Stiels in Grad und Richtung, in die das obere Ende kippt: 0 = zu Hubert (−Z), 90 = +X. */ lean: number; toward?: number;
  /** Drehung um den Stiel in Grad. */ spin?: number;
};
const turnOf = ({ lean, toward = 0, spin = 0 }: BroomPose) => new Quaternion().setFromEuler(new Euler(-lean * RAD, -toward * RAD, 0, "YXZ")).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), spin * RAD));
/** Punkt auf dem Stiel, `s` Meter über den Borsten. */
export const onStick = (b: BroomPose, s: number): Vector3 => new Vector3(0, s, 0).applyQuaternion(turnOf(b)).add(new Vector3(b.x, b.y ?? 0, b.z));

/** Ruhe wie im SVG: Borstenmitte bei (285, 797) von der Seite und (89, 797) von vorn, Stiel durch die hängende Faust. Die
 *  Borsten enden 8 mm über dem Boden, sonst hielte die Prüfung sie für Sohlen. */
export const REST: BroomPose = { x: u(-111), y: 0.008, z: u(85), lean: 12.5, toward: -2 };

export function broomJoint(): V3 { return onStick(REST, STICK.joint).toArray(); }
const toRest = () => new Matrix4().compose(new Vector3(REST.x, REST.y, REST.z), turnOf(REST), new Vector3(1, 1, 1));
/** Punkt am Kopf: quer, hoch, tief, wenn der Kopf flach steht. */
const atHead = (x: number, y: number, z: number): V3 => new Vector3(x, y, z).applyAxisAngle(new Vector3(1, 0, 0), HEAD_TILT * RAD).applyMatrix4(toRest()).toArray();

export function addBristleChains(rig: Rig): void {
  CHAINS.forEach((x, n) => rig.chain(`bristle_${n}`, "prop_l", [atHead(x, HEAD.bristles, 0), atHead(x * 1.05, HEAD.bristles * 0.52, 0), atHead(x * 1.12, 0.012, 0)]));
}

export function broom(kit: Kit, rig: Rig): SkinnedPart[] {
  const parts: SkinnedPart[] = [], random = kit.rng("borsten"), matrix = toRest(), prop = (g: Parameters<Rig["attach"]>[0]) => { const q = g.clone(); q.applyMatrix4(matrix); return rig.attach(q, "prop_l"); }, tilt: V3 = [HEAD_TILT, 0, 0];
  const socket = HEAD.bristles + HEAD.block, foot: V3 = [0, socket - 0.012, 0];
  // Stiel: unten etwas dicker, oben rund abgegriffen
  parts.push([prop(kit.tube([foot, [0, 0.5, 0], [0, 0.95, 0], [0, STICK.length - 0.02, 0], [0, STICK.length, 0]], STICK.radius, { radial: 10, taper: (t) => (t > 0.99 ? 0.72 : 1.08 - 0.12 * Math.min(1, t * 3)) })), "figur-hell"]);
  // Bindung: vier Lagen Draht, das Einzige am Besen, das leuchtet
  for (let i = 0; i < 4; i++) parts.push([prop(kit.place(kit.tube(kit.ring(0.0298 - i * 0.0019, 14, { axis: "y" }), 0.0068, { closed: true, radial: 5 }), { at: [0, socket + 0.017 + i * 0.0118, 0], rotate: [3, 0, i % 2 ? 4 : -4] })), "leuchten-hubert"]);
  // Tülle und Kopf aus Holz, oben gerundet
  parts.push([prop(kit.lathe([[0, socket - 0.014], [0.034, socket - 0.014], [0.03, socket + 0.012], [0.021, socket + 0.068], [0, socket + 0.068]], { segments: 14, bevel: 0.003, bevelSegments: 1 })), "figur-hell"]);
  const block = kit.place(kit.extrude(kit.rect(HEAD.width, HEAD.depth), { depth: HEAD.block, bevel: 0.009, segments: 2, round: 0.02, rim: 0 }), { rotate: [-90, 0, 0], at: [0, HEAD.bristles - 0.002, 0] });
  parts.push([prop(kit.place(block, { rotate: tilt })), "figur-hell"]);

  // Borsten: fünf Reihen Bündel, außen gespreizt. Quer mischen sich zwei Ketten, längs die beiden Glieder.
  const skin = (x: number, y: number): Weights => {
    const f = Math.min(2.999, Math.max(0, ((x - CHAINS[0]) / (CHAINS[3] - CHAINS[0])) * 3)), n = Math.floor(f), s = f - n, d = (HEAD.bristles - y) / HEAD.bristles, a = Math.min(1, Math.max(0, d / 0.3)), b = Math.min(1, Math.max(0, (d - 0.3) / 0.4)), out: Weights = { prop_l: 1 - a };
    for (const [c, w] of [[n, 1 - s], [n + 1, s]] as const) { out[`bristle_${c}_0`] = w * (a - b); out[`bristle_${c}_1`] = w * b; }
    return out;
  };
  const inverse = matrix.clone().invert(), local = new Vector3();
  const byPoint = (p: Vector3): Weights => { local.copy(p).applyMatrix4(inverse).applyAxisAngle(new Vector3(1, 0, 0), -HEAD_TILT * RAD); return skin(local.x, local.y); };
  for (let r = 0; r < 5; r++) for (let i = 0; i < 13; i++) {
    const w = ((i + (r % 2 ? 0.75 : 0.25)) / 13 - 0.5) * 2, d = (r / 4 - 0.5) * 2, x = w * (HEAD.width / 2 - 0.012), z = d * (HEAD.depth / 2 - 0.012), jx = (random() - 0.5) * 0.01, jz = (random() - 0.5) * 0.01, end = (random() - 0.5) * 0.005;
    const points = [[x, HEAD.bristles + 0.004, z], [x * 1.05 + jx * 0.3, HEAD.bristles * 0.55, z * 1.18 + jz * 0.3], [x * 1.13 + jx, Math.max(0, end), z * 1.5 + jz]].map(([a, b, c]): V3 => atHead(a, b, c));
    const g = kit.strand(points, { width: 0.0165, thick: 0.013, belly: 0.75, blunt: 0.6, segments: 4, sides: 4 });
    kit.paint(g, { tone: (random() - 0.5) * 0.9 });
    parts.push([rig.attach(g, byPoint), "figur-hell"]);
  }
  return parts;
}

const asTurn = (q: Quaternion): V3 => { const e = new Euler().setFromQuaternion(q, "YXZ"); return [e.x / RAD, e.y / RAD, e.z / RAD]; };
export type Hold = { /** Ort der linken Faust auf dem Stiel in Metern. */ left: number; /** Rechte Faust, falls sie mithält. */ right?: number; /** Wie fest die rechte hält, 0 bis 1. */ grab?: number; /** Schultern gegen die Ruhe verschoben, damit die Fäuste gerade sitzen. */ shoulders?: V3; /** Wohin die Ellbogen zeigen. */ elbows?: { l?: V3; r?: V3 } };

/** Lage einer Faust um den Stiel: Kanal auf dem Stiel, Daumen oben, Handrücken in Verlängerung des Unterarms. */
function fist(b: BroomPose, s: number, side: -1 | 1, shoulders: V3): { at: Vector3; turn: Quaternion } {
  const place = onStick(b, s), axis = new Vector3(0, 1, 0).applyQuaternion(turnOf(b)), elbow = new Vector3(side * 0.36 + shoulders[0], 1.19 + shoulders[1], -0.06 + shoulders[2]);
  const back = elbow.sub(place), y = back.addScaledVector(axis, -back.dot(axis)).normalize(), x = y.clone().cross(axis), world = new Matrix4().makeBasis(x, y, axis);
  // Im Bezug der Hand läuft der Kanal um GRIP_TILT gekippt entlang +Z
  const own = new Matrix4().makeRotationX(GRIP_TILT * RAD);
  return { at: place, turn: new Quaternion().setFromRotationMatrix(world.multiply(own.invert())) };
}

/** Stellt den Besen in die Welt und legt die Fäuste an. Gilt genau, solange die Arme hinreichen (Test in hubert.test.ts). */
export function hold(p: Poser, b: BroomPose, { left, right, grab = 1, shoulders = [0, 0, 0], elbows = {} }: Hold): void {
  const l = fist(b, left, -1, shoulders), q = turnOf(b), rest = turnOf(REST), wrist = l.at.clone().sub(new Vector3(...PALM).applyQuaternion(l.turn)), back = l.turn.clone().invert();
  p.hand("l", { at: l.at.toArray(), turn: asTurn(l.turn), elbow: elbows.l ?? [-0.75, -0.55, -0.6] });
  const place = onStick(b, STICK.joint).sub(wrist).applyQuaternion(back), before = new Vector3(...p.at("prop_l")).sub(new Vector3(...p.at("hand_l")));
  p.move("prop_l", place.x - before.x, place.y - before.y, place.z - before.z);
  p.turn("prop_l", ...asTurn(back.multiply(q).multiply(rest.invert())));
  if (right === undefined || grab <= 0) return;
  const r = fist(b, right, 1, shoulders);
  p.hand("r", { at: r.at.toArray(), turn: asTurn(r.turn), elbow: elbows.r ?? [0.8, -0.5, -0.45], weight: grab });
}
