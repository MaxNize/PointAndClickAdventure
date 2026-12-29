// Honors Haar: kurz, mit Wasser gekämmt und zu Hause geschnitten. Es liegt in Büscheln: Jedes hat eine breite Strähne, dazu schmale, die zu derselben
// Spitze laufen, seine eigene Länge und einen leichten Bogen. Einzelne Spitzen haben sich gelöst. Der Pony fällt in drei ungleichen Gruppen, am
// Wirbel steht ein Büschel, das sich nicht legen lässt und im Bogen kippt.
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

type Size = "wide" | "under" | "mid" | "blade" | "tail" | "fine";
type Lock = {
  root: number; fall: number; to: number; width: number; thick: number; layer: number; /** hebt die Spitze ab */ kick: number; sway: number; start: number; steps: number; size: Size; id: number;
  /** ab hier läuft die Strähne spitz zu */ slim: number; /** Bogen der Spitze zur Seite, im Bogenmaß um den Kopf */ bow: number; /** 0 folgt dem Schädel in den Nacken, 1 fällt senkrecht */ hang: number;
  /** Höhe der flachen Welle, die jede Strähne anders legt */ wave: number; /** Neigung der Faser: So sitzt der Glanz je Strähne an anderer Stelle */ glint: number;
};
const RINGS: Readonly<Record<Size, Ring>> = {
  // Breite Bahnen tragen Rinnen, damit sie aus einzelnen Strähnen bestehen statt aus Blech
  wide: [[-1, 0], [-0.82, 0.62], [-0.52, 0.92], [-0.3, 0.68], [-0.02, 1], [0.24, 0.72], [0.5, 0.94], [0.82, 0.55], [1, 0], [0, -0.3]], under: [[-1, 0], [-0.45, 0.85], [0.45, 0.85], [1, 0], [0, -0.3]], mid: [[-1, 0], [-0.5, 0.75], [0.1, 1], [0.6, 0.7], [1, 0], [0, -0.4]],
  blade: [[-1, 0], [-0.55, 0.78], [-0.1, 0.62], [0.35, 1], [1, 0], [0.4, -0.7], [-0.4, -0.75]], tail: [[-1, 0], [0, 1], [1, 0], [0, -1]], fine: THREAD,
};
/** Wie weit die Strähne über die Kuppel läuft, und welcher Anteil ihrer Länge das ist */
function laid(l: Lock): { end: number; cut: number } {
  let end = 1;
  if (l.to > MID) { let low = 0.2, high = 1; for (let i = 0; i < 20; i++) { end = (low + high) / 2; if (onDome(swept(l.fall, end), 0).y > l.to) low = end; else high = end; } }
  const over = HIGH * POLE.angleTo(v3(Math.sin(l.fall), 0, Math.cos(l.fall))) * (end - l.start);
  return { end, cut: over / (over + Math.max(0, MID - l.to)) };
}
function pathOf(l: Lock): (t: number, off?: number) => Vector3 {
  const { end, cut } = laid(l), phase = l.id * 7.3;
  return (t, off = 0) => {
    const turn = mix(l.root, l.fall, smooth(0.05, 0.85, t)) + l.sway * Math.sin(t * 5 + l.id * 6) + l.bow * smooth(0.35, 1, t) ** 1.6 + off / 0.115;
    // An der Wurzel hebt sich das Haar vom Kopf, dann legt es sich
    const out = 0.002 + l.layer * smooth(0, 0.2, t) + 0.0035 * Math.exp(-(((mix(l.start, 1, t) - 0.3) / 0.2) ** 2)) + l.wave * Math.sin(t * 8.5 + phase) * smooth(0.08, 0.3, t) * smooth(1, 0.8, t) + l.kick * smooth(0.5, 1, t) ** 1.8;
    if (t <= cut) return onDome(swept(turn, mix(l.start, end, t / cut)), out);
    const y = mix(MID, l.to, clamp((t - cut) / (1 - cut))), r = mix(shell(turn, y), shell(turn, MID), l.hang) + out;
    return v3(Math.sin(turn) * r, y, Math.cos(turn) * r + DEEP);
  };
}
/** Vor `ROOT` und nach `TIP` zeigt auch die Unterseite nach außen. Beim Kürzen rücken Ober- und Unterseite an den Enden zusammen, dazwischen entstünden schwarze Punkte */
const ROOT = 0.2, TIP = 0.6;
/** Anliegende Strähne: schmal am Wirbel, breit in der Mitte, spitz am Ende */
function grow(net: Net, l: Lock): void {
  const path = pathOf(l);
  strand(net, { ring: RINGS[l.size], steps: l.steps, length: 0.17, id: l.id, open: l.size === "fine", paint: net.paint }, (k) => {
    const t = k / l.steps, along = path(Math.min(1, t + 0.012)).sub(path(Math.max(0, t - 0.012))).normalize(), born = 0.4 + 0.6 * smooth(0, 0.45, t);
    const half = l.width * 0.5 * born * Math.max(0.014, 1 - smooth(l.slim, 1.02, t) ** 1.25), high = l.thick * born * Math.max(0.05, 1 - smooth(0.62, 1.02, t));
    const upAt = (q: Vector3): Vector3 => { const out = v3(q.x, Math.max(0, q.y - MID) * 1.1, q.z - DEEP).normalize(); return out.addScaledVector(along, -out.dot(along)).normalize(); };
    const corner = (a: number, b: number) => {
      const q = path(t, a * half), up = upAt(q), across = new Vector3().crossVectors(up, along);
      return [q.addScaledVector(up, b * high), b < 0 ? up.clone().multiplyScalar(t > TIP || t < ROOT ? 1 : -1) : up.clone().addScaledVector(across, a * (0.4 + (l.size === "wide" ? 0.85 : 0.6) * a * a)).normalize()] as const;
    };
    return { t, along: along.clone().addScaledVector(upAt(path(t)), l.glint).normalize(), half, corner };
  });
}

