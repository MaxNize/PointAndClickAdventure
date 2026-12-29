// Iuvares Ärmel: weit, bis unter den Ellbogen hochgekrempelt. Das Leinen staucht sich in der Beuge, darunter liegen drei Umschläge übereinander,
// keiner gerade, und zeigen die Innenseite des Stoffs. Gewichte folgen aus der Stelle am Arm: Er reißt beim Heben nicht aus der Schulter.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, ridge, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";
import { bell, joined, TAU } from "./cloth.ts";
import { coatSkin } from "./coat.ts";

export type Arm = { shoulder: Vector3; elbow: Vector3; wrist: Vector3; /** 1: Seite auf +x */ s: 1 | -1; k: "l" | "r" };
export function armsOf(source: Source): Arm[] {
  const at = (name: string) => source.bones.find((b) => b.name === name)!.getWorldPosition(v3(0, 0, 0));
  return ([["r", 1], ["l", -1]] as const).map(([k, s]) => ({ shoulder: at(`upperarm_${k}`), elbow: at(`forearm_${k}`), wrist: at(`hand_${k}`), s, k }));
}
/** Stelle am Arm: 0 Schulter, 1 Ellbogen, 2 Handgelenk */
const FROM = -0.24, END = 1.32;
const girth = keyed([[FROM, 0.034], [-0.12, 0.0425], [0, 0.0445], [0.15, 0.0438], [0.4, 0.0405], [0.7, 0.0385], [1, 0.0385], [1.2, 0.0372], [1.4, 0.0355]]);
/** Achse des Arms bei `t` und die beiden Richtungen quer dazu */
export function boneAt({ shoulder, elbow, wrist, s }: Arm, t: number): readonly [Vector3, Vector3, Vector3] {
  const spot = (k: number) => (k < 0 ? shoulder.clone().addScaledVector(v3(-s * 0.86, 0.2, 0), -k * 0.17) : k < 1 ? shoulder.clone().lerp(elbow, k) : elbow.clone().lerp(wrist, k - 1)), soft = (k: number) => spot(k - 0.09).add(spot(k)).add(spot(k + 0.09)).divideScalar(3);
  const down = soft(t + 0.05).sub(soft(t - 0.05)).normalize(), x = v3(0, 0, 1).cross(down).normalize();
  return [soft(t), x, down.clone().cross(x)];
}
/** Punkt am Arm im Abstand `r`. `turn`: 0 vorn, π/2 nach +x */
export function round(arm: Arm, turn: number, t: number, r: number): Vector3 { const [c, x, z] = boneAt(arm, t); return c.addScaledVector(x, Math.sin(turn) * r).addScaledVector(z, Math.cos(turn) * r * 1.03); }
function sleeveAt(arm: Arm, turn: number, t: number): Vector3 {
  const { s } = arm, wild = noise3(Math.sin(turn) * 2 + s * 5, t * 5, Math.cos(turn) * 2), inner = 0.5 + 0.5 * Math.cos(turn), outer = 0.5 + 0.5 * Math.sin(turn) * s;
  // In der Beuge laufen drei Falten rund um den Arm zusammen, außen am Ellbogen beult das Tuch aus
  const bend = (0.0085 * ridge((t - 0.95) * 0.2 + 0.008 * Math.sin(turn * s + 0.4), 0.0085) + 0.0075 * ridge((t - 1.06) * 0.2 - 0.01 * Math.sin(turn * s), 0.008) + 0.0058 * ridge((t - 0.83) * 0.2 + 0.014 * Math.sin(turn * s + 1), 0.0085)) * (0.25 + 0.75 * inner ** 1.5), knob = 0.004 * bell(t, 0.99, 0.13) * (1 - inner) ** 2;
  // Vom Schultergelenk zieht es schräg um den Oberarm
  const twist = 0.0052 * smooth(0.12, 0.4, t) * smooth(0.95, 0.6, t) * fold(turn * 1.5 + t * 4.4 * s + wild * 1.3 + 0.6), cap = 0.0034 * bell(t, 0.2, 0.12) * fold(turn * 3 + wild + 0.4) * outer - 0.0014 * bell(t, 0.055 + 0.03 * Math.cos(turn), 0.01) + 0.0008 * bell(t, 0.085 + 0.03 * Math.cos(turn), 0.018);
  const pushed = 0.0062 * smooth(1.05, 1.13, t) * fold((END - t) * 19 + 0.8 * Math.sin(turn + s) + wild * 0.9), under = 0.004 * bell(t, 0.3, 0.12) * ridge(Math.abs(Math.sin((turn + s * 1.9) / 2)) * 0.08 - 0.012, 0.009);
  return round(arm, turn, t, girth(t) + bend + knob + twist + cap + pushed + under + 0.0018 * wild);
}
const AROUND = 48, ALONG = 110;
/** Reihen: in der Beuge dichter */
const row = keyed([[0, FROM], [0.16, 0.06], [0.42, 0.66], [0.6, 0.86], [0.86, 1.14], [1, END]]);
type Pairs = (readonly [number, number])[];
export function armSkin(source: Source, { k }: Arm): (t: number) => Pairs {
  const bone = (name: string) => source.bones.findIndex((b) => b.name === name), upper = bone(`upperarm_${k}`), fore = bone(`forearm_${k}`);
  return (t) => { const low = smooth(0.84, 1.13, t); return [[upper, 1 - low], [fore, low]]; };
}
export function buildSleeves(source: Source, paint: RGB): FreshPart {
  return joined("aermel", armsOf(source).map((arm) => {
    const net = new Net("aermel", paint), at = (i: number) => row(Math.floor(i / (AROUND + 1)) / ALONG), own = armSkin(source, arm);
    net.grid(AROUND, ALONG, (u, v) => sleeveAt(arm, u * TAU + Math.PI, row(v)), { closed: true });
    const body = coatSkin(source, net);
    return net.part([], (p, i) => { const t = at(i), free = smooth(-0.16, 0.16, t); return [...(free < 1 ? body(p, i).map(([j, w]) => [j, w * (1 - free)] as const) : []), ...own(t).map(([j, w]) => [j, w * free] as const)]; });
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
