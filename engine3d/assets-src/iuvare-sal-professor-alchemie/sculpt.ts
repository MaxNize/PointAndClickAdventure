// Teile der Lieferung, die bleiben und nur feiner geformt werden: Gesicht mit ruhigen Normalen, Hände in der Form der neuen Figuren, dazu die
// Unterarme, die der hochgekrempelte Ärmel freigibt.
import { Matrix4 } from "three";
import { shapeHands } from "../kit/figur/hand.ts";
import { Net } from "../kit/figur/mesh.ts";
import { keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import { borrow } from "../kit/figur/weights.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { eased, joined, knots, only, TAU } from "./cloth.ts";
import { armsOf, boneAt, round } from "./sleeves.ts";

/** Seine Hände sind größer als Vitas */
const HAND = 1.22;
export function wholeHands(source: Source): SourcePart {
  const own = new Matrix4().makeScale(1 / HAND, 1 / HAND, 1 / HAND), inverses = source.inverses.map((m, i) => (/^hand_[lr]$/.test(source.bones[i]!.name) ? own.clone().multiply(m) : m));
  return shapeHands({ ...source, inverses }, source.parts.get("haut")!);
}
/** Von der Hand in der Tasche bleibt nur, was man sieht: Unter dem Rand endet sie, die Finger stecken im Tuch */
export function hands(source: Source): SourcePart {
  const both = tucked(source, wholeHands(source)), wrist = source.bones.find((b) => b.name === "hand_l")!.getWorldPosition(v3(0, 0, 0)).y;
  return only(both, (x, y) => x > 0 || y > wrist - SEEN);
}
/** So viel der Taschenhand bleibt unter dem Handgelenk */
export const SEEN = 0.045;
/** Querschnitt der Hand am Gelenk, gemessen alle 45° ab vorn, für die Seite auf +x, in Millimetern. Hier trifft der Unterarm auf sie */
const WRIST = [16.8, 16.5, 14.6, 16.4, 17, 15.8, 13.2, 15.6] as const, JOIN = 1.965;
function wristAt(turn: number, s: number): number { const a = ((((s * turn) / TAU) % 1) + 1) * 8, i = Math.floor(a), k = a - i; return mix(WRIST[i % 8]!, WRIST[(i + 1) % 8]!, k * k * (3 - 2 * k)) / 1000; }
/** Oberhalb des Gelenks taucht der Rand der Hand in den Unterarm ein, statt als Stulpe darüberzustehen */
function tucked(source: Source, part: SourcePart): SourcePart {
  const position = part.position.slice(), arms = armsOf(source).map((arm) => ({ arm, along: arm.wrist.clone().sub(arm.elbow) }));
  for (let i = 0; i < position.length; i += 3) {
    const p = v3(position[i]!, position[i + 1]!, position[i + 2]!), { arm, along } = arms.find((a) => a.arm.s * p.x > 0)!, t = 1 + p.clone().sub(arm.elbow).dot(along) / along.lengthSq();
    if (t < JOIN) boneAt(arm, t)[0].lerp(p, mix(1, 0.72, smooth(JOIN, 1.92, t))).toArray(position, i);
  }
  return { ...part, position };
}
/** Unterarm vom Umschlag bis ins Handgelenk: außen ein Hauch Muskel, zum Gelenk schmal. Am Ende hat er genau den Querschnitt der Hand und ihre Gewichte */
export function buildForearms(source: Source, paint: RGB): FreshPart {
  const r = keyed([[1.2, 0.0285], [1.4, 0.0278], [1.6, 0.0243], [1.8, 0.0194], [1.92, 0.0168], [1.99, 0.0162]]), hand = wholeHands(source), ROWS = 24, AROUND = 32, at = (v: number) => mix(1.2, JOIN + 0.012, v ** 0.85);
  return joined("unterarm", armsOf(source).map((arm) => {
    const net = new Net("unterarm", paint), fore = source.bones.findIndex((b) => b.name === `forearm_${arm.k}`);
    net.grid(AROUND, ROWS, (u, v) => { const turn = u * TAU + Math.PI, t = at(v), out = Math.max(0, Math.sin(turn) * arm.s), end = smooth(1.78, 1.94, t); return round(arm, turn, t, mix(r(t) + 0.0014 * out * Math.exp(-(((t - 1.45) / 0.14) ** 2)), wristAt(turn, arm.s) + mix(0.0003, -0.0005, smooth(JOIN - 0.02, JOIN + 0.012, t)), end)); }, { closed: true });
    const near = borrow([hand], Float32Array.from(net.position));
    return net.part([], (_, i) => { const own = smooth(1.84, 1.93, at(Math.floor(i / (AROUND + 1)) / ROWS)); return [[fore, 1 - own], ...[0, 1, 2, 3].map((k) => [near.joint[i * 4 + k]!, near.weight[i * 4 + k]! * own] as const)]; });
  }));
}

/** Kiefer und Kinn weich: In der Lieferung besteht die Linie vom Ohr zum Kinn aus geraden Stücken mit Ecken. Punkte rücken zur Mitte ihrer Nachbarn und fast ebenso weit zurück, so schrumpft nichts. Mund, Nase und Augen bleiben */
export function softJaw(part: SourcePart): SourcePart {
  const { seat, near, at } = knots(part), IN = 0.5, OUT = -0.5075, ROUNDS = 900;
  const share = Float64Array.from(near, (_, i) => { const [x, y, z] = at.subarray(i * 3, i * 3 + 3) as unknown as [number, number, number]; return smooth(1.57, 1.52, y) * smooth(1.4, 1.412, y) * smooth(-0.075, -0.03, z) * Math.max(smooth(0.024, 0.044, Math.abs(x)), smooth(1.455, 1.445, y)); });
  let now = at;
  for (let round = 0; round < ROUNDS; round++) now = eased(now, near, (i) => share[i]! * (round % 2 ? OUT : IN));
  // Das Kinn ist im Profil eine Ecke: Hier darf die Rundung ein wenig nehmen
  const chin = share.map((_, i) => 0.5 * smooth(1.462, 1.442, at[i * 3 + 1]!) * smooth(0.02, 0.065, at[i * 3 + 2]!) * smooth(1.402, 1.415, at[i * 3 + 1]!));
  for (let round = 0; round < 70; round++) now = eased(now, near, (i) => chin[i]!);
  return { ...part, position: Float32Array.from({ length: part.position.length }, (_, i) => now[seat[Math.floor(i / 3)]! * 3 + (i % 3)]!) };
}
/** Gesicht: Die Normalen folgen überwiegend einer glatten Kugel. Dunkel zeichnen Nase und Mund so keine Züge, das Profil bleibt. */
export function calmFace(part: SourcePart): SourcePart {
  const normal = part.normal.slice(), n = v3(0, 0, 0), ball = v3(0, 0, 0);
  for (let i = 0; i < normal.length; i += 3) {
    const [x, y, z] = [part.position[i]!, part.position[i + 1]!, part.position[i + 2]!], share = 0.95 * smooth(0.03, 0.065, z) * smooth(1.39, 1.415, y) * smooth(1.66, 1.61, y);
    ball.set(x / 0.0125, (y - 1.52) / 0.0168, (z + 0.005) / 0.012).normalize();
    n.fromArray(normal, i).lerp(ball, share).normalize().toArray(normal, i);
  }
  return { ...part, normal };
}
