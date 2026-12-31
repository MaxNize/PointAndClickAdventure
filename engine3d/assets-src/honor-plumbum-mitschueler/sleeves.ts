// Honors Hemdärmel: gebügeltes Leinen. Der Ärmel kommt unter dem Armloch der Weste hervor, staucht sich in der Ellbeuge und bauscht sich über der
// Manschette, die mit einem Knopf schließt. Gewichte folgen aus der Stelle am Arm: Er reißt beim Heben nicht aus der Weste.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import { borrow } from "../kit/figur/weights.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { lightRaised } from "./armpit.ts";
import { bell, joined, onSide, TAU } from "./body.ts";
import { CAP, capShare, SLEEVE } from "./shoulder.ts";
import { HOLE } from "./vest.ts";

export type Arm = { shoulder: Vector3; elbow: Vector3; wrist: Vector3; /** 1: seine linke Seite */ s: 1 | -1; k: "l" | "r" };
export function armsOf(source: Source): Arm[] {
  const at = (name: string) => source.bones.find((b) => b.name === name)!.getWorldPosition(v3(0, 0, 0));
  return ([["r", 1], ["l", -1]] as const).map(([k, s]) => ({ shoulder: at(`upperarm_${k}`), elbow: at(`forearm_${k}`), wrist: at(`hand_${k}`), s, k }));
}
/** Stelle am Arm: 0 Schulter, 1 Ellbogen, 2 Handgelenk. Hier beginnt und endet der Ärmel, hier sitzt die Manschette */
const FROM = -0.13, FREE = 0.24, END = 1.8, CUFF = [1.782, 1.902] as const;
/** Unter der Achsel des Arms, der winkt, spannt sich das Tuch bis hierhin in einem Bogen vom Armloch zum Arm. `SWEEP`: wie weit es dabei dem Arm folgt */
const WEB = 0.36, SWEEP = 1.2;
/** Zwischen diesen Stellen verdreht sich das Tuch, wenn der Arm sich um sich selbst dreht */
const TWISTS = [0.4, 0.86] as const;
const girth = keyed([[-0.13, 0.03], [0, 0.0292], [0.16, 0.0262], [0.38, 0.0236], [0.7, 0.0222], [1, 0.0218], [1.35, 0.0213], [1.62, 0.0213], [1.735, 0.0209], [1.772, 0.0193], [1.8, 0.017]]);
/** Achse des Arms bei `t` und die beiden Richtungen quer dazu */
function boneAt({ shoulder, elbow, wrist, s }: Arm, t: number): readonly [Vector3, Vector3, Vector3] {
  const spot = (k: number) => (k < 0 ? shoulder.clone().addScaledVector(v3(-s * 0.72, 0.36, 0), -k * 0.12) : k < 1 ? shoulder.clone().lerp(elbow, k) : elbow.clone().lerp(wrist, k - 1)), soft = (k: number) => spot(k - 0.09).add(spot(k)).add(spot(k + 0.09)).divideScalar(3);
  const down = soft(t + 0.05).sub(soft(t - 0.05)).normalize(), x = v3(0, 0, 1).cross(down).normalize();
  return [soft(t), x, down.clone().cross(x)];
}
/** Punkt am Arm im Abstand `r`. `turn`: 0 vorn, π/2 nach +x */
export function round(arm: Arm, turn: number, t: number, r: number): Vector3 { const [c, x, z] = boneAt(arm, t); return c.addScaledVector(x, Math.sin(turn) * r).addScaledVector(z, Math.cos(turn) * r * 1.03); }
/** Unter der Weste: ein Ring ringsum am Armloch, knapp unter dem Tuch */
function root(s: number, turn: number): Vector3 {
  const high = Math.sin(turn) * s, ahead = Math.cos(turn), y = (HOLE.top + HOLE.low) / 2 + high * ((HOLE.top - HOLE.low) / 2 + 0.0045);
  return onSide(s, ahead * (ahead > 0 ? 0.042 : 0.0395), y, s > 0 ? -0.003 : -0.0045);
}
/** Das Tuch unter der Achsel: vom Armloch in einem Bogen, der am Ende dem Arm folgt */
function webAt(arm: Arm, turn: number, k: number): Vector3 {
  const from = root(arm.s, turn), on = (t: number) => round(arm, turn, t, girth(t)), to = on(WEB), along = on(WEB + 0.02).sub(to).setLength(from.distanceTo(to) * SWEEP), k2 = k * k, k3 = k2 * k;
  return from.multiplyScalar(2 * k3 - 3 * k2 + 1).addScaledVector(to, 3 * k2 - 2 * k3).addScaledVector(along, k3 - k2);
}
function sleeveAt(arm: Arm, turn: number, t: number): Vector3 {
  const { s } = arm, wild = noise3(Math.sin(turn) * 2.2 + s * 5, t * 6, Math.cos(turn) * 2.2), inner = 0.5 + 0.5 * Math.cos(turn), outer = 0.5 + 0.5 * Math.sin(turn) * s;
  const bend = 0.0046 * bell(t, 1.0, 0.17) * fold(t * 23 + turn * 0.9 * s + wild * 0.5) * (0.3 + 0.7 * inner), point = 0.0022 * bell(t, 1.0, 0.07) * (1 - inner) ** 2;
  const drape = 0.0026 * smooth(0.2, 0.45, t) * smooth(1.75, 1.4, t) * fold(turn * 1.5 + t * 4.6 * s + wild * 1.5), cap = 0.003 * bell(t, 0.24, 0.09) * fold(turn * 5 + wild) * outer - 0.0013 * bell(t, 0.165, 0.008) + 0.0007 * bell(t, 0.185, 0.012);
  const pushed = (0.0036 * fold((END - t) * 34 + 0.9 * Math.sin(turn + s) + wild * 0.6) + 0.0022) * smooth(1.42, 1.68, t) * smooth(1.77, 1.735, t), pleat = 0.0012 * bell(t, 1.77, 0.04) * fold(turn * 7 + s);
  // Gebügelt: außen läuft eine scharfe Kante den Arm hinunter
  const press = 0.0013 * Math.exp(-Math.abs(Math.atan2(Math.sin(turn - s * 1.95), Math.cos(turn - s * 1.95))) / 0.13) * smooth(0.25, 0.5, t) * smooth(1.6, 1.3, t);
  const lift = bend + point + drape + cap + pushed + pleat + press + 0.0009 * wild, free = round(arm, turn, t, girth(t) + lift), held = smooth(FREE, FROM, t), web = s > 0 && t < WEB ? smooth(-0.1, -0.7, Math.sin(turn)) : 0;
  if (held > 0) free.lerp(root(s, turn), held);
  return web > 0 ? free.lerp(webAt(arm, turn, (t - FROM) / (WEB - FROM)), web) : free;
}
/** Anteil des Arms an einer Stelle des Ärmels. Am Arm, der sich hebt, löst sich das Tuch unter der Achsel gleichmäßig vom Armloch */
export function shareAt({ s }: Arm, turn: number, t: number): number {
  if (s < 0) return smooth(-0.1, 0.2, t);
  return mix(1 - Math.max(0, 1 - (t - FROM) / (WEB - FROM)) ** 1.5, smooth(-0.078, mix(0.2, 0.25, smooth(0.4, 0.95, Math.sin(turn))), t), smooth(-0.7, 0, Math.sin(turn)));
}
export const AROUND = 40;
const ALONG = 112;
/** Reihen: an Schulter, Beuge und über der Manschette dichter */
const row = keyed([[0, FROM], [0.17, 0.16], [0.34, 0.6], [0.45, 0.84], [0.62, 1.16], [0.75, 1.46], [1, END]]);