type Shoot = { /** vier Stützpunkte des Bogens, von der Wurzel zur Spitze */ curve: readonly [Vector3, Vector3, Vector3, Vector3]; width: number; thick: number; size: Size; steps: number; id: number };
/** Abstehende Strähne entlang eines Bogens: Sie kommt aus dem Haar, richtet sich auf und kippt */
function shoot(net: Net, { curve: [a, b, c, d], width, thick, size, steps, id }: Shoot): void {
  const at = (t: number): Vector3 => { const s = 1 - t; return a.clone().multiplyScalar(s ** 3).addScaledVector(b, 3 * s * s * t).addScaledVector(c, 3 * s * t * t).addScaledVector(d, t ** 3); };
  const across = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
  strand(net, { ring: RINGS[size], steps, length: a.distanceTo(d) * 1.4, id, open: size === "fine", paint: net.paint }, (k) => {
    const t = k / steps, along = at(Math.min(1, t + 0.01)).sub(at(Math.max(0, t - 0.01))).normalize(), wide = across.clone().addScaledVector(along, -across.dot(along)).normalize(), up = new Vector3().crossVectors(along, wide);
    const body = mix(0.6, 1, smooth(0, 0.3, t)) * Math.max(0.012, 1 - smooth(0.36, 1.02, t) ** 1.2), half = width * 0.5 * body, high = thick * body, q = at(t);
    return { t, along, half, corner: (x: number, y: number) => [q.clone().addScaledVector(wide, x * half).addScaledVector(up, y * high), up.clone().multiplyScalar(y === 0 ? 0 : Math.sign(y) * (1 - 0.4 * Math.abs(x))).addScaledVector(wide, x * 0.8).normalize()] as const };
  });
}

