// Iuvares Haar: mit den Fingern zurückgestrichen und im Nacken halb zusammengenommen. Von der Stirn laufen Strähnen in drei Größen über den Kopf zum
// Knoten, darunter fällt das übrige Haar lose bis in den Nacken. Einzelne Strähnen haben sich gelöst und hängen ins Gesicht. Eine helle läuft vom
// Ansatz bis in die Spitze des Zopfs mit, zwischen den anderen.
import { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { rng } from "../kit/figur/random.ts";
import { strand, THREAD, type Ring } from "../kit/figur/strands.ts";
import { clamp, keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";

const MID = 1.6, HIGH = 0.134, DEEP = -0.003;
/** Hülle unter der Schläfe: Seite, hinten, vorn */
const side = keyed([[1.48, 0.088], [1.5, 0.098], [1.53, 0.111], [1.57, 0.1195], [MID, 0.1215]]), back = keyed([[1.48, 0.082], [1.5, 0.098], [1.53, 0.112], [1.57, 0.121], [MID, 0.1235]]), front = keyed([[1.5, 0.094], [MID, 0.104]]);
const shell = (turn: number, y: number): number => { const s = Math.sin(turn), c = Math.cos(turn); return 1 / Math.hypot(s / side(y), c / (c > 0 ? front(y) : back(y))); };
/** Punkt auf der Kuppel in Richtung `d` von der Kopfmitte, `out` Meter darüber */
function onDome(d: Vector3, out: number): Vector3 { return v3(0, MID, DEEP).addScaledVector(d, 1 / Math.hypot(d.x / side(MID), d.y / HIGH, d.z / (d.z > 0 ? front(MID) : back(MID))) + out); }
/** Richtung zu einer Stelle auf der Kuppel: Winkel um den Kopf und Höhe */
function toward(turn: number, y: number): Vector3 { const rise = clamp((y - MID) / HIGH, -0.9, 1), flat = Math.sqrt(1 - rise * rise) * shell(turn, MID); return v3(Math.sin(turn) * flat, y - MID, Math.cos(turn) * flat).normalize(); }
/** Haaransatz: in der Mitte tiefer als an den Ecken, zur Schläfe hin läuft er abwärts */
const line = keyed([[0, 1.6375], [0.35, 1.645], [0.62, 1.6485], [0.95, 1.633], [1.2, 1.612], [1.42, 1.59]]);
const hairline = (turn: number): number => line(Math.abs(turn));
export const KNOT = v3(0.002, 1.592, -0.1345);

type Size = "wide" | "under" | "mid" | "blade" | "fine" | "light";
const RINGS: Readonly<Record<Size, Ring>> = {
  wide: [[-1, 0], [-0.82, 0.62], [-0.52, 0.92], [-0.3, 0.66], [-0.02, 1], [0.24, 0.7], [0.5, 0.94], [0.82, 0.55], [1, 0], [0, -0.3]], under: [[-1, 0], [-0.45, 0.85], [0.45, 0.85], [1, 0], [0, -0.3]],
  mid: [[-1, 0], [-0.5, 0.75], [0.1, 1], [0.6, 0.7], [1, 0], [0, -0.4]], blade: [[-1, 0], [-0.55, 0.78], [-0.1, 0.62], [0.35, 1], [1, 0], [0.4, -0.7], [-0.4, -0.75]], fine: THREAD,
  // Ein breites Bündel in der Mitte, an den Rändern je ein schmales: So bleibt auch die helle Strähne Haar
  light: [[-1, 0], [-0.8, 0.74], [-0.63, 0.36], [-0.34, 0.95], [0.06, 1], [0.34, 0.62], [0.52, 0.9], [0.8, 0.52], [1, 0], [0, -0.3]],
};
/** Weg einer Strähne: Stelle `t`, dazu `off` Meter zur Seite */
type Path = (t: number, off?: number) => Vector3;
type Lock = { path: Path; width: number; thick: number; size: Size; steps: number; id: number; /** ab hier läuft sie spitz zu */ slim: number; /** Breite am Ansatz, Anteil */ born: number; /** Neigung der Faser: So sitzt der Glanz je Strähne an anderer Stelle */ glint: number; /** Länge in Metern */ length: number; /** Liegt überall am Kopf auf: Die Unterseite fehlt, dort sieht nie jemand hin */ flat?: boolean; /** Mitte, um die sie liegt, sonst der Kopf */ core?: Vector3; /** Sie leuchtet: am Ansatz und an den Rändern schwächer, so bleibt sie Haar statt Farbstrich */ glow?: boolean };
/** Auch die Unterseite trägt die Normale der Oberseite: Beim Kürzen rücken beide Seiten zusammen, sonst entstünden dazwischen schwarze Flächen */
function grow(net: Net, { path, width, thick, size, steps, id, slim, born, glint, length, flat = false, core, glow = false }: Lock): void {
  const ring = flat ? RINGS[size].filter(([, b]) => b >= 0) : RINGS[size], base = net.count;
  strand(net, { ring, steps, length, id, open: flat || size === "fine", paint: net.paint }, (k) => {
    const t = k / steps, along = path(Math.min(1, t + 0.012)).sub(path(Math.max(0, t - 0.012))).normalize(), body = mix(born, 1, smooth(0, size === "wide" || size === "under" || size === "light" ? 0.15 : 0.3, t));
    const half = width * 0.5 * body * Math.max(0.014, 1 - smooth(slim, 1.02, t) ** 1.25), high = thick * body * Math.max(0.05, 1 - smooth(0.62, 1.02, t));
    const upAt = (q: Vector3): Vector3 => { const out = (core ? q.clone().sub(core) : v3(q.x, Math.max(0, q.y - MID) * 1.05, q.z - DEEP)).normalize(); return out.addScaledVector(along, -out.dot(along)).normalize(); };
    // Nicht jeder Weg zählt die Breite in dieselbe Richtung. Zählte er andersherum, zeigte die Strähne nach innen und man sähe durch sie hindurch
    const middle = path(t), side = Math.sign(path(t, 0.001).sub(middle).dot(new Vector3().crossVectors(upAt(middle), along))) || 1;
    const corner = (a: number, b: number) => {
      const q = path(t, a * half * side), up = upAt(q), across = new Vector3().crossVectors(up, along);
      return [q.addScaledVector(up, b * high), b < 0 ? up.clone() : up.clone().addScaledVector(across, a * (0.4 + (size === "wide" ? 0.85 : 0.6) * a * a)).normalize()] as const;
    };
    return { t, along: along.clone().addScaledVector(upAt(middle), glint).normalize(), half, corner };
  });
  if (glow) for (let i = base; i < net.count; i++) { const t = Math.floor((i - base) / ring.length) / steps, [a, high] = ring[(i - base) % ring.length]!; net.second[i * 2] = 1 - mix(0.12, 1, smooth(0, 0.2, t)) * (1 - 0.4 * Math.abs(a) ** 2.2) * mix(size === "light" ? 0.24 + 0.2 * Math.sin(t * 9 + a * 5) : 0.6, 1, smooth(0.4, 0.95, high)) * (0.9 + 0.1 * Math.sin(t * 11 + id * 20)); }
}

/** Zurückgestrichen: vom Ansatz auf kürzestem Weg über den Kopf zum Knoten. `rise` hebt den Schopf über der Stirn, `spread` hält die Bahnen am Knoten auseinander */
type Comb = { turn: number; /** Höhe über dem Haaransatz */ from: number; layer: number; rise: number; sway: number; spread: number; id: number; /** hier endet die Strähne, 1 ist der Knoten */ end?: number; /** Quer fällt sie mit der Kuppel ab und ihre Ränder tauchen ein: Sonst stünden sie frei und man sähe darunter hindurch */ hug?: boolean; kick?: number; /** Hier taucht sie unter die anderen: Stelle, halbe Länge, Tiefe */ dive?: readonly [number, number, number] };
/** Anteil der Höhe, die der Schopf an dieser Stelle noch hat: über der Stirn voll, zur Seite hin läuft er aus */
const hill = (turn: number): number => Math.cos(turn) ** 2;
function combed({ turn, from, layer, rise, sway, spread, id, end = 1, hug = false, kick = 0, dive = [0, 1, 0] }: Comb): Path {
  const start = toward(turn, hairline(turn) + from), goal = onDome(toward(Math.PI - spread, KNOT.y + 0.004 - 0.012 * Math.abs(spread)), 0).sub(v3(0, MID, DEEP)).normalize(), whole = start.angleTo(goal), s = Math.sin(whole), root = mix(-0.006, -0.0145, smooth(1.35, 0.4, Math.abs(turn)));
  return (t, off = 0) => {
    const k = t * end, d = start.clone().multiplyScalar(Math.sin((1 - k) * whole) / s).addScaledVector(goal, Math.sin(k * whole) / s).normalize(), way = goal.clone().addScaledVector(d, -goal.dot(d)).normalize(), across = way.cross(d).normalize();
    // Zur Seite hin fallen die Bahnen in einem Bogen nach unten, statt gespannt über den Kopf zu laufen
    const droop = 0.011 * Math.sin(k * Math.PI) * Math.sin(clamp(turn, -1.5, 1.5)), wander = sway * Math.sin(k * 5 + id * 6) * Math.sin(Math.min(1, k * 1.2) * Math.PI);
    d.addScaledVector(across, (off + droop + wander) / 0.12).normalize();
    const out = mix(root, layer, smooth(0, 0.13, k)) + rise * (hug ? hill(turn + off / 0.12) / hill(turn) : 1) * Math.exp(-(((k - 0.19) / 0.15) ** 2)) + 0.0018 * Math.sin(k * 9 + id * 7) * Math.sin(k * Math.PI) + kick * smooth(0.6, 1, t) ** 1.6 - 0.004 * smooth(0.82, 1, k) - (hug ? 12 * off * off * smooth(0.02, 0.15, k) * smooth(0.75, 0.45, k) : 0) - dive[2] * Math.exp(-(((k - dive[0]) / dive[1]) ** 2));
    return onDome(d, out);
  };
}
/** Lose fallend: von einer Stelle am Hinterkopf über die Kuppel und dann abwärts bis `to` */
type Fall = { turn: number; to: number; from?: number; layer: number; lean: number; bow: number; kick: number; hang: number; id: number };
function falling({ turn, to, from = 1.616, layer, lean, bow, kick, hang, id }: Fall): Path {
  const cut = clamp((from - MID) / (from - to), 0.02, 0.9);
  return (t, off = 0) => {
    const at = turn + lean * smooth(0, 0.8, t) + bow * smooth(0.3, 1, t) ** 1.6 + off / 0.118, out = mix(-0.012, layer, smooth(0.02, 0.36, t)) + 0.0016 * Math.sin(t * 8 + id * 7) * smooth(0.1, 0.4, t) * smooth(1, 0.8, t) + kick * smooth(0.45, 1, t) ** 1.8;
    if (t < cut) return onDome(toward(at, mix(from, MID, t / cut)), out);
    const y = mix(MID, to, (t - cut) / (1 - cut)), r = mix(shell(at, y), shell(at, MID), hang) + out;
    return v3(Math.sin(at) * r, y, Math.cos(at) * r + DEEP);
  };
}
/** Breite quer zum Weg, am Kopf entlang */
const beside = (at: (t: number) => Vector3): Path => (t, off = 0) => { const q = at(t); if (!off) return q; const along = at(Math.min(1, t + 0.01)).sub(at(Math.max(0, t - 0.01))), out = v3(q.x, Math.max(0, q.y - MID), q.z - DEEP); return q.addScaledVector(out.cross(along).normalize(), off); };
/** Von der Schläfe nach hinten, dann abwärts: Winkel und Höhe am Anfang und am Ende, `fall` sagt, wie spät sie fällt */
type Swept = { side: number; begin: number; top: number; end: number; to: number; layer: number; fall: number; id: number };
function swept({ side: s, begin, top: high, end, to, layer, fall, id }: Swept): Path {
  const at = (t: number): Vector3 => { const turn = s * mix(begin, end, 1 - (1 - t) ** 1.55), y = mix(high, to, t ** fall), out = mix(-0.011, layer, smooth(0, 0.26, t)) + 0.0016 * Math.sin(t * 7 + id * 6) * Math.sin(t * Math.PI); return y > MID ? onDome(toward(turn, y), out) : v3(Math.sin(turn) * (shell(turn, y) + out), y, Math.cos(turn) * (shell(turn, y) + out) + DEEP); };
  return beside(at);
}
/** Gelöst: ein Bogen durch vier Punkte im Raum */
function bent([a, b, c, d]: readonly [Vector3, Vector3, Vector3, Vector3]): Path {
  const at = (t: number): Vector3 => { const s = 1 - t; return a.clone().multiplyScalar(s ** 3).addScaledVector(b, 3 * s * s * t).addScaledVector(c, 3 * s * t * t).addScaledVector(d, t ** 3); };
  return beside(at);
}

type Loose = Partial<Omit<Lock, "id" | "path">> & Pick<Lock, "path" | "width" | "size">;
type Hand = { add(l: Loose): void; between(a: number, b: number): number; id(): number };
const handOf = (net: Net, next: () => number): Hand => ({ add: (l) => grow(net, { thick: 0.005, steps: 14, slim: 0.5, born: 0.4, glint: 0, length: 0.2, ...l, id: next() }), between: (a, b) => a + (b - a) * next(), id: next });
/** Hier läuft die helle Strähne: Winkel am Ansatz, Abstand am Knoten */
const LIGHT = -0.3;
function top({ add, between, id }: Hand): void {
  // Unterlage: Sie schließt die Kuppel und steigt mit den Bahnen, sonst sähe man über dem Scheitel unter ihnen hindurch. Unter der hellen Strähne steht sie höher.
  // Am Scheitel sieht man flach unter ihre Ränder: Dort hat sie eine Unterseite und bleibt bis zum Knoten breit
  const LOW = 27;
  for (let i = 0; i < LOW; i++) { const turn = mix(-1.4, 1.4, i / (LOW - 1)), crown = Math.abs(turn) < 0.5; add({ flat: !crown, path: combed({ turn, from: 0.002 + ((i * 7) % 5) * 0.0021, hug: true, layer: 0.0008, rise: 0.0136 * hill(turn) + 0.0036 * Math.exp(-(((turn - LIGHT) / 0.24) ** 2)), sway: 0, spread: turn * 0.16, id: between(-0.2, -0.14) }), width: 0.034, thick: 0.003, size: "under", born: 0.3, slim: crown ? 0.96 : 0.86, steps: 14 }); }
  // Flaum am Ansatz: kurze, spitze Härchen, die vor der ersten Reihe aus der Haut kommen
  for (let i = 0; i < 26; i++) { const turn = mix(-1.2, 1.2, (i + between(0.1, 0.9)) / 26); add({ flat: true, path: combed({ turn, from: between(-0.0075, -0.001), layer: between(-0.0045, -0.0015), rise: 0.004 * Math.cos(turn), sway: between(-0.006, 0.006), spread: turn * 0.2, end: between(0.16, 0.27), id: id() }), width: between(0.0032, 0.0062), thick: 0.0018, size: "under", born: 0.12, slim: 0.35, steps: 7 }); }
  // Breite Bahnen, jede beginnt an anderer Stelle: So wird der Ansatz weich statt gerade
  const WIDE = [-1.36, -1.17, -0.99, -0.8, -0.62, -0.46, -0.13, 0.05, 0.22, 0.4, 0.57, 0.75, 0.93, 1.12, 1.32] as const;
  for (const [i, turn] of WIDE.entries()) {
    const rise = (0.0128 + between(-0.0008, 0.0022)) * hill(turn), layer = 0.001 + (i % 2) * 0.0015, own = { turn: turn + between(-0.03, 0.03), layer, rise, hug: true, spread: turn * 0.13, id: id() };
    add({ flat: true, path: combed({ ...own, from: between(-0.004, 0.003), sway: between(-0.005, 0.005) }), width: between(0.025, 0.033), thick: 0.0062, size: "wide", born: 0.14, slim: 0.72, steps: 18, glint: between(-0.2, 0.2) });
    for (let k = 0; k < 2; k++) { const beyond = own.turn + (k ? 1 : -1) * between(0.05, 0.12); add({ flat: true, path: combed({ ...own, turn: beyond, from: between(-0.006, 0.008), layer: layer + mix(-0.001, between(0.0002, 0.0016), smooth(0.05, 0.3, Math.abs(beyond))), rise: (rise / hill(turn)) * hill(beyond) * between(0.94, 1), sway: between(-0.008, 0.008), end: between(0.6, 1), kick: between(-0.002, 0.0015) }), width: between(0.0085, 0.0145), thick: 0.0045, size: "mid", born: 0.2, slim: 0.45, steps: 15, glint: between(-0.26, 0.26) }); }
  }
  // Einzelne schmale Haare kreuzen die Bahnen
  for (let i = 0; i < 12; i++) { const turn = between(-1.15, 1.15); if (Math.abs(turn - LIGHT) > 0.09) add({ flat: true, path: combed({ turn, from: between(-0.004, 0.004), layer: between(0.0024, 0.0042), hug: true, rise: 0.0128 * hill(turn), sway: between(-0.014, 0.014), spread: turn * 0.1, end: between(0.45, 0.85), kick: between(-0.002, 0.002), id: id() }), width: between(0.0032, 0.0052), thick: 0.0026, size: "mid", born: 0.2, slim: 0.4, steps: 13, glint: between(-0.2, 0.2) }); }
}
/** Höhe der Spitzen im Nacken, `near`: Winkel von vorn. Zur Mitte hin hängen sie tiefer */
const ends = (near: number): number => mix(1.527, 1.488, smooth(1.75, 2.7, near));
/** Unter der Linie von der Schläfe zum Knoten fällt das Haar lose. Ungleich lang, die Spitzen drehen sich ein wenig nach außen */
function loose({ add, between, id }: Hand): void {
  const LOW = 20, COUNT = 17;
  for (let i = 0; i < LOW; i++) { const a = 1.72 + ((i + 0.5) / LOW) * 2 * (Math.PI - 1.72), near = Math.min(a, 2 * Math.PI - a); add({ path: falling({ turn: a, to: ends(near) + 0.014 + (i % 3) * 0.004, layer: -0.0045, lean: 0, bow: 0, kick: 0, hang: 0, id: id() }), width: 0.045, thick: 0.0032, size: "under", born: 0.9, slim: 0.74, steps: 10 }); }
  for (let i = 0; i < COUNT; i++) {
    const a = 1.78 + ((i + between(0.25, 0.75)) / COUNT) * 2 * (Math.PI - 1.78), near = Math.min(a, 2 * Math.PI - a), to = ends(near) + between(-0.011, 0.012), own = { lean: between(-0.05, 0.08), bow: between(-0.17, 0.2), kick: between(0.001, 0.007), hang: between(0, 0.32), id: id() }, layer = 0.0008 + (i % 2) * 0.0026;
    add({ path: falling({ turn: a, to, layer, ...own }), width: between(0.028, 0.04), thick: 0.0062, size: "wide", born: 0.7, slim: between(0.48, 0.62), steps: 16, glint: between(-0.2, 0.2) });
    for (let k = 0; k < 2; k++) add({ path: falling({ turn: a + (k ? 1 : -1) * between(0.07, 0.17), to: to + between(-0.004, 0.02), from: between(1.597, 1.618), layer: layer + between(0.002, 0.0045), ...own, bow: own.bow * between(0.6, 1.4) }), width: between(0.008, 0.014), thick: 0.0044, size: "mid", born: 0.5, slim: 0.42, steps: 13, glint: between(-0.26, 0.26) });
  }
}
/** Von der Schläfe streicht es über das Ohr nach hinten und fällt dann in den Nacken: So geht oben in unten über, ohne gerade Kante */
function overEar({ add, between, id }: Hand): void {
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
    const end = mix(1.82, 3.02, (i + between(0.1, 0.9)) / 9);
    add({ path: swept({ side: s, begin: mix(1.36, 1.95, i / 8) + between(-0.05, 0.05), top: mix(1.598, 1.63, i / 8) + between(-0.005, 0.005), end, to: ends(end) + between(0.004, 0.026), layer: between(0.003, 0.0065), fall: between(1.7, 2.5), id: id() }), width: i % 3 ? between(0.011, 0.018) : between(0.021, 0.027), thick: 0.0054, size: i % 3 ? "mid" : "wide", born: 0.25, slim: between(0.45, 0.6), steps: 18, glint: between(-0.24, 0.24) });
  }
}
/** Über dem Ohr streicht es nach hinten, davor bleibt ein kurzes, spitzes Stück stehen */
function temples({ add, between, id }: Hand): void {
  for (const s of [-1, 1]) {
    for (const [y, end, w] of [[-0.004, 0.86, 0.024], [-0.013, 0.7, 0.019], [0.008, 0.95, 0.022]] as const) add({ path: combed({ turn: s * 1.44, from: y, layer: 0.0026, rise: 0, sway: 0.004 * s, spread: s * 0.55, end, kick: 0.002, id: id() }), width: w, thick: 0.0052, size: "wide", born: 0.35, slim: 0.55, steps: 14, glint: between(-0.2, 0.2) });
    for (const [at, to, w] of [[1.33, 1.558, 0.012], [1.25, 1.572, 0.01], [1.41, 1.566, 0.012]] as const) add({ path: falling({ turn: s * at, to, from: 1.608, layer: -0.0035, lean: 0.03 * s, bow: 0.05 * s, kick: -0.002, hang: 0, id: id() }), width: w, thick: 0.0036, size: "mid", born: 0.6, slim: 0.4, steps: 9, glint: between(-0.2, 0.2) });
  }
}
/** Nacken und Seiten. Die Reihenfolge zählt: Alle ziehen aus demselben Zufall */
function rear(hand: Hand): void { loose(hand); overEar(hand); temples(hand); }
/** Gelöste Strähnen im Gesicht: Ansatz als Winkel und Höhe darüber in Millimetern, dann zwei Punkte des Bogens und die Spitze (Winkel, Höhe über 1,5 m, Abstand von der Mitte), Breite und Dicke */
const FALLEN = [
  [0.66, 4, [0.76, 160, 104], [0.98, 126, 128], [1.08, 62, 121], 17, 6.5], [0.8, 3, [0.92, 152, 108], [1.14, 118, 131], [1.2, 80, 128], 13, 5.5], [0.54, 3, [0.62, 162, 105], [0.82, 134, 122], [0.9, 92, 118], 9, 4], [0.92, 2, [1.02, 144, 110], [1.2, 104, 126], [1.26, 40, 117], 8, 4],
  [-0.86, 3, [-0.96, 154, 107], [-1.14, 118, 127], [-1.24, 48, 119], 12, 5.5], [-0.72, 3, [-0.8, 158, 105], [-1, 128, 124], [-1.1, 80, 123], 8, 4.5], [-1.02, 2, [-1.1, 142, 110], [-1.26, 102, 125], [-1.32, 30, 112], 7, 4],
  [0.36, 4, [0.4, 166, 106], [0.52, 146, 118], [0.56, 110, 114], 3.6, 2.4], [-0.5, 4, [-0.52, 164, 105], [-0.68, 142, 118], [-0.76, 102, 113], 3.6, 2.4],
] as const;
function fallen({ add, between }: Hand): void {
  const at = ([turn, y, r]: readonly [number, number, number]) => v3((Math.sin(turn) * r) / 1000, 1.5 + y / 1000, (Math.cos(turn) * r) / 1000);
  for (const [turn, up, b, c, d, width, thick] of FALLEN) add({ path: bent([onDome(toward(turn, hairline(turn) + up / 1000), -0.004), at(b), at(c), at(d)]), width: width / 1000, thick: thick / 1000, size: width > 5 ? "blade" : "mid", born: 0.35, slim: 0.34, steps: 16, glint: between(-0.15, 0.15) });
}
/** Knoten: Strähnen, die wie ein loses Knäuel umeinanderliegen. Jede ist ein Kreis um die Mitte mit der Achse `n` */
const BALL = v3(0.0215, 0.0195, 0.0165);
function turnAround(axis: Vector3, begin: number, deep: number, lift: number): Path {
  const n = axis.clone().normalize(), x = v3(0, 0, 1).cross(n).normalize(), y = n.clone().cross(x);
  return (t, off = 0) => { const a = begin + t * Math.PI * 1.7, sink = 1 + lift - 0.16 * (smooth(0.14, 0, t) + smooth(0.86, 1, t)); return x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)).addScaledVector(n, (deep + off) / 0.019).normalize().multiply(BALL).multiplyScalar(sink).add(KNOT); };
}
/** Achse, Anfang, Versatz entlang der Achse in Millimetern, Lage übereinander, Breite in Millimetern */
const COILS = [[[0.1, 0.2, -1], 0.4, -4, 0, 15], [[0.1, 0.2, -1], 2.6, 8, 0.02, 14], [[1, 0.35, -0.3], 1, -7, 0.04, 14], [[1, -0.25, 0.25], 4, 7, 0.06, 15], [[0.75, 0.8, -0.1], 2, 0, 0.12, 13], [[-0.55, 0.9, -0.35], 5, 3, 0.16, 12], [[0.3, 1, 0.2], 0.2, -9, 0.1, 11]] as const;
/** Zopf je Strähne: seitlich oben und unten, wie viel sie früher endet, Breite in Millimetern, Schwung nach hinten */
const TAIL = [[0, 1, 0, 17, 0], [8, 7, 8, 14, -0.5], [-8, -7, 5, 14, -0.7], [4, 12, 17, 9, 0.8], [-5, -13, 21, 9, 0.6], [2, -3, 12, 8, 1.4], [9, 19, 30, 5, 0.2]] as const;
function tailAt(side: number, tip: number, short: number, swing: number): Path {
  const x = KNOT.x + side * 0.001, low = KNOT.x + tip * 0.001;
  return bent([v3(x * 0.5, 1.583, -0.136), v3(x, 1.568, -0.153 - swing * 0.002), v3(mix(x, low, 0.6), 1.532 + short * 0.0004, -0.147 - swing * 0.003), v3(low + 0.004, 1.497 + short * 0.001, -0.133 - 0.005 * swing)]);
}
function knot({ add, between }: Hand): void {
  for (const [[x, y, z], begin, deep, lift, width] of COILS) add({ path: turnAround(v3(x, y, z), begin, deep / 1000, lift), core: KNOT, width: width / 1000, thick: 0.0048, size: "wide", born: 0.6, slim: 0.86, steps: 20, length: 0.1, glint: between(-0.25, 0.25) });
  for (const [side, tip, short, width, swing] of TAIL) add({ path: tailAt(side, tip, short, swing), width: width * 0.001, thick: 0.0055, size: width > 8 ? "wide" : "mid", born: 0.55, slim: 0.36, steps: 14, length: 0.1, glint: between(-0.2, 0.2) });
}
/** Die helle Strähne: eine breite, die bis zum Knoten läuft, und zwei schmale mit eigener Länge und eigenem Bogen, die unterwegs unter den braunen verschwinden.
 * Dann eine halbe Windung um den Knoten und weiter bis in die Zopfspitze */