/** Ärmel mit Gewichten: im Armloch gehört er zur Weste, dann zum Oberarm, am Ellbogen geht er in den Unterarm über */
export function buildSleeves(source: Source, paint: RGB, vest: SourcePart): FreshPart {
  const bone = (name: string) => source.bones.findIndex((b) => b.name === name);
  return joined("aermel", armsOf(source).map((arm) => {
    const net = new Net("aermel", paint);
    // Die letzte Spalte liegt genau auf der ersten: Sonst klaffte die Naht
    net.grid(AROUND, ALONG, (u, v) => sleeveAt(arm, (u % 1) * TAU + Math.PI, row(v)), { closed: true });
    const body = borrow([vest], Float32Array.from(net.position)), upper = bone(`upperarm_${arm.k}`), fore = bone(`forearm_${arm.k}`), cap = arm.s > 0 ? bone(CAP) : -1, sleeve = bone(SLEEVE);
    const at = (i: number) => row(Math.floor(i / (AROUND + 1)) / ALONG), around = (i: number) => ((i % (AROUND + 1)) / AROUND) * TAU + Math.PI, part = net.part([], (_, i) => {
      const t = at(i), turn = around(i), low = smooth(0.86, 1.14, t), share = shareAt(arm, turn, t), vested = (part: number) => [0, 1, 2, 3].map((k) => [body.joint[i * 4 + k]!, body.weight[i * 4 + k]! * part] as const);
      if (cap < 0) return [...vested(1 - share), [upper, share * (1 - low)], [fore, share * low]];
      // Am Arm, der winkt, geht es von der Weste über zwei weitere Gelenke zum Arm: erst halb gehoben, dann ganz gehoben, zuletzt auch um sich selbst gedreht
      const rim = root(arm.s, turn), grip = mix(capShare(rim.x, rim.y, rim.z), 1, smooth(0.05, 0.6, share) * smooth(-0.8, -0.1, Math.sin(turn))), turned = smooth(...TWISTS, t);
      return [...vested((1 - share) * (1 - grip)), [cap, (1 - share) * grip], [sleeve, share * (1 - turned)], [upper, share * turned * (1 - low)], [fore, share * turned * low]];
    });
    return cap < 0 ? part : lightRaised(source, part, (i) => smooth(0.2, -0.25, Math.sin(around(i))) * smooth(0.6, 0.4, at(i)));
  }));
}
/** Manschetten: gestärktes Band mit rundem Umbruch, außen übereinandergelegt und geknöpft. Dazu die Knöpfe */
export function buildCuffs(source: Source, paint: { cloth: RGB; button: RGB }): FreshPart[] {
  const bone = (name: string) => source.bones.findIndex((b) => b.name === name), made = armsOf(source).map((arm) => {
    const net = new Net("manschette", paint.cloth), pearl = new Net("hemdknopf", paint.button), lap = arm.s * 2.25, hang = (u: number) => lap + arm.s * mix(0.13, TAU + 0.34, u);
    const at = (turn: number, v: number, lift: number) => round(arm, turn, mix(CUFF[0], CUFF[1], v) + 0.006 * Math.sin(turn), 0.0187 + 0.0011 * v + lift);
    net.cloth(46, 9, (u, v) => { const k = arm.s > 0 ? u : 1 - u; return at(hang(k), v, 0.0022 * smooth(0.86, 0.96, k) - 0.0006 * bell(v, 0.12, 0.04) - 0.0006 * bell(v, 0.88, 0.04) + 0.0005 * Math.sin(k * 17 + v * 2)); }, { thick: 0.0019, open: "ous" });
    // Von der Hand aus sieht man in die Manschette: Dort schließt das Futter an den Arm an
    net.grid(18, 3, (u, v) => { const [t, r] = ([[1.876, 0.0178], [1.869, 0.0125], [1.866, 0.0088], [1.84, 0.0005]] as const)[Math.round(v * 3)]!; return round(arm, u * TAU + Math.PI, t, r); }, { closed: true });
    disc(pearl, at(hang(0.985), 0.5, 0.0022), at(hang(0.985), 0.5, 0.01), 0.0031, 0.0013);
    return [net, pearl].map((n) => n.part([], () => [[bone(`forearm_${arm.k}`), 1]]));
  });
  return ["manschette", "hemdknopf"].map((name, i) => joined(name, made.map((m) => m[i]!)));
}
/** Knopf: gewölbter Rand, Mulde mit Fadenkreuz. `at` Mitte auf dem Stoff, `to` ein Punkt darüber */
export function disc(net: Net, at: Vector3, to: Vector3, radius: number, high: number, sides = 14): void {
  const n = to.clone().sub(at).normalize(), x = v3(0, 1, 0).cross(n).normalize(), y = n.clone().cross(x), shape = [[0.86, -0.1], [1, 0.45], [0.9, 0.95], [0.72, 1], [0.58, 0.68], [0, 0.62]] as const;
  net.grid(sides, shape.length - 1, (u, v) => { const [r, h] = shape[Math.round(v * (shape.length - 1))]!, a = u * TAU; return at.clone().addScaledVector(x, -Math.cos(a) * r * radius).addScaledVector(y, Math.sin(a) * r * radius).addScaledVector(n, h * high); }, { closed: true });
  for (const [dx, dy] of [[1, 1], [1, -1]] as const) net.tube(2, 3, (t) => at.clone().addScaledVector(x, (t - 0.5) * radius * 0.7 * dx).addScaledVector(y, (t - 0.5) * radius * 0.7 * dy).addScaledVector(n, high * 0.72), () => radius * 0.09, { up: n, length: 0.003 });
}
