// Dominaes Haar: unten kurze, übereinander liegende Büschel, darüber ein Kranz aus Stacheln in drei Reihen und ein Schopf. Lage und Länge
// der Stacheln sind die des Entwurfs. Jeder ist ein Büschel aus mehreren Strähnen, das sich zur Spitze teilt, keiner gleicht dem anderen.
import { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { rng } from "../kit/figur/random.ts";
import { strand, THREAD, type Ring } from "../kit/figur/strands.ts";
import { clamp, keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";

const MID = 1.418, HIGH = 0.1105, DEEP = -0.003;
/** Hülle unter der Schläfe: Seite, hinten, vorn */
const side = keyed([[1.325, 0.099], [1.36, 0.114], [MID, 0.1215]]), back = keyed([[1.325, 0.099], [1.36, 0.1075], [MID, 0.1085]]), front = keyed([[1.35, 0.1], [MID, 0.1105]]);
/** Wirbel am Hinterkopf, aus dem alles wächst */
const POLE = v3(0.05, 1, -0.2).normalize();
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

type Size = "wide" | "under" | "mid" | "spike" | "tine" | "fine";
type Lock = { root: number; fall: number; to: number; width: number; thick: number; layer: number; /** hebt die Spitze ab */ kick: number; sway: number; start: number; steps: number; size: Size; id: number };
const RINGS: Readonly<Record<Size, Ring>> = {
  wide: [[-1, 0], [-0.8, 0.56], [-0.46, 0.9], [-0.24, 0.76], [0.06, 1], [0.36, 0.78], [0.6, 0.88], [0.86, 0.5], [1, 0], [0, -0.3]], under: [[-1, 0], [-0.45, 0.85], [0.45, 0.85], [1, 0], [0, -0.3]], mid: [[-1, 0], [-0.5, 0.75], [0.1, 1], [0.6, 0.7], [1, 0], [0, -0.4]],
  // Stacheln stehen frei: rundum gewölbt, mit zwei Rinnen
  spike: [[-1, 0], [-0.74, 0.6], [-0.4, 0.92], [-0.16, 0.72], [0.16, 1], [0.44, 0.74], [0.74, 0.66], [1, 0], [0.62, -0.7], [0.12, -0.6], [-0.3, -0.9], [-0.76, -0.55]], tine: [[-1, 0], [-0.45, 0.8], [0.2, 1], [1, 0], [0.4, -0.8], [-0.4, -0.7]], fine: THREAD,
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
    const turn = mix(l.root, l.fall, smooth(0.05, 0.85, t)) + l.sway * Math.sin(t * 5 + l.id * 6) + off / 0.115, out = 0.003 + l.layer * smooth(0, 0.2, t) + l.kick * smooth(0.55, 1, t) ** 1.7;
    if (t <= cut) return onDome(swept(turn, mix(l.start, end, t / cut)), out);
    const y = mix(MID, l.to, clamp((t - cut) / (1 - cut))), r = shell(turn, y) + out;
    return v3(Math.sin(turn) * r, y, Math.cos(turn) * r + DEEP);
  };
}
/** Anliegende Strähne: schmal am Wirbel, breit in der Mitte, spitz am Ende */
function grow(net: Net, l: Lock): void {
  const path = pathOf(l), from = l.size === "wide" ? 0.5 : 0.42;
  strand(net, { ring: RINGS[l.size], steps: l.steps, length: 0.17, id: l.id, open: l.size === "fine", paint: net.paint }, (k) => {
    const t = k / l.steps, along = path(Math.min(1, t + 0.012)).sub(path(Math.max(0, t - 0.012))).normalize(), born = 0.42 + 0.58 * smooth(0, 0.45, t);
    const half = l.width * 0.5 * born * Math.max(0.014, 1 - smooth(from, 1.02, t) ** 1.3), high = l.thick * born * Math.max(0.05, 1 - smooth(0.62, 1.02, t));
    const corner = (a: number, b: number) => {
      const q = path(t, a * half), out = v3(q.x, Math.max(0, q.y - MID) * 1.1, q.z - DEEP).normalize(), up = out.addScaledVector(along, -out.dot(along)).normalize(), across = new Vector3().crossVectors(up, along);
      return [q.addScaledVector(up, b * high), b < 0 ? up.clone().negate() : up.clone().addScaledVector(across, a * (l.size === "wide" ? 0.5 : 0.66)).normalize()] as const;
    };
    return { t, along, half, corner };
  });
}

type Shoot = { tip: Vector3; /** Richtung des Ansatzes, von der Kopfmitte */ base: Vector3; width: number; thick: number; bend: Vector3; size: Size; steps: number; id: number; /** Breiteste Stelle */ belly?: number };
/** Abstehende Strähne: Sie wächst flach aus dem Haar heraus, richtet sich auf und biegt sich zur Spitze */
function shoot(net: Net, { tip, base, width, thick, bend, size, steps, id, belly = 0.3 }: Shoot): void {
  const inner = onDome(base.clone().lerp(POLE, 0.42).normalize(), 0.001), lift = onDome(base, 0.011), far = tip.clone().sub(lift), knee = lift.clone().addScaledVector(far, 0.5).add(bend);
  const at = (t: number): Vector3 => { const s = 1 - t; return inner.clone().multiplyScalar(s ** 3).addScaledVector(lift, 3 * s * s * t).addScaledVector(knee, 3 * s * t * t).addScaledVector(tip, t ** 3); };
  const axis = tip.clone().sub(inner).normalize(), flat = Math.abs(axis.y) < 0.86 ? v3(0, 1, 0) : v3(0, 0, 1), across = flat.cross(axis).negate().normalize();
  strand(net, { ring: RINGS[size], steps, length: inner.distanceTo(tip) * 1.15, id, open: size === "fine", paint: net.paint }, (k) => {
    const t = k / steps, along = at(Math.min(1, t + 0.01)).sub(at(Math.max(0, t - 0.01))).normalize(), wide = across.clone().addScaledVector(along, -across.dot(along)).normalize(), up = new Vector3().crossVectors(along, wide);
    const body = mix(0.5, 1, smooth(0, belly, t)) * Math.max(0.012, 1 - smooth(belly * 0.8, 1.03, t) ** 1.15), half = width * 0.5 * body, high = thick * body, c = at(t);
    return { t, along, half, corner: (a: number, b: number) => [c.clone().addScaledVector(wide, a * half).addScaledVector(up, b * high), up.clone().multiplyScalar(b === 0 ? 0 : Math.sign(b) * (1 - 0.4 * Math.abs(a))).addScaledVector(wide, a * 0.8).normalize()] as const };
  });
}

/** Spitzen der Stacheln in Millimetern, von oben nach unten und je Reihe rundum. Aus dem Entwurf, leicht verschoben */
const CROWN = [[8, 1657, 44], [42, 1634, -34], [-46, 1629, -20]] as const;
const UPPER = [[101, 1598, 90], [142, 1592, -6], [74, 1584, -106], [6, 1594, -140], [-106, 1590, -96], [-132, 1592, 2], [-86, 1590, 95], [-10, 1600, 124]] as const;
const MIDDLE = [[160, 1528, 68], [178, 1541, -30], [126, 1534, -138], [30, 1524, -171], [-46, 1531, -164], [-153, 1540, -104], [-173, 1524, -14], [-170, 1545, 54]] as const;
/** Kleine Büschel über der Stirn, sie füllen die Lücke zwischen Pony und Kranz */
const TUFTS = [[-52, 1561, 104], [38, 1566, 112], [96, 1552, 82], [-112, 1556, 60], [66, 1572, 28], [-60, 1580, 40]] as const;
const LOWER = [[197, 1474, 18], [156, 1480, -106], [44, 1467, -180], [-74, 1477, -170], [-162, 1471, -121], [-189, 1482, 30]] as const;
type Hand = { add(l: Omit<Lock, "id" | "kick" | "sway" | "start"> & Partial<Lock>): void; stick(s: Omit<Shoot, "id">): void; between(a: number, b: number): number };

/** Ein Stachel: eine kräftige Strähne, zwei bis drei, die sich von ihr lösen, und ein einzelnes Haar */
function spike({ stick, between }: Hand, [x, y, z]: readonly [number, number, number], size: number): void {
  const tip = v3(x, y, z).multiplyScalar(0.001), from = v3(0, MID, DEEP), base = tip.clone().sub(from), long = base.length();
  base.y -= size > 0.9 ? 0.02 : 0.012; base.normalize();
  const dir = tip.clone().sub(onDome(base, 0)).normalize(), aside = v3(0, 1, 0).cross(dir).lengthSq() > 0.06 ? v3(0, 1, 0).cross(dir).normalize() : v3(1, 0, 0), over = dir.clone().cross(aside);
  const bend = aside.clone().multiplyScalar(between(-0.014, 0.014)).addScaledVector(over, between(-0.004, 0.012));
  stick({ tip, base, width: 0.036 * size, thick: 0.0098 * size, bend, size: "spike", steps: 13 });
  const forks = size > 0.8 ? 3 : 2;
  for (let k = 0; k < forks; k++) {
    const s = k === 2 ? between(-0.4, 0.4) : k ? 1 : -1, share = between(0.62, 0.9), off = s * between(0.011, 0.021) * size;
    const end = tip.clone().sub(from).multiplyScalar(mix(0.115 / long, 1, share)).add(from).addScaledVector(aside, off * 1.5).addScaledVector(over, k === 2 ? 0.012 : between(-0.012, 0.006));
    stick({ tip: end, base: base.clone().addScaledVector(aside, off * 5).normalize(), width: 0.0185 * size, thick: 0.0068 * size, bend: bend.clone().multiplyScalar(0.8).addScaledVector(aside, off * 0.35), size: "tine", steps: 10 });
  }
  stick({ tip: tip.clone().addScaledVector(aside, between(-0.026, 0.026)).addScaledVector(over, between(0, 0.016)).addScaledVector(dir, between(-0.03, 0.004)), base, width: 0.0014, thick: 0.0009, bend: bend.clone().multiplyScalar(1.6), size: "fine", steps: 9, belly: 0.5 });
}
/** Bis hier reicht der Pony */
const FACE = 0.86;
/** Wie tief die Büschel im Winkel `near` ab der Stirn reichen: Das Ohr bleibt frei */
function lowAt(near: number): { ends: number; ear: boolean } {
  const ear = near > 1.32 && near < 1.85;
  return { ear, ends: ear ? 1.398 : near < 1.32 ? 1.366 : mix(1.362, 1.336, smooth(1.9, 2.8, near)) };
}
/** Kurze Büschel an Seite und Nacken: eine Lage darunter, breite Bahnen, Strähnen. Die Spitzen stellen sich im Nacken auf */
function mane({ add, between }: Hand): void {
  const LOW = 30, BACK = 20;
  for (let i = 0; i < LOW; i++) { const a = FACE + ((i + 0.5) / LOW) * 2 * (Math.PI - FACE), near = Math.min(a, 2 * Math.PI - a); add({ root: a, fall: a, to: near < 1.35 ? 1.398 : near < 1.75 ? 1.39 : 1.351 + (i % 3) * 0.005, width: 0.036, thick: 0.004, layer: -0.003, steps: 9, size: "under" }); }
  for (let i = 0; i < BACK; i++) {
    const x = (i + 0.5) / BACK, a = 1.1 + x * 2 * (Math.PI - 1.1), { ends, ear } = lowAt(Math.min(a, 2 * Math.PI - a));
    const to = ends + between(-0.007, 0.007), kick = ear ? 0.004 : between(0.001, 0.014);
    add({ root: a, fall: a + between(-0.06, 0.06), to, width: 0.041, thick: 0.007, layer: i % 2 ? 0.003 : 0, kick, steps: 14, size: "wide", sway: between(-0.02, 0.02) });
    for (let k = 0; k < 2; k++) { const o = between(-0.14, 0.14); add({ root: a + o, fall: a + o * 1.2, to: to + between(-0.012, 0.022), width: between(0.008, 0.014), thick: 0.005, layer: between(0.003, 0.006), kick: kick + between(0, 0.007), steps: 11, size: "mid", start: between(0.1, 0.3), sway: between(-0.03, 0.03) }); }
    if (i % 3 === 0) add({ root: a + 0.07, fall: a + between(-0.05, 0.16), to: to - between(0, 0.008), width: 0.0013, thick: 0.0009, layer: 0.007, kick: 0.01, steps: 9, size: "fine", sway: 0.04 });
  }
}
/** Pony: ungleich lange Büschel, nach einer Seite gewischt. Eines hat sich gelöst und hängt über die Braue */
function fringe({ add, between }: Hand): void {
  const COUNT = 10;
  for (let i = 0; i < COUNT; i++) {
    const at = -1 + ((i + between(0.35, 0.65)) / COUNT) * 1.84, fall = at * 1.02 + 0.13, to = 1.4445 - 0.014 * (Math.abs(at) / FACE) ** 2 + between(-0.009, 0.008);
    add({ root: at, fall: at + 0.04, to: to + 0.009, width: 0.04, thick: 0.004, layer: -0.002, steps: 9, size: "under" });
    add({ root: at - 0.05, fall, to, width: between(0.024, 0.037), thick: 0.0085, layer: i % 2 ? 0.005 : 0.001, kick: between(0.005, 0.014), steps: 13, size: "wide" });
    for (let k = 0; k < 2; k++) { const o = between(-0.1, 0.1); add({ root: at + o, fall: fall + o * 0.9, to: to + between(-0.009, 0.01), width: between(0.007, 0.011), thick: 0.0048, layer: between(0.003, 0.006), kick: between(0.004, 0.014), steps: 11, size: "mid", start: between(0.1, 0.3) }); }
  }
  add({ root: 0.05, fall: 0.36, to: 1.4215, width: 0.0165, thick: 0.0062, layer: 0.008, kick: 0.011, steps: 16, size: "mid", sway: 0.035 });
  add({ root: 0.1, fall: 0.44, to: 1.4285, width: 0.0085, thick: 0.0042, layer: 0.009, kick: 0.014, steps: 14, size: "mid", sway: 0.04 });
  add({ root: 0, fall: 0.24, to: 1.43, width: 0.0013, thick: 0.0009, layer: 0.009, kick: 0.013, steps: 12, size: "fine", sway: 0.05 });
  for (const s of [-1, 1]) add({ root: s * 0.9, fall: s * 1.0, to: s > 0 ? 1.383 : 1.391, width: 0.017, thick: 0.0062, layer: 0.004, kick: 0.004, steps: 15, size: "wide", sway: 0.02 * s });
}
/** Alles sitzt am Kopf: Kurz genug, dass es nicht schwingt */
export function buildHair(paint: RGB, head: number): FreshPart {
  const net = new Net("haar", paint), next = rng(23), hand: Hand = { add: (l) => grow(net, { kick: 0, sway: 0, start: 0, ...l, id: next() }), stick: (s) => shoot(net, { ...s, id: next() }), between: (a, b) => a + (b - a) * next() };
  mane(hand); fringe(hand);
  for (const [row, size] of [[TUFTS, 0.62], [LOWER, 0.78], [MIDDLE, 0.92], [UPPER, 1.06], [CROWN, 1.16]] as const) for (const tip of row) spike(hand, tip, size);
  return net.part([], () => [[head, 1]]);
}