function lightLock({ add, id }: Hand): void {
  add({ flat: true, path: combed({ turn: LIGHT - 0.03, from: 0, layer: 0.0068, rise: 0.0146, sway: 0.0036, spread: LIGHT * 0.13, id: id() }), width: 0.0235, thick: 0.0066, size: "light", born: 0.16, slim: 0.62, steps: 24, glow: true });
  add({ flat: true, path: combed({ turn: LIGHT + 0.2, from: -0.0015, layer: 0.0062, rise: 0.0136, sway: -0.0125, spread: LIGHT * 0.13 + 0.05, end: 0.46, dive: [0.165, 0.034, 0.0085], id: id() }), width: 0.0062, thick: 0.0044, size: "mid", born: 0.3, slim: 0.36, steps: 22, glow: true });
  add({ flat: true, path: combed({ turn: LIGHT - 0.24, from: 0.0045, layer: 0.0086, rise: 0.0142, sway: 0.0105, spread: LIGHT * 0.13 - 0.06, end: 0.4, dive: [0.27, 0.035, 0.0095], id: id() }), width: 0.0046, thick: 0.0036, size: "mid", born: 0.3, slim: 0.3, steps: 20, glow: true });
  add({ path: turnAround(v3(0.75, 0.8, -0.1), 2.3, 0.0085, 0.2), core: KNOT, width: 0.0085, thick: 0.0046, size: "mid", born: 0.5, slim: 0.8, steps: 16, glow: true });
  add({ path: tailAt(-3, 3, -3, 2), width: 0.0085, thick: 0.0058, size: "mid", born: 0.5, slim: 0.4, steps: 14, glow: true });
}
/** Braune Strähnen neben der hellen: Sie liegen über ihren Rändern, so kommt das Helle aus der Tiefe. Abstand als Winkel, Höhe über dem Ansatz, Lage, Schwung zur Seite, Breite */
const BETWEEN = [[-0.168, 0, 0.0084, 0.0052, 0.0112], [0.108, -0.002, 0.0086, 0.0012, 0.0108], [0.255, 0.002, 0.0078, -0.004, 0.012], [-0.325, 0.002, 0.0074, 0.004, 0.0125]] as const;
function besideLight({ add, between, id }: Hand): void {
  for (const [side, from, layer, sway, width] of BETWEEN) add({ path: combed({ turn: LIGHT + side, from, layer, rise: 0.0138, sway, spread: LIGHT * 0.13 + side * 0.12, id: id() }), width, thick: 0.0046, size: "mid", born: 0.2, slim: 0.6, steps: 18, glint: between(-0.24, 0.24) });
  // Einzelne Haare laufen quer über das Helle
  for (const [side, sway, width, end] of [[-0.13, -0.022, 0.0042, 0.9], [0.09, 0.024, 0.0034, 0.8], [0.03, 0.012, 0.0024, 0.55]] as const) add({ flat: true, path: combed({ turn: LIGHT + side, from: -0.003, layer: 0.0136, rise: 0.0154, sway, spread: LIGHT * 0.13, end, id: 0.31 }), width, thick: 0.0028, size: "mid", born: 0.3, slim: 0.4, steps: 18, glint: between(-0.2, 0.2) });
}
/** Alles sitzt am Kopf: kurz genug, dass es nicht schwingt. Die helle Strähne ist ein eigenes Teil, denn sie leuchtet */
export function buildHair(paint: { hair: RGB; light: RGB }, head: number): FreshPart[] {
  const net = new Net("haar", paint.hair), light = new Net("salz", paint.light), hand = handOf(net, rng(23));
  top(hand); rear(hand); fallen(hand); knot(hand); besideLight(hand); lightLock(handOf(light, rng(5)));
  const bright = light.part([], () => [[head, 1]]);
  delete bright.along; // leuchtet gleichmäßig, braucht keine Faserrichtung
  return [net.part([], () => [[head, 1]]), bright];
}
