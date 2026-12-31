// Iuvares Ärmel: weit, bis unter den Ellbogen hochgekrempelt. Das Leinen staucht sich in der Beuge, darunter liegen drei Umschläge übereinander,
// keiner gerade, und zeigen die Innenseite des Stoffs. Gewichte folgen aus der Stelle am Arm.
import { AnimationMixer, Matrix3, Matrix4, type Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, ridge, smooth, v3, wrap, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";
import { bell, joined, TAU, within } from "./cloth.ts";
import { armholeAt, coatAt, coatSkin } from "./coat.ts";
import { CAP, SLEEVE } from "./shoulder.ts";

export type Arm = { shoulder: Vector3; elbow: Vector3; wrist: Vector3; /** 1: Seite auf +x */ s: 1 | -1; k: "l" | "r" };
export function armsOf(source: Source): Arm[] {
  const at = (name: string) => source.bones.find((b) => b.name === name)!.getWorldPosition(v3(0, 0, 0));
  return ([["r", 1], ["l", -1]] as const).map(([k, s]) => ({ shoulder: at(`upperarm_${k}`), elbow: at(`forearm_${k}`), wrist: at(`hand_${k}`), s, k }));
}
/** Stelle am Arm: 0 Schulter, 1 Ellbogen, 2 Handgelenk. Bis `JOIN` spannt das Tuch vom Armloch zum Arm */
const END = 1.32, JOIN = 0.3;
const tube = keyed([[0, 0.0445], [0.15, 0.0444], [0.4, 0.0432], [0.7, 0.0408], [1, 0.0392], [1.2, 0.0372], [1.4, 0.0355]]);
/** Am Arm mit der Hand in der Tasche erreicht das Tuch ihn unter der Achsel und hinten später: Sonst liefe es erst hinauf, dann hinab und knickte ein */
const joinAt = (s: 1 | -1, up: number): number => (s < 0 ? mix(0.52, JOIN, smooth(-0.75, 0.6, up)) : mix(0.5, JOIN, smooth(-0.75, 0.3, up)));
/** Achse des Arms bei `t` und die beiden Richtungen quer dazu */
export function boneAt({ shoulder, elbow, wrist, s }: Arm, t: number): readonly [Vector3, Vector3, Vector3] {
  const spot = (k: number) => (k < 0 ? shoulder.clone().addScaledVector(v3(-s * 0.86, 0.2, 0), -k * 0.17) : k < 1 ? shoulder.clone().lerp(elbow, k) : elbow.clone().lerp(wrist, k - 1)), soft = (k: number) => spot(k - 0.09).add(spot(k)).add(spot(k + 0.09)).divideScalar(3);
  const down = soft(t + 0.05).sub(soft(t - 0.05)).normalize(), x = v3(0, 0, 1).cross(down).normalize();
  return [soft(t), x, down.clone().cross(x)];
}
/** Punkt am Arm im Abstand `r`. `turn`: 0 vorn, π/2 nach +x */
export function round(arm: Arm, turn: number, t: number, r: number): Vector3 { const [c, x, z] = boneAt(arm, t); return c.addScaledVector(x, Math.sin(turn) * r).addScaledVector(z, Math.cos(turn) * r * 1.03); }
/** Haltung eines Arms, in der sein Ärmel geformt ist: Lage von Ober- und Unterarm zum Rumpf und wie weit sich der Oberarm dabei um sich selbst dreht */
type Held = { upper: Matrix4; fore: Matrix4; twist: number };
const HANGING: Held = { upper: new Matrix4(), fore: new Matrix4(), twist: 0 };
/** Der Arm mit der Hand in der Tasche liegt in jeder Bewegung fast gleich: Sein Ärmel entsteht so, wie er im Stand liegt, und wird danach zurückgerechnet */
export function heldBy(source: Pick<Source, "root" | "bones" | "inverses" | "clips">, k: Arm["k"]): Held {
  const { root, bones, inverses } = source, mixer = new AnimationMixer(root), rest = bones.map((b) => ({ b, q: b.quaternion.clone(), p: b.position.clone() })), clip = source.clips.find((c) => c.name === "idle")!;
  mixer.clipAction(clip).play(); mixer.setTime(0); root.updateWorldMatrix(true, true);
  const moved = (name: string) => { const i = bones.findIndex((b) => b.name === name); return bones[i]!.matrixWorld.clone().multiply(inverses[i]!); }, chest = moved("chest").invert(), [upper, fore] = ["upperarm", "forearm"].map((name) => chest.clone().multiply(moved(`${name}_${k}`))) as [Matrix4, Matrix4], ahead = v3(0, 0, 1).transformDirection(upper);
  mixer.stopAllAction(); mixer.uncacheClip(clip);
  for (const { b, q, p } of rest) { b.quaternion.copy(q); b.position.copy(p); }
  root.updateWorldMatrix(true, true);
  return { upper, fore, twist: -Math.atan2(ahead.x, ahead.z) };
}
/** Was die Gewichte an einer Stelle aus der Haltung machen: `share` Anteil des Arms, `low` davon der Unterarm */
function blend({ upper, fore }: Held, share: number, low: number): Matrix4 { const still = new Matrix4().elements; return new Matrix4().fromArray(still.map((v, i) => v * (1 - share) + share * mix(upper.elements[i]!, fore.elements[i]!, low))); }
const lowAt = (t: number): number => smooth(0.84, 1.13, t);
/** Wie weit der Ärmel aus der Naht heraus schwingt, Anteil am Weg zum Arm: oben flach, unter der Achsel ohne Bausch. `up`: 1 oben auf der Schulter */
const swing = (s: 1 | -1, up: number): number => (s < 0 ? mix(0.35, 1, smooth(-0.7, 0.35, up)) : mix(0, 1.55, smooth(-0.85, 0.35, up)) * mix(1, 0.66, smooth(-0.1, 0.7, up)));
/** Eingesetzter Ärmel: Er beginnt an der Naht des Armlochs in der Richtung des Kittels und schwingt über die Schulter in den Arm hinein. So liegt zwischen beiden keine Stufe */
function capAt(arm: Arm, turn: number, t: number, held: Held): Vector3 {
  const { s } = arm, up = Math.sin(turn) * s, whole = joinAt(s, up), k = t / whole, front = Math.cos(turn), on = (part: number, lift = 0) => coatAt(...armholeAt(s, up * part, front * part), lift), /* knapp unter dem Kittel: So sieht man die Kante des Ärmels nicht */ seam = on(1, -0.0028), end = (at: number) => round(arm, turn + held.twist, at, tube(at)).applyMatrix4(held.upper), to = end(whole), long = seam.distanceTo(to);
  const start = on(0.94, 0.0012).sub(seam).normalize().add(v3(s * 0.3 * Math.max(0, up), 0.04 * Math.max(0, up), 0)).normalize().multiplyScalar(long * swing(s, up)), last = end(whole + 0.02).sub(to).normalize().multiplyScalar(long * 1.1), k2 = k * k, k3 = k2 * k;
  return seam.multiplyScalar(2 * k3 - 3 * k2 + 1).addScaledVector(start, k3 - 2 * k2 + k).addScaledVector(to, 3 * k2 - 2 * k3).addScaledVector(last, k3 - k2);
}
/** Zugfalten des Arms, dessen Hand in der Tasche steckt: Von der Brust zieht das Tuch schräg über den Oberarm nach hinten zum Ellbogen. Winkel von vorn nach außen am Anfang und am Ende, Stelle am Arm, Höhe */
const PULLS = [[0.45, 2.35, 0.08, 0.84, 0.0036], [1.35, 2.95, 0.2, 0.74, 0.0027]] as const;
const pulled = (side: number, t: number): number => PULLS.reduce((sum, [a, b, from, to, high]) => sum + high * within(from + 0.07, to - 0.09, 0.09, t) * ridge(wrap(side - mix(a, b, smooth(from - 0.1, to + 0.1, t))) * 0.042, 0.0105), 0);
/** Fläche des Ärmels in der Haltung `held`. `seam`: Winkel an der Naht, am Arm kommt die Drehung dazu */
export function sleeveAt(arm: Arm, seam: number, t: number, held = HANGING): Vector3 {
  const { s } = arm, turn = seam + held.twist, wild = noise3(Math.sin(turn) * 2 + s * 5, t * 5, Math.cos(turn) * 2), inner = 0.5 + 0.5 * Math.cos(turn), outer = 0.5 + 0.5 * Math.sin(turn) * s;
  // In der Beuge laufen drei Falten rund um den Arm zusammen, außen am Ellbogen beult das Tuch aus
  const bend = (0.0085 * ridge((t - 0.95) * 0.2 + 0.008 * Math.sin(turn * s + 0.4), 0.0085) + 0.0075 * ridge((t - 1.06) * 0.2 - 0.01 * Math.sin(turn * s), 0.008) + 0.0058 * ridge((t - 0.83) * 0.2 + 0.014 * Math.sin(turn * s + 1), 0.0085)) * (0.25 + 0.75 * inner ** 1.5), knob = 0.004 * bell(t, 0.99, 0.13) * (1 - inner) ** 2;
  // Vom Schultergelenk zieht es schräg um den Oberarm
  const twist = (s < 0 ? 0.002 : 0.0052) * smooth(0.12, 0.4, t) * smooth(0.95, 0.6, t) * fold(turn * 1.5 + t * 4.4 * s + wild * 1.3 + 0.6), cap = 0.003 * bell(t, 0.17, 0.1) * fold(turn * 3 + wild + 0.4) * outer + 0.0016 * bell(t, 0.02, 0.012);
  const pushed = 0.0062 * smooth(1.05, 1.13, t) * fold((END - t) * 19 + 0.8 * Math.sin(turn + s) + wild * 0.9), under = 0.004 * bell(t, 0.3, 0.12) * ridge(Math.abs(Math.sin((turn + s * 1.9) / 2)) * 0.08 - 0.012, 0.009), pull = s < 0 ? pulled(-seam, t) : 0;
  const relief = bend + knob + twist + cap + pushed + under + pull + 0.0018 * wild * smooth(0, 0.12, t);
  if (t >= joinAt(s, Math.sin(seam) * s)) return round(arm, turn, t, tube(t) + relief).applyMatrix4(blend(held, 1, lowAt(t)));
  const [, x, z] = boneAt(arm, t);
  return capAt(arm, seam, t, held).add(x.multiplyScalar(Math.sin(turn) * relief).addScaledVector(z, Math.cos(turn) * relief).transformDirection(held.upper).multiplyScalar(Math.abs(relief)));
}
/** Anteil des Arms an einem Punkt: Die Naht hängt am Kittel, von dort übernimmt nach und nach der Arm. Die Stauchung verteilt sich auf viel Tuch */
export function shareAt({ s }: Arm, turn: number, t: number): number {
  const up = Math.sin(turn) * s;
  if (s < 0) return smooth(0, 0.95, t / JOIN / 1.5);
  // Unter der Achsel des freien Arms löst sich das Tuch sofort von der Naht und spannt sich gerade zum Arm
  const k = t / JOIN / mix(2, 1.2, smooth(0, 0.85, up));
  return mix(Math.min(1, k / 0.95), smooth(0, 0.95, k), smooth(-0.8, -0.2, up));
}
/** Zwischen diesen Stellen am Oberarm verdreht sich das Tuch, wenn der Arm sich um sich selbst dreht */
const TWISTS = [0.4, 0.86] as const;
export const AROUND = 48;
const ALONG = 110;
/** Reihen: in der Beuge dichter */
const row = keyed([[0, 0], [0.06, 0.024], [0.24, 0.3], [0.44, 0.66], [0.6, 0.86], [0.86, 1.14], [1, END]]);
type Pairs = (readonly [number, number])[];
/** Unter der Achsel des freien Arms liegt das Tuch im Stand gestaucht und verdeckt. Zu sehen ist es nur am gehobenen Arm: Für ihn gelten dort die Normalen */
function lightRaised(net: Net, { s }: Arm, place: (i: number) => { turn: number; t: number; share: number }): void {
  for (let i = 0; i < net.count; i++) {
    const { turn, t, share } = place(i), part = smooth(-0.3, -0.75, Math.sin(turn) * s) * smooth(0.45, 0.22, t);
    if (part > 0) v3(s * 0.8, -0.6, 0.75 * Math.cos(turn)).normalize().applyAxisAngle(v3(0, 0, 1), -s * 1.4 * share).lerp(v3(net.normal[i * 3]!, net.normal[i * 3 + 1]!, net.normal[i * 3 + 2]!), 1 - part).normalize().toArray(net.normal, i * 3);
  }
}
export function armSkin(source: Source, { k }: Arm): (t: number) => Pairs {
  const bone = (name: string) => source.bones.findIndex((b) => b.name === name), upper = bone(`upperarm_${k}`), fore = bone(`forearm_${k}`);
  return (t) => { const low = lowAt(t); return [[upper, 1 - low], [fore, low]]; };
}
export function buildSleeves(source: Source, paint: RGB): FreshPart {
  return joined("aermel", armsOf(source).map((arm) => {
    const net = new Net("aermel", paint), at = (i: number) => row(Math.floor(i / (AROUND + 1)) / ALONG), own = armSkin(source, arm), held = arm.s < 0 ? heldBy(source, arm.k) : HANGING;
    net.grid(AROUND, ALONG, (u, v) => sleeveAt(arm, u * TAU + Math.PI, row(v), held), { closed: true });
    const coat = coatSkin(source, net), turn = (i: number) => ((i % (AROUND + 1)) / AROUND) * TAU + Math.PI;
    if (held !== HANGING) for (let i = 0; i < net.count; i++) {
      const back = blend(held, shareAt(arm, turn(i), at(i)), lowAt(at(i))).invert(), [p, n] = [net.position, net.normal].map((list) => v3(list[i * 3]!, list[i * 3 + 1]!, list[i * 3 + 2]!)) as [Vector3, Vector3];
      p.applyMatrix4(back).toArray(net.position, i * 3); n.applyMatrix3(new Matrix3().setFromMatrix4(back)).normalize().toArray(net.normal, i * 3);
    }
    if (held === HANGING) lightRaised(net, arm, (i) => ({ turn: turn(i), t: at(i), share: shareAt(arm, turn(i), at(i)) }));
    // Am freien Arm geht es vom Kittel über zwei weitere Gelenke zum Arm: erst halb gehoben, dann ganz gehoben, zuletzt auch um sich selbst gedreht
    const [cap, sleeve] = [CAP, SLEEVE].map((name) => (arm.s > 0 ? source.bones.findIndex((b) => b.name === name) : -1)) as [number, number], eased = cap >= 0 && sleeve >= 0;
    return net.part([], (p, i) => {
      const t = at(i), share = shareAt(arm, turn(i), t), half = eased ? (1 - Math.abs(2 * share - 1)) * smooth(-0.8, -0.1, Math.sin(turn(i)) * arm.s) : 0, whole = share - half / 2, still = 1 - half - whole, turned = eased ? smooth(...TWISTS, t) : 1;
      return [...(turned > 0 ? own(t).map(([j, w]) => [j, w * whole * turned] as const) : []), ...(turned < 1 ? [[sleeve, whole * (1 - turned)] as const] : []), ...(half > 0 ? [[cap, half] as const] : []), ...(still > 0 ? coat(p, i).map(([j, w]) => [j, w * still] as const) : [])];
    });
  }));
}
/** Umschläge von oben nach unten: Anfang und Ende am Arm, Abstand von der Achse, Schräge, Richtung der Schräge */
const ROLLS = [[1.09, 1.285, 0.0455, 0.03, 0.5], [1.2, 1.345, 0.0415, 0.022, 2.6], [1.3, 1.4, 0.0378, 0.016, 4.4]] as const;
export function buildRolls(source: Source, paint: RGB): FreshPart {
  return joined("umschlag", armsOf(source).map((arm) => {
    const net = new Net("umschlag", paint), places: number[] = [];
    ROLLS.forEach(([from, to, r, lean, way], n) => {
      const base = net.count, phase = way + arm.s * 0.9;
      net.cloth(44, 12, (u, v) => {
        const turn = u * TAU + Math.PI, wild = noise3(Math.sin(turn) * 1.8 + n * 3, v * 1.6 + arm.s, Math.cos(turn) * 1.8), t = mix(from, to, v) + lean * Math.sin(turn + phase) + 0.011 * wild;
        // Unten ein runder Umbruch, oben steht der Rand offen, dazwischen Knicke vom Krempeln
        const roll = 0.0032 * Math.sin(Math.PI * smooth(0.35, 1, v)) - 0.0042 * smooth(0.86, 1, v), lip = 0.002 * smooth(0.25, 0, v) * (0.5 + 0.5 * Math.sin(turn * 2 + phase)), kink = 0.0034 * ridge(Math.sin((turn - phase) / 2) * 0.07 + (v - 0.5) * 0.02, 0.0065) + 0.0026 * ridge(Math.sin((turn - phase - 2.1) / 2) * 0.07 - (v - 0.5) * 0.026, 0.006);
        return round(arm, turn, t, r + roll + lip + kink + 0.0016 * wild);
      }, { thick: 0.0036, closed: true, open: "ou" });
      for (let i = base; i < net.count; i++) places.push((from + to) / 2);
    });
    const own = armSkin(source, arm);
    return net.part([], (_, i) => own(Math.max(1.13, places[i]!)));
  }));
}
