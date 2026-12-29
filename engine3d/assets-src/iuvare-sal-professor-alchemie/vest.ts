// Was der offene Kittel vorn zeigt: Weste mit umgelegten Kanten und Knöpfen, darunter das Hemd mit sauberem Kragen, der Gürtel mit Schnalle.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, ridge, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";
import { bell, joined, panel, TAU, turned, within } from "./cloth.ts";

/** Höhe, halbe Breite, Tiefe hinten und vorn, von unten nach oben */
const CUTS = [[1.04, 0.122, 0.079, 0.0725], [1.08, 0.118, 0.076, 0.0735], [1.12, 0.109, 0.073, 0.0735], [1.16, 0.098, 0.072, 0.0725], [1.2, 0.095, 0.072, 0.073], [1.24, 0.108, 0.074, 0.0765], [1.28, 0.118, 0.077, 0.079], [1.32, 0.113, 0.08, 0.076], [1.36, 0.116, 0.078, 0.069], [1.4, 0.117, 0.065, 0.056], [1.43, 0.09, 0.05, 0.045]] as const;
const [wide, back, front] = [1, 2, 3].map((k) => keyed(CUTS.map((c) => [c[0], c[k]!] as const))) as [(y: number) => number, (y: number) => number, (y: number) => number];
/** Punkt auf dem Rumpf unter Kittel und Weste */
export function torsoAt(turn: number, y: number, lift = 0): Vector3 { const s = Math.sin(turn), c = Math.cos(turn), r = 1 / Math.hypot(s / wide(y), c / (c > 0 ? front(y) : back(y))) + lift; return v3(r * s, y, r * c); }
const turnOfX = (x: number, y: number): number => Math.atan(x / front(y) / Math.sqrt(Math.max(0.03, 1 - (x / wide(y)) ** 2)));

const BUTTONS = [1.231, 1.19, 1.149, 1.108] as const;
/** Vorderkante der Weste: unter dem ersten Knopf treten die Hälften übereinander, darüber öffnet sich der Ausschnitt. Zwischen den Knöpfen gibt die Kante nach */
const edge = (y: number): number => -0.0088 + 0.4 * Math.max(0, y - 1.247) ** 1.02 + 0.0011 * Math.cos(((y - 1.231) / 0.041) * TAU) * within(1.1, 1.235, 0.01, y);
function vestAt(s: 1 | -1, x: number, y: number, lift = 0): Vector3 {
  const own = x - edge(y), wild = noise3(x * 40 + s, y * 30, 6);
  let pull = 0;
  for (const b of BUTTONS) for (const k of [-1, 1]) pull += 0.0021 * ridge(y - b - k * (0.003 + 0.42 * Math.max(0, x)) - 0.003 * wild, 0.0042) * smooth(-0.002, 0.008, x) * Math.exp(-Math.max(0, x) / 0.022);
  const slouch = 0.003 * ridge(y - 1.137 - 0.25 * (x - 0.03) - 0.004 * wild, 0.0052) * smooth(0.012, 0.034, x) + 0.0024 * ridge(y - 1.165 + 0.2 * (x - 0.04), 0.005) * smooth(0.016, 0.04, x), dart = -0.0013 * bell(x, 0.041 + 0.05 * (y - 1.15), 0.0016) * within(1.085, 1.235, 0.012, y);
  // Umgelegte Kante mit Steppnaht, dazwischen steht sie ein wenig ab
  const hem = 0.0008 * bell(own, 0.0035, 0.0028) - 0.0008 * bell(own, 0.0072, 0.0009), gape = 0.0013 * bell(own, 0, 0.008) * (0.5 - 0.5 * Math.cos(((y - 1.231) / 0.041) * TAU)) * within(1.11, 1.228, 0.004, y);
  return torsoAt(s * turnOfX(Math.min(x, 0.8 * wide(y)), y) + (x > 0.8 * wide(y) ? s * (x - 0.8 * wide(y)) * 11 : 0), y, (s > 0 ? 0.0026 : 0) + pull + slouch + dart + hem + gape + 0.0009 * wild + lift);
}
function buildVest(paint: RGB): Net {
  const net = new Net("weste", paint);
  for (const s of [1, -1] as const) {
    panel(net, [34, 72], (u, v) => {
      const k = (s > 0 ? u : 1 - u) ** 1.25, low = 1.052 - 0.011 * bell(k, 0.17, 0.16) + 0.006 * smooth(0.1, 0, k), y = mix(1.405, low, v), a = edge(y);
      return vestAt(s, mix(a, wide(y) * 0.98, k), y);
    }, { thick: 0.0024, open: "us", anchor: s > 0 ? 0 : 34 });
    // Leistentasche: ein doppelt gelegter Streifen, leicht schräg
    net.cloth(14, 6, (u, v) => { const x = mix(0.024, 0.052, s > 0 ? u : 1 - u), k = Math.abs(u - 0.5) * 2; return vestAt(s, x, 1.1205 + 0.16 * (x - 0.038) + mix(0.0038, -0.0038, v), 0.0018 + 0.0012 * smooth(0.5, 0, v) * (1 - k ** 4) - 0.0006 * bell(v, 0.82, 0.08)); }, { thick: 0.002, open: "ous" });
  }
  return net;
}

