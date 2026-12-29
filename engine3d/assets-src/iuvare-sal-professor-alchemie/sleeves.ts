// Iuvares Ärmel: weit, bis unter den Ellbogen hochgekrempelt. Das Leinen staucht sich in der Beuge, darunter liegen drei Umschläge übereinander,
// keiner gerade, und zeigen die Innenseite des Stoffs. Gewichte folgen aus der Stelle am Arm.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, ridge, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";
import { bell, joined, TAU } from "./cloth.ts";
import { armholeAt, coatAt, coatSkin } from "./coat.ts";

export type Arm = { shoulder: Vector3; elbow: Vector3; wrist: Vector3; /** 1: Seite auf +x */ s: 1 | -1; k: "l" | "r" };
export function armsOf(source: Source): Arm[] {
  const at = (name: string) => source.bones.find((b) => b.name === name)!.getWorldPosition(v3(0, 0, 0));
  return ([["r", 1], ["l", -1]] as const).map(([k, s]) => ({ shoulder: at(`upperarm_${k}`), elbow: at(`forearm_${k}`), wrist: at(`hand_${k}`), s, k }));
}
/** Stelle am Arm: 0 Schulter, 1 Ellbogen, 2 Handgelenk. Bis `JOIN` spannt das Tuch vom Armloch zum Arm */
const END = 1.32, JOIN = 0.3;
const tube = keyed([[0, 0.0445], [0.15, 0.0438], [0.4, 0.0405], [0.7, 0.0385], [1, 0.0385], [1.2, 0.0372], [1.4, 0.0355]]);
/** Achse des Arms bei `t` und die beiden Richtungen quer dazu */
export function boneAt({ shoulder, elbow, wrist, s }: Arm, t: number): readonly [Vector3, Vector3, Vector3] {
  const spot = (k: number) => (k < 0 ? shoulder.clone().addScaledVector(v3(-s * 0.86, 0.2, 0), -k * 0.17) : k < 1 ? shoulder.clone().lerp(elbow, k) : elbow.clone().lerp(wrist, k - 1)), soft = (k: number) => spot(k - 0.09).add(spot(k)).add(spot(k + 0.09)).divideScalar(3);
  const down = soft(t + 0.05).sub(soft(t - 0.05)).normalize(), x = v3(0, 0, 1).cross(down).normalize();
  return [soft(t), x, down.clone().cross(x)];
}
/** Punkt am Arm im Abstand `r`. `turn`: 0 vorn, π/2 nach +x */
export function round(arm: Arm, turn: number, t: number, r: number): Vector3 { const [c, x, z] = boneAt(arm, t); return c.addScaledVector(x, Math.sin(turn) * r).addScaledVector(z, Math.cos(turn) * r * 1.03); }
/** Eingesetzter Ärmel: Er beginnt an der Naht des Armlochs in der Richtung des Kittels und schwingt über die Schulter in den Arm hinein. So liegt zwischen beiden keine Stufe */
function capAt(arm: Arm, turn: number, t: number): Vector3 {
  const { s } = arm, k = t / JOIN, up = Math.sin(turn) * s, front = Math.cos(turn), on = (part: number, lift = 0) => coatAt(...armholeAt(s, up * part, front * part), lift), /* knapp unter dem Kittel: So sieht man die Kante des Ärmels nicht */ seam = on(1, -0.0028), end = (at: number) => round(arm, turn, at, tube(at)), to = end(JOIN), long = seam.distanceTo(to);
  // Oben steht die Schulter ein wenig breiter, unter der Achsel geht es ohne Bausch hinein
  const start = on(0.94, 0.0012).sub(seam).normalize().add(v3(s * 0.55 * Math.max(0, up), 0.22 * Math.max(0, up), 0)).normalize().multiplyScalar(long * mix(0.2, 1.55, smooth(-0.7, 0.35, up))), last = end(JOIN + 0.02).sub(to).normalize().multiplyScalar(long * 1.1), k2 = k * k, k3 = k2 * k;
  return seam.multiplyScalar(2 * k3 - 3 * k2 + 1).addScaledVector(start, k3 - 2 * k2 + k).addScaledVector(to, 3 * k2 - 2 * k3).addScaledVector(last, k3 - k2);
}
function sleeveAt(arm: Arm, turn: number, t: number): Vector3 {
  const { s } = arm, wild = noise3(Math.sin(turn) * 2 + s * 5, t * 5, Math.cos(turn) * 2), inner = 0.5 + 0.5 * Math.cos(turn), outer = 0.5 + 0.5 * Math.sin(turn) * s;
  // In der Beuge laufen drei Falten rund um den Arm zusammen, außen am Ellbogen beult das Tuch aus
  const bend = (0.0085 * ridge((t - 0.95) * 0.2 + 0.008 * Math.sin(turn * s + 0.4), 0.0085) + 0.0075 * ridge((t - 1.06) * 0.2 - 0.01 * Math.sin(turn * s), 0.008) + 0.0058 * ridge((t - 0.83) * 0.2 + 0.014 * Math.sin(turn * s + 1), 0.0085)) * (0.25 + 0.75 * inner ** 1.5), knob = 0.004 * bell(t, 0.99, 0.13) * (1 - inner) ** 2;
  // Vom Schultergelenk zieht es schräg um den Oberarm
  const twist = 0.0052 * smooth(0.12, 0.4, t) * smooth(0.95, 0.6, t) * fold(turn * 1.5 + t * 4.4 * s + wild * 1.3 + 0.6), cap = 0.003 * bell(t, 0.17, 0.1) * fold(turn * 3 + wild + 0.4) * outer + 0.0016 * bell(t, 0.02, 0.012);
  const pushed = 0.0062 * smooth(1.05, 1.13, t) * fold((END - t) * 19 + 0.8 * Math.sin(turn + s) + wild * 0.9), under = 0.004 * bell(t, 0.3, 0.12) * ridge(Math.abs(Math.sin((turn + s * 1.9) / 2)) * 0.08 - 0.012, 0.009);
  const relief = bend + knob + twist + cap + pushed + under + 0.0018 * wild * smooth(0, 0.12, t);
  if (t >= JOIN) return round(arm, turn, t, tube(t) + relief);
  const [, x, z] = boneAt(arm, t);
  return capAt(arm, turn, t).addScaledVector(x, Math.sin(turn) * relief).addScaledVector(z, Math.cos(turn) * relief);
}
const AROUND = 48, ALONG = 110;
/** Reihen: in der Beuge dichter */
const row = keyed([[0, 0], [0.06, 0.024], [0.24, 0.3], [0.44, 0.66], [0.6, 0.86], [0.86, 1.14], [1, END]]);
type Pairs = (readonly [number, number])[];
export function armSkin(source: Source, { k }: Arm): (t: number) => Pairs {
  const bone = (name: string) => source.bones.findIndex((b) => b.name === name), upper = bone(`upperarm_${k}`), fore = bone(`forearm_${k}`);
  return (t) => { const low = smooth(0.84, 1.13, t); return [[upper, 1 - low], [fore, low]]; };
}
export function buildSleeves(source: Source, paint: RGB): FreshPart {
  return joined("aermel", armsOf(source).map((arm) => {
    const net = new Net("aermel", paint), at = (i: number) => row(Math.floor(i / (AROUND + 1)) / ALONG), own = armSkin(source, arm);
    net.grid(AROUND, ALONG, (u, v) => sleeveAt(arm, u * TAU + Math.PI, row(v)), { closed: true });
    // Die Naht hängt am Kittel, von dort bis `JOIN` übernimmt nach und nach der Arm
    const coat = coatSkin(source, net), /* Überall außer oben auf der Schulter verteilt sich die Stauchung auf mehr Tuch */ reach = (i: number) => mix(2, 1.2, smooth(0, 0.85, Math.sin(((i % (AROUND + 1)) / AROUND) * TAU + Math.PI) * arm.s));
    return net.part([], (p, i) => { const share = smooth(0, 0.95, at(i) / JOIN / reach(i)); return [...own(at(i)).map(([j, w]) => [j, w * share] as const), ...(share < 1 ? coat(p, i).map(([j, w]) => [j, w * (1 - share)] as const) : [])]; });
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
