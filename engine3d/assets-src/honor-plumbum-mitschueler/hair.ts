// Honors Haar: kurz, mit Wasser gekämmt und zu Hause geschnitten. Vom Wirbel am Hinterkopf laufen die Strähnen in Stufen nach unten, im Nacken
// liegen sie an und werden schmal. Der Pony ist zur Seite gekämmt und ungleich lang, am Wirbel steht ein Büschel, das sich nicht legen lässt.
import { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { rng } from "../kit/figur/random.ts";
import { strand, THREAD, type Ring } from "../kit/figur/strands.ts";
import { clamp, keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";

const MID = 1.385, HIGH = 0.1035, DEEP = -0.002;
/** Hülle unter der Schläfe: Seite, hinten, vorn. Hinten folgt sie dem Schädel bis in den Nacken */
const side = keyed([[1.295, 0.084], [1.315, 0.096], [1.335, 0.109], [1.36, 0.1212], [MID, 0.1228]]), back = keyed([[1.285, 0.044], [1.3, 0.0572], [1.315, 0.0735], [1.33, 0.0875], [1.345, 0.0992], [1.36, 0.1085], [MID, 0.1155]]), front = keyed([[1.35, 0.1], [MID, 0.1058]]);
/** Wirbel am Hinterkopf, aus dem alles wächst */
const POLE = v3(0.15, 1, -0.36).normalize();
const shell = (turn: number, y: number): number => { const s = Math.sin(turn), c = Math.cos(turn); return 1 / Math.hypot(s / side(y), c / (c > 0 ? front(y) : back(y))); };
/** Punkt auf der Kuppel in Richtung `d` von der Kopfmitte, `out` Meter darüber */
function onDome(d: Vector3, out: number): Vector3 {
  const r = 1 / Math.hypot(d.x / side(MID), d.y / HIGH, d.z / (d.z > 0 ? front(MID) : back(MID)));
  return v3(0, MID, DEEP).addScaledVector(d, r + out);
}
/** Weg vom Wirbel (0) bis auf Schläfenhöhe (1) in Richtung `turn` */
function swept(turn: number, k: number): Vector3 {
  const goal = v3(Math.sin(turn), 0, Math.cos(turn)), whole = POLE.angleTo(goal), s = Math.sin(whole);
  return POLE.clone().multiplyScalar(Math.sin((1 - k) * whole) / s).addScaledVector(goal, Math.sin(k * whole) / s).normalize();
}

type Size = "wide" | "under" | "mid" | "blade" | "fine";
type Lock = { root: number; fall: number; to: number; width: number; thick: number; layer: number; /** hebt die Spitze ab */ kick: number; sway: number; start: number; steps: number; size: Size; id: number; /** ab hier läuft die Strähne spitz zu */ slim: number };
const RINGS: Readonly<Record<Size, Ring>> = {
  // Breite Bahnen tragen Rinnen, damit sie aus einzelnen Strähnen bestehen statt aus Blech
  wide: [[-1, 0], [-0.82, 0.62], [-0.52, 0.92], [-0.3, 0.68], [-0.02, 1], [0.24, 0.72], [0.5, 0.94], [0.82, 0.55], [1, 0], [0, -0.3]], under: [[-1, 0], [-0.45, 0.85], [0.45, 0.85], [1, 0], [0, -0.3]], mid: [[-1, 0], [-0.5, 0.75], [0.1, 1], [0.6, 0.7], [1, 0], [0, -0.4]],
  blade: [[-1, 0], [-0.55, 0.78], [-0.1, 0.62], [0.35, 1], [1, 0], [0.4, -0.7], [-0.4, -0.75]], fine: THREAD,
};
/** Wie weit die Strähne über die Kuppel läuft, und welcher Anteil ihrer Länge das ist */
function laid(l: Lock): { end: number; cut: number } {
  let end = 1;
  if (l.to > MID) { let low = 0.2, high = 1; for (let i = 0; i < 20; i++) { end = (low + high) / 2; if (onDome(swept(l.fall, end), 0).y > l.to) low = end; else high = end; } }
  const over = HIGH * POLE.angleTo(v3(Math.sin(l.fall), 0, Math.cos(l.fall))) * (end - l.start);
  return { end, cut: over / (over + Math.max(0, MID - l.to)) };
}
function pathOf(l: Lock): (t: number, off?: number) => Vector3 {
  const { end, cut } = laid(l);
  return (t, off = 0) => {
    const turn = mix(l.root, l.fall, smooth(0.05, 0.85, t)) + l.sway * Math.sin(t * 5 + l.id * 6) + off / 0.115;
    // An der Wurzel hebt sich das Haar vom Kopf, dann legt es sich
    const out = 0.002 + l.layer * smooth(0, 0.2, t) + 0.0035 * Math.exp(-(((mix(l.start, 1, t) - 0.3) / 0.2) ** 2)) + l.kick * smooth(0.55, 1, t) ** 1.7;
    if (t <= cut) return onDome(swept(turn, mix(l.start, end, t / cut)), out);
    const y = mix(MID, l.to, clamp((t - cut) / (1 - cut))), r = shell(turn, y) + out;
    return v3(Math.sin(turn) * r, y, Math.cos(turn) * r + DEEP);
  };
}
/** Anliegende Strähne: schmal am Wirbel, breit in der Mitte, spitz am Ende */
function grow(net: Net, l: Lock): void {
  const path = pathOf(l);
  strand(net, { ring: RINGS[l.size], steps: l.steps, length: 0.17, id: l.id, open: l.size === "fine", paint: net.paint }, (k) => {
    const t = k / l.steps, along = path(Math.min(1, t + 0.012)).sub(path(Math.max(0, t - 0.012))).normalize(), born = 0.4 + 0.6 * smooth(0, 0.45, t);
    const half = l.width * 0.5 * born * Math.max(0.014, 1 - smooth(l.slim, 1.02, t) ** 1.25), high = l.thick * born * Math.max(0.05, 1 - smooth(0.62, 1.02, t));
    const corner = (a: number, b: number) => {
      const q = path(t, a * half), out = v3(q.x, Math.max(0, q.y - MID) * 1.1, q.z - DEEP).normalize(), up = out.addScaledVector(along, -out.dot(along)).normalize(), across = new Vector3().crossVectors(up, along);
      return [q.addScaledVector(up, b * high), b < 0 ? up.clone().negate() : up.clone().addScaledVector(across, a * (l.size === "wide" ? 0.5 : 0.66)).normalize()] as const;
    };
    return { t, along, half, corner };
  });
}

type Shoot = { from: Vector3; tip: Vector3; /** Knick: So weit weicht die Mitte aus */ bend: Vector3; width: number; thick: number; size: Size; steps: number; id: number };
/** Abstehende Strähne: Sie kommt flach aus dem Haar, richtet sich auf und biegt sich zur Spitze */
function shoot(net: Net, { from, tip, bend, width, thick, size, steps, id }: Shoot): void {
  const lift = from.clone().lerp(tip, 0.3).add(bend), knee = from.clone().lerp(tip, 0.72).addScaledVector(bend, 0.9);
  const at = (t: number): Vector3 => { const s = 1 - t; return from.clone().multiplyScalar(s ** 3).addScaledVector(lift, 3 * s * s * t).addScaledVector(knee, 3 * s * t * t).addScaledVector(tip, t ** 3); };
  const across = bend.clone().cross(tip.clone().sub(from)).normalize();
  strand(net, { ring: RINGS[size], steps, length: from.distanceTo(tip) * 1.2, id, open: size === "fine", paint: net.paint }, (k) => {
    const t = k / steps, along = at(Math.min(1, t + 0.01)).sub(at(Math.max(0, t - 0.01))).normalize(), wide = across.clone().addScaledVector(along, -across.dot(along)).normalize(), up = new Vector3().crossVectors(along, wide);
    const body = mix(0.55, 1, smooth(0, 0.3, t)) * Math.max(0.012, 1 - smooth(0.32, 1.03, t) ** 1.15), half = width * 0.5 * body, high = thick * body, c = at(t);
    return { t, along, half, corner: (a: number, b: number) => [c.clone().addScaledVector(wide, a * half).addScaledVector(up, b * high), up.clone().multiplyScalar(b === 0 ? 0 : Math.sign(b) * (1 - 0.4 * Math.abs(a))).addScaledVector(wide, a * 0.8).normalize()] as const };
  });
}

type Hand = { add(l: Omit<Lock, "id" | "kick" | "sway" | "start" | "slim"> & Partial<Lock>): void; stick(s: Omit<Shoot, "id">): void; between(a: number, b: number): number };
/** Eine Stufe des Schnitts: Anzahl rundum, vorderster Winkel, wie tief sie an der Seite und im Nacken reicht */
type Tier = { count: number; from: number; low: (near: number) => number; layer: number; width: number; kick: number };
const TIERS: readonly Tier[] = [
  { count: 17, from: 1.98, low: (n) => mix(1.334, 1.3005, smooth(2.0, 2.75, n)), layer: -0.001, width: 0.031, kick: 0 },
  { count: 17, from: 1.8, low: (n) => mix(1.35, 1.318, smooth(1.85, 2.8, n)), layer: 0.0015, width: 0.035, kick: 0.0015 },
  { count: 21, from: 1.16, low: (n) => (n < 1.86 ? 1.3665 : mix(1.362, 1.3435, smooth(1.86, 2.7, n))), layer: 0.004, width: 0.036, kick: 0.003 },
  { count: 19, from: 1.02, low: (n) => mix(1.392, 1.378, smooth(1.6, 2.8, n)), layer: 0.0068, width: 0.038, kick: 0.003 },
];
/** Seite und Hinterkopf in vier Stufen, die unterste liegt im Nacken an */
function crop(hand: Hand): void {
  const { add, between } = hand, LOW = 30;
  for (let i = 0; i < LOW; i++) { const a = 0.86 + ((i + 0.5) / LOW) * 2 * (Math.PI - 0.86), near = Math.min(a, 2 * Math.PI - a); add({ root: a, fall: a, to: near < 1.95 ? 1.374 : mix(1.345, 1.303, smooth(1.95, 2.7, near)) + (i % 3) * 0.003, width: 0.038, thick: 0.0035, layer: -0.003, steps: 9, size: "under", slim: 0.72 }); }
  for (const { count, from, low, layer, width, kick } of TIERS) for (let i = 0; i < count; i++) {
    const a = from + ((i + between(0.32, 0.68)) / count) * 2 * (Math.PI - from), near = Math.min(a, 2 * Math.PI - a), ends = low(near), lean = between(-0.05, 0.07), to = ends + between(-0.0045, 0.0045);
    add({ root: a - 0.12, fall: a + lean, to, width: width * between(0.84, 1.12), thick: 0.0058, layer: layer + (i % 2) * 0.0012, kick: kick * between(0.3, 1.3), steps: 14, size: "wide", slim: from > 1.7 ? 0.68 : 0.56, sway: between(-0.015, 0.015) });
    for (let k = 0; k < 2; k++) { const o = between(-0.12, 0.12); add({ root: a - 0.12 + o, fall: a + lean + o, to: to + between(-0.006, 0.012), width: between(0.007, 0.0125), thick: 0.0042, layer: layer + between(0.0022, 0.0042), kick: kick * between(0.4, 1.8), steps: 10, size: "mid", start: between(0.08, 0.45), sway: between(-0.02, 0.02) }); }
    if (i % 4 === 1) add({ root: a, fall: a + between(-0.05, 0.12), to: to - between(0, 0.005), width: 0.0012, thick: 0.0008, layer: layer + 0.0045, kick: kick + 0.002, steps: 9, size: "fine", sway: 0.03 });
  }
  // Vor dem Ohr ein kurzes, spitzes Stück
  for (const s of [-1, 1]) for (const [at, to, w] of [[1.17, 1.3475, 0.017], [1.08, 1.362, 0.015], [1.27, 1.358, 0.014]] as const) add({ root: s * (at - 0.1), fall: s * at, to, width: w, thick: 0.0045, layer: 0.0012, steps: 13, size: "mid", slim: 0.66 });
}
/** Nackenhaar: kurz, fein und dicht, so läuft der Schnitt weich aus */
function nape({ add, between }: Hand): void {
  const FINE = 34;
  for (let i = 0; i < FINE; i++) { const a = 1.92 + ((i + between(0.2, 0.8)) / FINE) * 2 * (Math.PI - 1.92), near = Math.min(a, 2 * Math.PI - a); add({ root: a, fall: a + between(-0.05, 0.05), to: mix(1.3365, 1.2945, smooth(1.95, 2.75, near)) + between(-0.002, 0.007), width: between(0.008, 0.0135), thick: 0.0024, layer: -0.0025, start: 0.62, steps: 7, size: "mid", slim: 0.5 }); }
}
/** Pony, Büschel für Büschel: wohin die Spitze zeigt, wie tief sie reicht, wie breit das Büschel ist. Ungleich, weil selbst geschnitten */
const FRINGE = [[-0.86, 1.387, 0.024], [-0.7, 1.399, 0.03], [-0.55, 1.412, 0.021], [-0.41, 1.4005, 0.033], [-0.25, 1.4165, 0.024], [-0.12, 1.4035, 0.034], [0.05, 1.4125, 0.02], [0.17, 1.3985, 0.035], [0.35, 1.411, 0.026], [0.47, 1.399, 0.031], [0.62, 1.407, 0.022], [0.75, 1.3945, 0.03], [0.93, 1.384, 0.024]] as const;
function fringe({ add, between }: Hand): void {
  FRINGE.forEach(([at, to, width], i) => {
    // Vom Wirbel nach vorn gekämmt, zur Stirn hin nach einer Seite
    const root = at - 0.3 + 0.12 * at, fall = at + 0.03;
    add({ root, fall: at - 0.02, to: to + 0.014, width: 0.038, thick: 0.0038, layer: -0.0018, steps: 9, size: "under" });
    add({ root, fall, to, width, thick: 0.0072, layer: i % 2 ? 0.0042 : 0.0012, kick: between(0.002, 0.0065), steps: 14, size: "wide", slim: 0.6 });
    for (let k = 0; k < 2; k++) { const o = between(-0.09, 0.09); add({ root: root + o, fall: fall + o, to: to + between(-0.004, 0.012), width: between(0.006, 0.011), thick: 0.0044, layer: between(0.003, 0.0058), kick: between(0.002, 0.008), steps: 11, size: "mid", start: between(0.08, 0.4) }); }
  });
  for (const [root, fall, to] of [[-0.35, 0.02, 1.4045], [0.12, 0.44, 1.401], [-0.8, -0.46, 1.409], [0.3, 0.66, 1.4]] as const) add({ root, fall, to, width: 0.0013, thick: 0.0008, layer: 0.0065, kick: 0.007, steps: 12, size: "fine", sway: 0.03 });
}
/** Oberkopf: kurze Strähnen liegen quer über den Bahnen und nehmen der Kuppel die Glätte */
function crown({ add, between }: Hand): void {
  const COUNT = 26;
  for (let i = 0; i < COUNT; i++) { const a = ((i + between(0.2, 0.8)) / COUNT) * 2 * Math.PI, wide = i % 3 === 0; add({ root: a - 0.34, fall: a, to: between(1.415, 1.452), width: wide ? between(0.02, 0.028) : between(0.009, 0.014), thick: 0.0052, layer: between(0.005, 0.008), kick: between(0, 0.004), steps: wide ? 12 : 10, size: wide ? "wide" : "mid", start: between(0.02, 0.1), slim: 0.5 }); }
}
/** Büschel am Wirbel, in Millimetern: Wurzel neben dem Wirbel (seitlich, vor), Spitze gegenüber dem Wirbel, Breite, Dicke, wie hoch sich der Bogen hebt */
const TUFT = [[0, 0, -40, 30, -14, 15, 8.5, 11], [-4, 9, -40, 20, 6, 12, 7, 11], [5, -8, -20, 32.5, -27, 12, 7, 7], [-9, -4, -45, 11, -29, 11, 6, 11], [8, 5, -12, 33.8, -8, 10, 6.5, 4]] as const;
function whorl({ stick, between }: Hand): void {
  const at = onDome(POLE, 0);
  for (const [side, fore, x, y, z, width, thick, arch] of TUFT) {
    const rise = v3(0.002, arch * 0.001, -0.001), from = onDome(POLE.clone().add(v3(side, 0, fore).multiplyScalar(0.0095)).normalize(), -0.002), tip = at.clone().add(v3(x, y, z).multiplyScalar(0.001));
    stick({ from, tip, bend: rise, width: width * 0.001, thick: thick * 0.0005, size: "blade", steps: 11 });
    stick({ from, tip: from.clone().lerp(tip, between(0.7, 0.88)).add(v3(-0.004, between(-0.003, 0.004), between(-0.009, 0.009))), bend: rise.clone().multiplyScalar(1.25), width: width * 0.0005, thick: thick * 0.0003, size: "blade", steps: 9 });
  }
  for (const [x, y, z] of [[-32, 28, -14], [-16, 30, -28], [-46, 13, -20]] as const) stick({ from: at, tip: at.clone().add(v3(x, y, z).multiplyScalar(0.001)), bend: v3(0.002, 0.01, -0.001), width: 0.0013, thick: 0.0009, size: "fine", steps: 8 });
}
/** Alles sitzt am Kopf: kurz genug, dass es nicht schwingt */
export function buildHair(paint: RGB, head: number): FreshPart {
  const net = new Net("haar", paint), next = rng(41), hand: Hand = { add: (l) => grow(net, { kick: 0, sway: 0, start: 0, slim: 0.45, ...l, id: next() }), stick: (s) => shoot(net, { ...s, id: next() }), between: (a, b) => a + (b - a) * next() };
  crop(hand); nape(hand); crown(hand); fringe(hand); whorl(hand);
  return net.part([], () => [[head, 1]]);
}