/** Hemdbrust: nur der Ausschnitt, ringsum schiebt sie sich unter die Weste. Die Leiste läuft durch, vom Kragen ziehen weiche Falten */
function buildFront(net: Net): void {
  panel(net, [40, 34], (u, v) => {
    const y = mix(1.418, 1.236, v), x = (u * 2 - 1) * mix(0.05, 0.026, smooth(0.35, 1, v)), wild = noise3(x * 50, y * 34, 5), placket = 0.0011 * smooth(0.0098, 0.0086, Math.abs(x));
    return torsoAt(turnOfX(x, y), y, -0.0036 + placket + 0.0019 * smooth(0.008, 0.02, Math.abs(x)) * fold(y * 95 + Math.abs(x) * 85 + wild) + 0.0006 * wild);
  }, { thick: 0.0014, open: "o", anchor: 20 });
}
/** Halsring für den Kragen: Der Hals neigt sich nach vorn, der Kragen geht mit */
const middle = keyed([[1.395, 0], [1.42, 0.006], [1.445, 0.013]]), broad = keyed([[1.395, 0.04], [1.42, 0.0355], [1.445, 0.032]]);
const collarRing = (turn: number, y: number, out: number): Vector3 => v3(Math.sin(turn) * (broad(y) + out), y, middle(y) + Math.cos(turn) * (broad(y) + out));
/** Kragen: innen der Steg, oben ein runder Umbruch, außen fällt das Blatt und läuft vorn in zwei Spitzen aus. Der oberste Knopf ist offen */
function buildCollar(net: Net): void {
  const GAP = 0.2, STAND = 0.3, LEAF = 0.48, ROLL = 0.0026;
  panel(net, [72, 28], (u, v) => {
    const turn = mix(GAP, TAU - GAP, u), side = Math.min(turn, TAU - turn), top = 1.434 - 0.0145 * smooth(1.9, 0.2, side), wild = noise3(Math.sin(turn) * 4, v * 2, Math.cos(turn) * 4);
    if (v <= STAND) { const k = v / STAND; return collarRing(turn, mix(1.398, top - ROLL, k), 0.0012 * smooth(0.5, 1, k)); }
    if (v <= LEAF) { const a = ((v - STAND) / (LEAF - STAND)) * Math.PI; return collarRing(turn, top - ROLL * (1 - Math.sin(a)), 0.0012 + ROLL * (1 - Math.cos(a))); }
    const k = (v - LEAF) / (1 - LEAF), tip = Math.max(0, 1 - (side - GAP) / 0.75) ** 1.5, y = top - ROLL - (mix(0.02, 0.048, tip) - ROLL) * k ** 1.05 + 0.0008 * wild * k, swing = turn + Math.sign(Math.PI - turn) * 0.42 * tip * k;
    const hang = collarRing(swing, y, 0.0012 + 2 * ROLL + 0.004 * k), rest = torsoAt(swing, y, 0.0046 + 0.0014 * bell(k, 0.5, 0.3) * tip);
    return hang.lerp(rest, smooth(0, 0.35, k) * smooth(-0.003, 0.003, Math.hypot(rest.x, rest.z) - Math.hypot(hang.x, hang.z))).setY(y);
  }, { thick: 0.0016, open: "us", anchor: 36 });
}