type Free = "id" | "kick" | "sway" | "start" | "slim" | "bow" | "hang" | "wave" | "glint";
type Hand = { add(l: Omit<Lock, Free> & Partial<Lock>): void; stick(s: Omit<Shoot, "id">): void; between(a: number, b: number): number };
/** Ein Büschel: wo es wurzelt, wohin seine Spitze zeigt und wie tief sie reicht */
type Tuft = { root: number; fall: number; to: number; width: number; layer: number; kick: number; bow: number; hang: number; /** schmale Strähnen, die mitlaufen */ mates: number; slim?: number };
/** Breite Strähne, darauf schmale, die zur selben Spitze laufen. Alle teilen Bogen und Fall, der Glanz sitzt auf jeder anders */
function tuft({ add, between }: Hand, { root, fall, to, width, layer, kick, bow, hang, mates, slim = 0.5 }: Tuft): void {
  add({ root, fall, to, width, thick: 0.0062, layer, kick, bow, hang, slim, steps: 15, size: "wide", sway: between(-0.015, 0.015), wave: between(0.0008, 0.0022), glint: between(-0.2, 0.2) });
  for (let k = 0; k < mates; k++) {
    const o = (k % 2 ? 1 : -1) * between(0.35, 0.95) * (width / 0.23);
    add({ root: root + o * 1.15, fall: fall + o * 0.62, to: to + between(0.001, 0.016), width: between(0.0075, 0.0135), thick: 0.0044, layer: layer + between(0.002, 0.0042), kick: kick * between(0.5, 1.5) + 0.0008, bow: bow * between(0.7, 1.3), hang, slim: 0.42, steps: 12, size: "mid", start: between(0.06, 0.4), sway: between(-0.02, 0.02), wave: between(0.0006, 0.002), glint: between(-0.26, 0.26) });
  }
}
/** Eine Stufe des Schnitts: Anzahl rundum, vorderster Winkel, wie tief sie an der Seite und im Nacken reicht, wie ungleich sie geschnitten ist */
type Tier = { count: number; from: number; low: (near: number) => number; uneven: number; layer: number; width: number; kick: number; hang: number };
const TIERS: readonly Tier[] = [
  { count: 13, from: 1.98, low: (n) => mix(1.331, 1.296, smooth(2.0, 2.75, n)), uneven: 0.005, layer: -0.001, width: 0.037, kick: 0.003, hang: 0.08 },
  { count: 13, from: 1.8, low: (n) => mix(1.349, 1.3165, smooth(1.85, 2.8, n)), uneven: 0.007, layer: 0.0012, width: 0.042, kick: 0.004, hang: 0.24 },
  { count: 15, from: 1.14, low: (n) => (n < 1.86 ? 1.3655 : mix(1.361, 1.341, smooth(1.86, 2.7, n))), uneven: 0.0085, layer: 0.0036, width: 0.043, kick: 0.0055, hang: 0.4 },
  { count: 12, from: 1.02, low: (n) => mix(1.397, 1.378, smooth(1.6, 2.8, n)), uneven: 0.011, layer: 0.0062, width: 0.044, kick: 0.005, hang: 0.4 },
];
/** Seite und Hinterkopf in vier Stufen, die unterste liegt im Nacken an */
function crop(hand: Hand): void {
  const { add, between } = hand, LOW = 26;
  for (let i = 0; i < LOW; i++) { const a = 0.86 + ((i + 0.5) / LOW) * 2 * (Math.PI - 0.86), near = Math.min(a, 2 * Math.PI - a); add({ root: a, fall: a, to: near < 1.95 ? 1.374 : mix(1.345, 1.303, smooth(1.95, 2.7, near)) + (i % 3) * 0.003, width: 0.043, thick: 0.0035, layer: -0.003, steps: 9, size: "under", slim: 0.72 }); }
  for (const { count, from, low, uneven, layer, width, kick, hang } of TIERS) for (let i = 0; i < count; i++) {
    const a = from + ((i + between(0.3, 0.7)) / count) * 2 * (Math.PI - from), near = Math.min(a, 2 * Math.PI - a), lean = between(-0.07, 0.1);
    tuft(hand, { root: a - 0.14, fall: a + lean, to: low(near) + between(-uneven, uneven), width: width * between(0.8, 1.15), layer: layer + (i % 2) * 0.0016 + between(-0.0004, 0.0008), kick: kick * between(0.15, 1.6), bow: between(-0.11, 0.13), hang: hang * between(0.7, 1.2), mates: from > 1.7 ? 2 : 3, slim: between(0.46, 0.62) });
  }
  // Vor dem Ohr ein kurzes, spitzes Stück
  for (const s of [-1, 1]) for (const [at, to, w] of [[1.17, 1.3465, 0.017], [1.07, 1.363, 0.015], [1.28, 1.359, 0.014]] as const) add({ root: s * (at - 0.1), fall: s * at, to, width: w, thick: 0.0045, layer: 0.0012, steps: 13, size: "mid", slim: 0.6, bow: -0.03 * s, glint: between(-0.2, 0.2) });
}
/** Nackenhaar: kurz und fein. Die Spitzen stehen ein wenig ab, so läuft der Schnitt weich aus und fängt von hinten Licht */
function nape({ add, between }: Hand): void {
  const FINE = 26;
  for (let i = 0; i < FINE; i++) { const a = 1.95 + ((i + between(0.2, 0.8)) / FINE) * 2 * (Math.PI - 1.95), near = Math.min(a, 2 * Math.PI - a); add({ root: a, fall: a + between(-0.06, 0.06), to: mix(1.3345, 1.29, smooth(1.95, 2.75, near)) + between(-0.003, 0.009), width: between(0.009, 0.015), thick: 0.0026, layer: -0.0022, kick: between(0.001, 0.0045), bow: between(-0.05, 0.05), start: 0.6, steps: 8, size: "mid", slim: 0.46, glint: between(-0.1, 0.35) }); }
}
/** Pony in drei Gruppen, je Büschel: Abstand zur Spitze der Gruppe, wie tief es reicht, Breite. Ungleich, weil selbst geschnitten */
type Swoop = { at: number; /** so weit weht die Gruppe zur Seite */ lean: number; tufts: readonly (readonly [off: number, to: number, width: number])[] };
const FRINGE: readonly Swoop[] = [
  { at: -0.62, lean: -0.1, tufts: [[-0.27, 1.383, 0.026], [-0.13, 1.3965, 0.026], [-0.01, 1.379, 0.038], [0.1, 1.4, 0.03], [0.2, 1.4155, 0.026]] },
  { at: 0.12, lean: 0.24, tufts: [[-0.33, 1.4165, 0.028], [-0.21, 1.409, 0.032], [-0.08, 1.3955, 0.037], [0.045, 1.3765, 0.04], [0.15, 1.403, 0.024]] },
  { at: 0.72, lean: 0.14, tufts: [[-0.25, 1.4155, 0.026], [-0.13, 1.4, 0.031], [0, 1.3785, 0.038], [0.11, 1.395, 0.025], [0.22, 1.376, 0.027]] },
];
function fringe(hand: Hand): void {
  const { add, between } = hand;
  for (let i = 0; i < 13; i++) { const at = -0.9 + (i / 12) * 1.8; add({ root: at - 0.28, fall: at, to: 1.4185 - 0.02 * at * at + between(-0.0075, 0.0055), width: between(0.03, 0.046), thick: 0.0038, layer: -0.0018, steps: 9, size: "under", slim: 0.76 }); }
  for (const { at, lean, tufts } of FRINGE) tufts.forEach(([off, to, width], i) => {
    // Vom Wirbel nach vorn gekämmt, zur Stirn hin fallen die Spitzen einer Gruppe zusammen
    const fall = at + off, root = at - 0.3 + off * 1.35 + 0.1 * at;
    tuft(hand, { root, fall: fall - lean * 0.45, to, width, layer: i % 2 ? 0.0046 : 0.0014, kick: between(0.002, 0.0075), bow: lean * between(0.75, 1.15), hang: 0, mates: 2, slim: 0.54 });
  });
  // Einzelne gelöste Strähnen kreuzen die Lücken
  for (const [root, fall, to, bow] of [[-0.62, -0.36, 1.402, 0.12], [0.1, 0.33, 1.396, 0.14]] as const) add({ root, fall, to, width: 0.0072, thick: 0.0036, layer: 0.0066, kick: 0.007, bow, steps: 14, size: "mid", slim: 0.4, glint: between(-0.15, 0.15) });
  for (const [root, fall, to] of [[-0.35, 0.02, 1.4045], [0.3, 0.6, 1.4]] as const) add({ root, fall, to, width: 0.0014, thick: 0.0009, layer: 0.0065, kick: 0.008, steps: 12, size: "fine", sway: 0.03 });
}
/** Oberkopf: kurze Strähnen liegen quer über den Büscheln und nehmen der Kuppel die Glätte */
function crown({ add, between }: Hand): void {
  const COUNT = 20;
  for (let i = 0; i < COUNT; i++) { const a = ((i + between(0.2, 0.8)) / COUNT) * 2 * Math.PI, wide = i % 3 === 0; add({ root: a - 0.34, fall: a, to: between(1.412, 1.455), width: wide ? between(0.021, 0.029) : between(0.0095, 0.015), thick: 0.0054, layer: between(0.005, 0.0085), kick: between(0.0025, 0.0055), bow: between(-0.12, 0.16), wave: between(0.0004, 0.0018), glint: between(-0.24, 0.24), steps: 12, size: wide ? "wide" : "mid", start: between(0.02, 0.1), slim: 0.46 }); }
}
/** Lose Spitzen, die den Umriss brechen: Winkel, Höhe der Spitze, wie weit sie absteht, Breite, Bogen */
const LOOSE = [[-0.95, 1.399, 13, 11, 0.1], [-1.5, 1.425, 9, 9, -0.12], [-1.72, 1.372, 12, 12, 0.14], [-2.15, 1.408, 10, 10, 0.1], [-2.45, 1.343, 12, 12, -0.12], [-2.9, 1.37, 11, 11, 0.12], [2.98, 1.424, 9, 10, 0.12], [2.7, 1.334, 13, 12, 0.1], [2.3, 1.394, 11, 11, -0.12], [1.86, 1.353, 12, 11, 0.12], [1.5, 1.418, 10, 10, 0.12], [1.02, 1.392, 12, 10, -0.08], [0.6, 1.452, 7, 9, 0.16], [-0.3, 1.458, 1, 9, 0.2]] as const;
function loose({ add, between }: Hand): void {
  for (const [at, to, kick, width, bow] of LOOSE) {
    add({ root: at - 0.2, fall: at, to, width: width * 0.001, thick: 0.0042, layer: 0.0066, kick: kick * 0.001, bow, hang: 0.45, steps: 14, size: "blade", start: between(0.12, 0.3), slim: 0.36, glint: between(-0.15, 0.15) });
    add({ root: at - 0.14, fall: at + 0.03, to: to + 0.007, width: width * 0.0006, thick: 0.0032, layer: 0.0072, kick: kick * 0.0007, bow: bow * 1.7, hang: 0.45, steps: 12, size: "mid", start: between(0.2, 0.4), slim: 0.36, glint: between(-0.15, 0.15) });
  }
}
/** Büschel am Wirbel: ein Bündel, das sich erst an der Spitze teilt. Je Strähne in Millimetern: seitlich und unter der Mitte, Anteil der Länge, Drehung der Spitze, Breite, Dicke */
const WHORL = [[0, 0, 1, 0, 17, 10], [5.5, -1.5, 0.94, 0.15, 14, 10], [-5.5, -1.5, 0.9, -0.17, 14, 10], [1, -4, 0.84, 0.04, 17, 13], [9.5, -4, 0.78, 0.3, 11, 9], [-9.5, -4, 0.74, -0.32, 11, 9], [-2, 1.6, 0.96, -0.07, 6, 4], [4, 1, 1.04, 0.09, 5.5, 4]] as const;
function whorl({ stick, between }: Hand): void {
  const lean = v3(-0.72, 0, -0.694), up = v3(0, 1, 0), cross = up.clone().cross(lean), at = onDome(POLE, 0), way = (turn: number): Vector3 => lean.clone().multiplyScalar(Math.cos(turn)).addScaledVector(cross, Math.sin(turn));
  /** Bogen: Er liegt erst vor dem Wirbel im Haar, richtet sich dort auf und kippt nach hinten zur Seite */
  const arc = (side: number, deep: number, long: number, turn: number): readonly [Vector3, Vector3, Vector3, Vector3] => {
    const mid = at.clone().addScaledVector(cross, side * 0.001).addScaledVector(up, deep * 0.001), tip = way(turn);
    return [onDome(mid.clone().addScaledVector(lean, -0.024).sub(v3(0, MID, DEEP)).normalize(), -0.002 + deep * 0.0004), mid.clone().addScaledVector(lean, -0.009).addScaledVector(up, 0.019), mid.clone().addScaledVector(tip, 0.007 * long).addScaledVector(up, 0.046 * long), mid.clone().addScaledVector(tip, 0.037 * long).addScaledVector(up, 0.02 * long)];
  };
  for (const [side, deep, long, turn, width, thick] of WHORL) stick({ curve: arc(side, deep, long, turn), width: width * 0.001, thick: thick * 0.0005, size: "blade", steps: 14 });
  for (const turn of [-0.3, 0.3]) stick({ curve: arc(turn * 12, 0.5, between(1, 1.08), turn), width: 0.0015, thick: 0.0009, size: "tail", steps: 9 });
}
/** Alles sitzt am Kopf: kurz genug, dass es nicht schwingt */
export function buildHair(paint: RGB, head: number): FreshPart {
  const net = new Net("haar", paint), next = rng(41), hand: Hand = { add: (l) => grow(net, { kick: 0, sway: 0, start: 0, slim: 0.45, bow: 0, hang: 0, wave: 0, glint: 0, ...l, id: next() }), stick: (s) => shoot(net, { ...s, id: next() }), between: (a, b) => a + (b - a) * next() };
  crop(hand); nape(hand); crown(hand); fringe(hand); loose(hand); whorl(hand);
  return net.part([], () => [[head, 1]]);
}
