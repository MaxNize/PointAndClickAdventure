// Fabulas Haar: Alles entspringt am Dutt. Von dort fallen Strähnen nach vorn in den Pony, an den Schläfen vor das Ohr und hinten bis in
// den Nacken, wo sich die Spitzen einrollen. Der Dutt ist aus drei Strängen gewickelt, einzelne Haare stehen daraus hervor.
import { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { rng } from "../kit/figur/random.ts";
import { strand, THREAD, type Ring } from "../kit/figur/strands.ts";
import { clamp, keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";

const TOP = 1.4905, MID = 1.375, HIGH = TOP - MID;
/** Hülle unter der Schläfe: Seite, hinten, vorn */
const side = keyed([[1.25, 0.099], [1.285, 0.1125], [1.32, 0.1225], [MID, 0.1275]]), back = keyed([[1.25, 0.088], [1.285, 0.108], [1.32, 0.1195], [MID, 0.1235]]), front = keyed([[1.25, 0.09], [1.3, 0.1], [MID, 0.107]]);
/** Mitte des Dutts und die Richtung, aus der alle Strähnen kommen */
export const BUN = v3(0, 1.5095, -0.05), RADIUS = 0.0305;
const POLE = v3(0, 1, -0.42).normalize();
const shell = (turn: number, y: number): number => { const s = Math.sin(turn), c = Math.cos(turn); return 1 / Math.hypot(s / side(y), c / (c > 0 ? front(y) : back(y))); };
/** Punkt auf der Kuppel in Richtung `d` von der Kopfmitte, `out` Meter darüber */
function onDome(d: Vector3, out: number): Vector3 {
  const r = 1 / Math.hypot(d.x / side(MID), d.y / HIGH, d.z / (d.z > 0 ? front(MID) : back(MID)));
  return v3(0, MID, 0).addScaledVector(d, r + out);
}
/** Weg vom Dutt (0) bis auf Schläfenhöhe (1) in Richtung `turn` */
function swept(turn: number, k: number): Vector3 {
  const goal = v3(Math.sin(turn), 0, Math.cos(turn)), whole = POLE.angleTo(goal), s = Math.sin(whole);
  return POLE.clone().multiplyScalar(Math.sin((1 - k) * whole) / s).addScaledVector(goal, Math.sin(k * whole) / s).normalize();
}

type Size = "wide" | "under" | "mid" | "fine";
type Lock = { root: number; fall: number; to: number; width: number; thick: number; layer: number; lift: number; curl: number; sway: number; start: number; steps: number; size: Size; id: number };
const RINGS: Readonly<Record<Size, Ring>> = {
  wide: [[-1, 0], [-0.8, 0.56], [-0.46, 0.9], [-0.24, 0.78], [0.06, 1], [0.36, 0.8], [0.6, 0.88], [0.86, 0.5], [1, 0], [0, -0.3]], under: [[-1, 0], [-0.45, 0.85], [0.45, 0.85], [1, 0], [0, -0.3]], mid: [[-1, 0], [-0.5, 0.75], [0.1, 1], [0.6, 0.7], [1, 0], [0, -0.4]], fine: THREAD,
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
    const main = mix(l.root, l.fall, smooth(0.05, 0.8, t)) + l.sway * Math.sin(t * 5.2 + l.id * 6), turn = main + off / 0.118, ease = smooth(0, 0.2, t);
    const out = 0.0035 + l.layer * ease + l.lift * Math.sin(Math.PI * Math.min(1, t * 1.05)) - l.curl * smooth(0.62, 1, t) ** 1.6;
    if (t <= cut) return onDome(swept(turn, mix(l.start, end, t / cut)), out);
    const y = mix(MID, l.to, clamp((t - cut) / (1 - cut))), r = shell(turn, y) + out;
    return v3(Math.sin(turn) * r, y, Math.cos(turn) * r);
  };
}
function grow(net: Net, l: Lock): void {
  const path = pathOf(l), from = l.size === "wide" ? (l.to > MID ? 0.8 : 0.68) : 0.5;
  strand(net, { ring: RINGS[l.size], steps: l.steps, length: 0.2, id: l.id, open: l.size === "fine", paint: net.paint }, (k) => {
    const t = k / l.steps, along = path(Math.min(1, t + 0.012)).sub(path(Math.max(0, t - 0.012))).normalize(), born = 0.42 + 0.58 * smooth(0, 0.45, t);
    const half = l.width * 0.5 * born * Math.max(0.014, 1 - (l.to > MID && l.size !== "fine" ? 0.62 : 1) * smooth(from, 1.02, t) ** 1.4), high = l.thick * born * Math.max(0.05, 1 - smooth(0.7, 1.02, t));
    const corner = (a: number, b: number) => {
      const q = path(t, a * half), out = v3(q.x, Math.max(0, q.y - MID) * 1.1, q.z).normalize(), up = out.addScaledVector(along, -out.dot(along)).normalize(), across = new Vector3().crossVectors(up, along);
      return [q.addScaledVector(up, b * high), b < 0 ? up.clone().negate() : up.clone().addScaledVector(across, a * (l.size === "wide" ? 0.46 : 0.62)).normalize()] as const;
    };
    return { t, along, half, corner };
  });
}

type Hand = { add(l: Omit<Lock, "id" | "lift" | "curl" | "sway" | "start"> & Partial<Lock>): void; between(a: number, b: number): number };
/** Bis hier reicht der Pony, bis zum zweiten Winkel die Strähnen vor dem Ohr */
const FACE = 0.8, EAR = 1.3;
/** Büschel hinten und an der Seite: eine Lage darunter, breite Bahnen, Strähnen, wenige einzelne Haare */
function mane({ add, between }: Hand): void {
  const LOW = 34, BACK = 17;
  for (let i = 0; i < LOW; i++) { const a = FACE + ((i + 0.5) / LOW) * 2 * (Math.PI - FACE); add({ root: a, fall: a, to: 1.292 + (i % 3) * 0.006, width: 0.038, thick: 0.004, layer: -0.004, steps: 11, size: "under" }); }
  for (let i = 0; i < BACK; i++) {
    const x = (i + 0.5) / BACK, a = EAR + x * 2 * (Math.PI - EAR), mid = 1 - Math.abs(x - 0.5) * 2, to = mix(1.301, 1.279, smooth(0.1, 0.9, mid)) + between(-0.006, 0.007), curl = between(0.004, 0.015);
    add({ root: a, fall: a + between(-0.03, 0.03), to, width: 0.046, thick: 0.0066, layer: i % 2 ? 0.0022 : -0.0004, curl, steps: 17, size: "wide", sway: between(-0.012, 0.012) });
    for (let k = 0; k < 2; k++) { const o = between(-0.13, 0.13); add({ root: a + o, fall: a + o * 0.7, to: to + between(-0.01, 0.022), width: between(0.007, 0.013), thick: 0.0046, layer: between(0.002, 0.0042), curl, steps: 15, size: "mid", start: between(0, 0.12), sway: between(-0.02, 0.02) }); }
    if (i % 2) add({ root: a + 0.07, fall: a + between(0.03, 0.12), to: to - between(0, 0.012), width: 0.0014, thick: 0.0009, layer: 0.006, lift: 0.003, curl: 0.002, steps: 11, size: "fine", sway: 0.03 });
  }
}
/** Vor dem Ohr je eine lange Strähne, die sich unten zum Kinn neigt */
function temples({ add, between }: Hand): void {
  for (const s of [-1, 1]) {
    const to = s > 0 ? 1.252 : 1.263;
    add({ root: s * 1.13, fall: s * 1.1, to: 1.29, width: 0.03, thick: 0.0056, layer: 0.0005, curl: 0.007, steps: 17, size: "wide" });
    add({ root: s * 0.96, fall: s * 0.99, to, width: 0.0185, thick: 0.0062, layer: 0.0035, curl: 0.004, steps: 20, size: "wide", sway: 0.022 * s });
    for (let k = 0; k < 2; k++) add({ root: s * (0.9 + 0.11 * k), fall: s * (0.95 + 0.08 * k), to: to + 0.012 + 0.02 * k, width: 0.0075, thick: 0.004, layer: 0.0052, curl: 0.003, steps: 17, size: "mid", sway: 0.026 * s, start: 0.08 });
    add({ root: s * 1.02, fall: s * 0.93, to: to - 0.006, width: 0.0013, thick: 0.0009, layer: 0.007, lift: 0.004, steps: 12, size: "fine", sway: between(0.02, 0.04) * s });
  }
}
/** Pony: neun Bahnen, wie geschnitten, aber mit Spitzen, leicht zur Seite gelegt */
function fringe({ add, between }: Hand): void {
  const COUNT = 9;
  for (let i = 0; i < COUNT; i++) {
    const at = -FACE + ((i + between(0.42, 0.58)) / COUNT) * 2 * FACE, fall = at * 1.04 + 0.055, to = 1.3865 - 0.014 * (Math.abs(at) / FACE) ** 3 + between(-0.0055, 0.0055);
    add({ root: at + 0.07, fall: at + 0.09, to: to + 0.002, width: 0.036, thick: 0.004, layer: -0.003, steps: 10, size: "under" });
    add({ root: at, fall, to, width: between(0.021, 0.034), thick: 0.0062, layer: i % 2 ? 0.0022 : 0.0002, curl: 0.002, steps: 14, size: "wide" });
    for (let k = 0; k < 2; k++) { const o = between(-0.09, 0.09); add({ root: at + o, fall: fall + o * 0.6, to: to + between(-0.006, 0.01), width: between(0.006, 0.01), thick: 0.004, layer: between(0.0022, 0.004), curl: 0.001, steps: 12, size: "mid", start: between(0, 0.15) }); }
  }
}

/** Dutt: drei dicke Stränge, umeinander zu einem Knäuel gewickelt, darüber ein schmaler Strang quer. */
function bun(net: Net, next: () => number): void {
  const axis = v3(0.12, 0.86, -0.5).normalize(), x = v3(1, 0, 0).addScaledVector(axis, -axis.x).normalize(), y = axis.clone().cross(x);
  const spot = (a: number, lat: number, r: number) => BUN.clone().addScaledVector(axis, Math.sin(lat) * r).addScaledVector(x, Math.cos(lat) * Math.cos(a) * r).addScaledVector(y, Math.cos(lat) * Math.sin(a) * r);
  net.grid(18, 10, (u, v) => spot(-u * Math.PI * 2, (0.5 - v) * Math.PI, RADIUS * 0.86), { closed: true });
  // Eine Fläche bringt keine Faserrichtung mit. Fehlt sie, rutscht sie bei allen Strängen danach auf den falschen Punkt.
  for (let i = net.along.length / 4; i < net.position.length / 3; i++) { const w = axis.clone().cross(v3(net.position[i * 3]!, net.position[i * 3 + 1]!, net.position[i * 3 + 2]!).sub(BUN)).normalize(); net.along.push(w.x, w.y, w.z, 1); }
  const grooves = (r: number, id: number) => (t: number, a: number) => r * (1 + 0.13 * Math.cos(4 * a + t * 34 + id * 9)) * smooth(-0.06, 0.12, t) * smooth(1.07, 0.88, t);
  for (let k = 0; k < 3; k++) { const id = 0.15 + 0.31 * k; net.tube(46, 9, (t) => { const lat = mix(-0.85, 1.32, t); return spot(t * Math.PI * 3.5 + (k / 3) * Math.PI * 2, lat + 0.1 * Math.sin(t * 17 + k * 2), RADIUS * (0.94 + 0.07 * Math.sin(t * 13 + k * 2.1))); }, grooves(0.0104, id), { fibre: true, id, length: 0.34 }); }
  net.tube(30, 8, (t) => { const a = mix(-0.4, 2.9, t); return BUN.clone().addScaledVector(axis, Math.sin(a) * 0.0375).addScaledVector(x.clone().lerp(y, 0.55).normalize(), Math.cos(a) * 0.0385); }, grooves(0.0072, 0.9), { fibre: true, id: 0.9, length: 0.12 });
  // Unten legt sich ein Ring um den Ansatz, darin verschwinden die Strähnen
  net.tube(40, 8, (t) => { const a = t * Math.PI * 2, d = POLE.clone().addScaledVector(v3(1, 0, 0), Math.cos(a) * 0.29).addScaledVector(v3(1, 0, 0).cross(POLE), Math.sin(a) * 0.29).normalize(); return onDome(d, 0.0065); }, (t, a) => 0.0078 * (1 + 0.14 * Math.cos(3 * a + t * 60)), { fibre: true, id: 0.6, length: 0.2 });
  for (let i = 0; i < 22; i++) {
    const a = next() * Math.PI * 2, lat = mix(-0.3, 1.2, next()), go = (next() - 0.5) * 1.5, far = mix(0.003, 0.013, next() ** 2), rise = (next() - 0.2) * 0.5;
    net.tube(6, 3, (t) => spot(a + go * t, lat + rise * t, RADIUS + 0.008 + far * t ** 1.4), (t) => 0.00042 * (1 - 0.85 * t), { fibre: true, id: next(), length: 0.03 });
  }
}

/** Alles sitzt am Kopf: Kurz genug, dass es nicht schwingt */
export function buildHair(paint: RGB, head: number): FreshPart {
  const net = new Net("haar", paint), next = rng(41), hand: Hand = { add: (l) => grow(net, { lift: 0, curl: 0, sway: 0, start: 0, ...l, id: next() }), between: (a, b) => a + (b - a) * next() };
  mane(hand); temples(hand); fringe(hand); bun(net, next);
  return net.part([], () => [[head, 1]]);
}