const BELT = 1.0765, TALL = 0.0075;
/** Auf dem Gürtel: `v` 0 oben, 1 unten */
export const beltAt = (turn: number, v: number, lift: number): Vector3 => { const y = BELT + (0.5 - v) * 2 * TALL + 0.0014 * Math.sin(turn * 1.3 + 0.6); return torsoAt(turn, BELT, 0.0062 + lift).setY(y); };
type Spot = (x: number, y: number, lift: number) => Vector3;
/** Rechteckiger Rahmen aus einem runden Stab, Ecken gerundet */
export function frame(net: Net, spot: Spot, [w, h]: readonly [number, number], r: number, lift: number): void {
  const sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.4;
  net.tube(28, 6, (t) => { const a = t * TAU; return spot(sq(Math.cos(a)) * w, sq(Math.sin(a)) * h, lift); }, () => r, { up: v3(0.13, 0.21, 0.97), length: 0.1 });
}
/** Gürtel: weich getragen, das Ende reicht durch die Schlaufe */
function buildBelt(leather: Net, metal: Net): void {
  const groove = (v: number) => -0.0006 * bell(Math.abs(v - 0.5), 0.36, 0.035) + 0.0007 * (1 - (2 * v - 1) ** 2);
  leather.cloth(56, 6, (u, v) => beltAt(mix(-1.35, 1.35, u), v, groove(v) + 0.0004 * noise3(u * 24, v * 2, 3)), { thick: 0.0028, open: "ou" });
  leather.cloth(26, 6, (u, v) => { const slim = 1 - 0.8 * smooth(0.92, 1, u) ** 2; return beltAt(mix(-0.15, 0.62, u), 0.5 + (v - 0.5) * slim, 0.0031 + groove(v) + 0.002 * smooth(0.75, 1, u) - 0.0011 * bell(u, 0.62, 0.016) * bell(v, 0.5, 0.12)); }, { thick: 0.0026, open: "ous" });
  leather.cloth(4, 8, (u, v) => beltAt(mix(0.36, 0.44, u), mix(-0.1, 1.1, v), 0.0064 - 0.0038 * Math.abs(v * 2 - 1) ** 5), { thick: 0.0015, open: "ous" });
  const spot: Spot = (x, y, lift) => beltAt(turnOfX(x, BELT), 0.5 - y / (2 * TALL), lift);
  frame(metal, spot, [0.0142, 0.0118], 0.0017, 0.005);
  metal.tube(7, 5, (t) => spot(mix(-0.0142, 0.0138, t), 0, 0.0068 + 0.0015 * Math.sin(t * Math.PI)), () => 0.0012, { length: 0.028 });
}

export type VestPaint = { vest: RGB; shirt: RGB; leather: RGB; metal: RGB };
/** Weste, Hemd, Gürtel und das Metall daran. Gewichte: von der Weste und dem Gürtel der Lieferung */
export function buildVestParts(source: Source, paint: VestPaint): { parts: FreshPart[]; metal: FreshPart } {
  const old = (name: string) => source.parts.get(name)!, vest = buildVest(paint.vest), shirt = new Net("hemd", paint.shirt), belt = new Net("leder", paint.leather), knobs = new Net("messing", paint.metal), buckle = new Net("messing", paint.metal);
  buildFront(shirt); buildCollar(shirt); buildBelt(belt, buckle);
  for (const y of BUTTONS) { const at = vestAt(1, 0, y, 0.0004), n = vestAt(1, 0, y, 0.01).sub(at); turned(knobs, at, n, [[0.0001, 0.0021], [0.0022, 0.0019], [0.0033, 0.0025], [0.0042, 0.0025], [0.0047, 0.0014], [0.0044, -0.0004]], 14); }
  const own = [old("weste")], hips = source.bones.findIndex((b) => b.name === "hips");
  return { parts: [vest.part(own), shirt.part([...own, old("hemd")]), belt.part([], () => [[hips, 1]])], metal: joined("messing", [knobs.part(own), buckle.part([], () => [[hips, 1]])]) };
}
