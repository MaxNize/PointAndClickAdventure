// Haarkranz und Schnauzbart. Der Kranz wächst rund um die Glatze: feine, kurze Haare am Ansatz, darunter breite Bahnen, die über die Ohren
// nach hinten fallen, darauf mittlere und einzelne schmale. Oben sind ein paar lange Strähnen quer über die Glatze gekämmt.
import { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { rng } from "../kit/figur/random.ts";
import { clamp, keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import { strand, THREAD, type Ring } from "../kit/figur/strands.ts";
import { PI } from "./body.ts";
import { CROWN, type Head } from "./head.ts";

type Size = "wide" | "mid" | "fine";
const RINGS: Record<Size, Ring> = { wide: [[-1, 0], [-0.8, 0.55], [-0.42, 0.9], [-0.16, 0.78], [0.12, 1], [0.5, 0.86], [0.82, 0.52], [1, 0], [0, -0.3]], mid: [[-1, 0], [-0.55, 0.72], [0, 1], [0.55, 0.72], [1, 0], [0, -0.4]], fine: THREAD };
type Lock = { size: Size; steps: number; width: number; thick: number; id: number; /** Punkt und Außenrichtung */ path: (t: number) => Vector3; up: (p: Vector3, t: number) => Vector3; /** Anteil der vollen Breite */ girth: (t: number) => number; /** Wie das Licht auf ihr läuft, siehe `lane` */ lane?: number; /** Anteil der Schläfe, der von vorn hell wird, 0 bis 1 */ front?: number; /** Bart: So weit neigt sich die Faser für den Glanz nach vorn, je mehr sie fällt */ lean?: number };

/** Neigung, bei der Licht von schräg oben im Haar aufscheint, und wie stark sich die Neigung dahin sammelt */
const BRIGHT = 0.4, GATHER = 0.4;
/** Je Winkel sitzt das Licht höher oder tiefer. Die Welle läuft über alle Strähnen, so entstehen wenige breite Bahnen mit weichem Rand. */
const sway = (turn: number): number => 0.1 * Math.sin(turn * 5.1 + 0.4) + 0.08 * Math.sin(turn * 9.3 + 2.1) + 0.04 * Math.sin(turn * 21 + 1);
/** Faserrichtung für den Glanz. Kurzes Haar dreht sich auf dem runden Schädel in wenigen Zentimetern von flach nach steil, das Licht läge
 *  darauf als waagerechter Reif. Gesammelt um eine Neigung wird daraus eine lange Bahn an der Strähne entlang. Die Neigung hängt am Ort und
 *  nicht an der einzelnen Strähne: Sonst bräche jede das Licht an anderer Stelle, und das Haar zerfiele in helle Splitter. */
function lane(along: Vector3, p: Vector3, shift: number, front: number): Vector3 {
  // An der Schläfe streicht das Haar vom Betrachter weg und bliebe von vorn schwarz. Ein Teil der Strähnen steht dort etwas ab und fängt das Licht.
  const out = v3(p.x, 0, p.z - CROWN.z).normalize(), side = along.clone().addScaledVector(out, -along.dot(out)), turn = around(p), near = smooth(2, 1.45, from(turn)), next = mix(mix(BRIGHT, mix(1.1, -0.15, drop(turn, p.y)), GATHER) + sway(turn), 1.5, near * front) + shift;
  return v3(side.x, 0, side.z).multiplyScalar(mix(0.55, 0.2, near)).add(v3(0, -Math.cos(next), 0)).addScaledVector(out, Math.sin(next)).normalize();
}
/** Winkel um den Kopf, 0 bis 2π, die Naht liegt vorn */
const around = (p: { x: number; z: number }): number => { const turn = Math.atan2(p.x, p.z - CROWN.z); return turn < 0 ? turn + 2 * PI : turn; };
function grow(net: Net, { size, steps, width, thick, id, path, up, girth, lane: shift, front = 0.5, lean: ahead }: Lock): void {
  let length = 0;
  const base = net.count;
  for (let k = 0; k < 12; k++) length += path(k / 12).distanceTo(path((k + 1) / 12));
  strand(net, { ring: RINGS[size], steps, length, id, open: size === "fine", paint: net.paint }, (k) => {
    const t = k / steps, along = path(Math.min(1, t + 0.02)).sub(path(Math.max(0, t - 0.02))).normalize(), c = path(t), raw = up(c, t), out = raw.addScaledVector(along, -raw.dot(along)).normalize(), across = new Vector3().crossVectors(out, along), g = girth(t), half = width * 0.5 * g, high = thick * Math.min(1, g * 1.15), lean = size === "wide" ? 0.5 : 0.7;
    return { t, along: shift !== undefined ? lane(along, c, shift, front) : ahead === undefined ? along : v3(along.x, along.y, along.z + ahead * Math.abs(along.y)).normalize(), half, corner: (a, b) => [c.clone().addScaledVector(across, a * half).addScaledVector(out, b * high), b < 0 ? out.clone().negate() : out.clone().addScaledVector(across, a * lean).normalize()] as const };
  });
  // Fäden, Wurzel und Spitze zählen über alle Strähnen hinweg: Begänne jede für sich, stünden sie wie Schindeln übereinander
  if (shift !== undefined) for (let k = base; k < net.count; k++) { const p = v3(net.position[k * 3]!, net.position[k * 3 + 1]!, net.position[k * 3 + 2]!), turn = around(p), down = drop(turn, p.y); net.second[k * 2] = down; net.uv[k * 2] = down * 0.13; net.uv[k * 2 + 1] = turn * 0.108; }
}
/** Abstand von vorn, 0 bis π: Winkel laufen hier von der rechten Schläfe hinten herum zur linken und springen nirgends */
const from = (turn: number): number => Math.min(Math.abs(turn), Math.abs(2 * PI - turn));
/** Obere Grenze des Haars: vorn tief an der Schläfe, hinten am Wirbel hoch. Höhenwinkel über der Kopfmitte */
const line = keyed([[1.0, 0.02], [1.1, 0.26], [1.28, 0.5], [1.65, 0.66], [2.3, 0.8], [2.8, 0.9], [PI, 0.93]]);
/** Untere Kante: über dem Ohr kurz, dahinter tief, im Nacken am tiefsten */
const tips = keyed([[1.0, 1.545], [1.2, 1.535], [1.45, 1.524], [1.66, 1.514], [1.9, 1.462], [2.2, 1.438], [PI, 1.428]]);
/** 0 am Ansatz, 1 an den Spitzen, in Metern Höhe gemessen */
const drop = (turn: number, y: number): number => { const a = from(turn), top = CROWN.y + 0.107 * Math.sin(line(a)); return clamp((top - y) / Math.max(0.02, top - tips(a))); };
/** Abstand der hängenden Haare von der Mitte: Seiten anliegend, hinten rund, nach unten eng am Nacken */
const hang = (turn: number, y: number): number => { const a = from(turn), wide = mix(0.1125, 0.111, smooth(1.5, 2.6, a)); return wide * mix(1, mix(0.955, 0.8, smooth(1.4, 2.7, a)), smooth(1.54, 1.425, y) ** 1.2); };

type Fall = { root: number; start: number; fall: number; to: number; lift: number; curl: number; wave: number; phase: number; /** Welle nach außen: Höhe in Metern, Zahl und Beginn */ swell: number; turns: number; begin: number; /** Höhe, ab der sie sich vom Schädel löst, gegen die übrigen */ late: number; /** So tief steckt der Ansatz unter der Unterlage */ sunk: number };
/** Weg einer Strähne: erst auf dem Schädel hinab, dann frei. `off` Meter quer dazu */
function falling(head: Head, f: Fall): (t: number) => Vector3 {
  const top = head.at(f.root, f.start).y, turn = (t: number) => mix(f.root, f.fall, smooth(0, 0.9, t));
  return (t) => {
    const y = mix(top, f.to, t ** 0.94), a = turn(t) + f.wave * Math.sin(t * 5.2 + f.phase) * smooth(0.1, 0.7, t), rise = smooth(0, 0.62, t) * mix(0.25, 1, smooth(1.15, 2, from(a))), lat = Math.asin(clamp((y - CROWN.y) / 0.107, -0.98, 0.995)), skull = head.at(a, lat), bare = Math.hypot(skull.x, skull.z - CROWN.z), free = smooth(1.612 + f.late, 1.478 + f.late, y), r = Math.max(bare + 0.0006, mix(bare, Math.max(bare, hang(a, y)), free) + (f.lift - 0.0045 * free) * rise) + f.curl * smooth(0.6, 1, t) ** 2 + f.swell * Math.sin(t * f.turns + f.begin) * smooth(0.04, 0.3, t) - f.sunk * smooth(0.34, 0, t) + /* über der Schläfe ist der Schädel breiter als gemessen */ 0.0034 * smooth(1.8, 1.4, from(a)) * smooth(0, 0.2, t);
    return v3(Math.sin(a) * r, y, CROWN.z + Math.cos(a) * r);
  };
}
const away = (p: Vector3): Vector3 => v3(p.x, (p.y - CROWN.y) * 0.9 * smooth(1.5, 1.56, p.y), p.z - CROWN.z).normalize();
/** Am Ansatz fein wie ein Härchen, in der Mitte voll, zur Spitze schmal */
const taper = (born: number, full: number, from: number) => (t: number): number => mix(born, 1, smooth(0, full, t)) * Math.max(0.02, 1 - smooth(from, 1.02, t) ** 1.25);

type Given = Partial<Fall> & { more?: number; width: number; thick: number; steps: number; born?: number; full?: number; from?: number; id?: number; lane?: number };
/** Gilt, wenn eine Strähne nichts anderes nennt */
const PLAIN_LOCK = { more: 0, lift: 0.004, curl: 0, wave: 0.02, sunk: 0.0018, born: 0.3, full: 0.3, from: 0.55, lane: 0 };
function wreath(net: Net, head: Head): void {
  const random = rng(4711), between = (a: number, b: number) => a + (b - a) * random(), FRONT = 1.07, all = 2 * (PI - FRONT), at = (x: number) => FRONT + x * all, inside = (root: number) => clamp(root, FRONT + 0.05, 2 * PI - FRONT - 0.05), back = (root: number, much: number) => root + Math.sign(PI - root) * (much * smooth(PI, 1.4, from(root)) + 0.52 * smooth(1.95, 1.15, from(root)));
  const add = (size: Size, root: number, low: number, given: Given) => {
    const f = { ...PLAIN_LOCK, fall: back(root, 0.2), swell: size === "wide" ? 0.0026 : 0.0032, ...given }, a = from(root), id = f.id ?? random(), front = ((random() * 4 + 0.5) % 1) ** 0.6;
    const path = falling(head, { root, start: line(a) - low, fall: f.fall, to: tips(from(f.fall)) + f.more, lift: f.lift, curl: f.curl, wave: f.wave, phase: f.phase ?? between(0, 6), swell: f.swell, turns: between(4.5, 9), begin: between(0, 6.28), late: between(-0.024, 0.024), sunk: f.sunk * smooth(1.35, 1.75, a) });
    grow(net, { size, steps: f.steps, width: f.width * mix(0.55, 1, smooth(1, 1.5, a)), thick: f.thick * mix(0.85, 1, smooth(1, 1.7, a)), id, lane: f.lane, front, path, up: away, girth: taper(f.born, f.full, f.from) });
  };
  const underlay = () => {
    // Unterlage: schließt jede Lücke
    for (let i = 0; i < 40; i++) add("mid", at((i + 0.5) / 40), 0.05 + (i % 2) * 0.05, { width: 0.027, thick: 0.0026, steps: 13, lift: 0.0016, more: 0.011 + (i % 3) * 0.004, born: 0.3, full: 0.22, from: 0.78, wave: 0, swell: 0.0008, id: 0.5, sunk: 0 });
    // Hinter dem Ohr liegt eine zweite Lage darunter, sonst scheint dort Licht zwischen den Spitzen durch
    for (let i = 0; i < 20; i++) { const k = 1.72 + 0.75 * ((i >> 1) / 9), root = i % 2 ? k : 2 * PI - k; add("mid", root, 0.35, { fall: root, width: 0.024, thick: 0.0024, steps: 11, lift: 0.0008, more: 0.011, born: 0.3, full: 0.2, from: 0.85, wave: 0, swell: 0, id: 0.5, sunk: 0 }); }
    // Schläfe: Dort streicht alles nach hinten und ließe vorn Haut frei. Kurze Strähnen in Stufen untereinander schließen sie.
    for (let i = 0; i < 26; i++) { const k = 0.04 + 0.42 * ((i * 0.618) % 1), root = i % 2 ? FRONT + k : 2 * PI - FRONT - k; add("mid", root, 0.02 + 0.5 * (i / 26), { fall: back(root, 0.14), width: 0.014, thick: 0.0034, steps: 11, lift: 0.003, more: between(-0.002, 0.012), born: 0.12, full: 0.45, from: 0.5, wave: 0, swell: 0.0008, id: 0.5 + between(-0.12, 0.12), sunk: 0 }); }
  };
  const tufts = () => {
    // Büschel: je zwei breite Bahnen und drei Strähnen, die zur selben Spitze laufen
    const COUNT = 19;
    for (let i = 0; i < COUNT; i++) {
      const root = at((i + 0.5) / COUNT), tip = back(root, between(0.12, 0.26)), more = between(-0.007, 0.008), curl = between(-0.002, 0.004), phase = i * 0.7, high = i % 2 ? 0.0066 : 0.0042, id = between(0.3, 0.7), lane = between(-0.03, 0.03);
      for (const k of [-0.085, 0.07]) add("wide", inside(root + k), between(0, 0.26), { fall: tip + k * 0.42, width: between(0.027, 0.033), thick: 0.0056, steps: 17, lift: high, more: more + between(0.006, 0.014), curl, phase, born: 0.07, full: 0.5, from: 0.62, id, lane });
      for (let j = 0; j < 7; j++) { const k = between(-0.18, 0.18), slim = j > 2; add("mid", inside(root + k), between(-0.02, 0.3), { fall: tip + k * 0.4, width: slim ? between(0.0035, 0.006) : between(0.007, 0.011), thick: slim ? 0.0022 : between(0.003, 0.004), steps: slim ? 13 : 15, lift: high + between(0.002, 0.0044), more: more + between(-0.005, 0.008), curl: curl + 0.001, phase, born: 0.06, full: 0.5, id: id + between(-0.14, 0.14), lane: lane + between(-0.035, 0.035) }); }
      add("fine", inside(root + between(-0.12, 0.12)), between(0, 0.2), { fall: tip + between(-0.1, 0.1), width: between(0.0014, 0.0024), thick: 0.0011, steps: 13, lift: high + between(0.004, 0.0065), more: more + between(-0.004, 0.018), curl: curl + 0.002, phase });
    }
  };
  const hairline = () => {
    // Auslauf zur Glatze: kurze feine Härchen, die sich an die Haut legen
    for (let i = 0; i < 96; i++) { const root = at((i + between(0.1, 0.9)) / 96), a = from(root), start = line(a) + between(-0.02, 0.085); grow(net, { size: "fine", steps: 7, width: between(0.0018, 0.0036), thick: 0.0007, id: 0.5, lane: 0, path: ((f) => (t: number) => { const lat = start - t * f.long, turn = f.root + t * f.side; return head.at(turn, lat, 0.0004 + 0.0032 * t); })({ root, long: between(0.26, 0.46), side: Math.sign(PI - root) * (between(0.02, 0.12) * smooth(PI, 2.4, a) + 0.3 * smooth(1.95, 1.15, a)) }), up: away, girth: taper(0.1, 0.45, 0.6) }); }  };
  underlay(); tufts(); hairline();
}
/** Quer über die Glatze gekämmt: von seiner linken Schläfe nach rechts, oben am höchsten */
function combed(net: Net, head: Head): void {
  const random = rng(815), between = (a: number, b: number) => a + (b - a) * random();
  const over = (from: Vector3, mid: Vector3, to: Vector3, lift: number) => (t: number): Vector3 => { const d = from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(mid, 2 * t * (1 - t)).addScaledVector(to, t * t).normalize(), turn = Math.atan2(d.x, d.z), lat = Math.asin(clamp(d.y, -1, 1)); return head.at(turn, lat, 0.0012 + lift * Math.sin(PI * clamp(t * 0.96 + 0.04)) ** 1.5); };
  const dir = (turn: number, lat: number) => v3(Math.sin(turn) * Math.cos(lat), Math.sin(lat), Math.cos(turn) * Math.cos(lat));
  // Von vorn liegen sie flach am Schädel, damit die Glatze ihren Umriss behält. Zwischen ihnen scheint die Haut durch.
  const comb = (k: number, size: Size, width: number, thick: number, lift: number, from2: number) => {
    const root = -mix(1.42, 2.4, k), low = between(0.02, 0.16);
    grow(net, { size, steps: 22, width, thick, id: random(), path: over(dir(root, line(-root) - low), dir(mix(-0.55, -2.75, k) + between(-0.1, 0.1), mix(1.2, 1.38, Math.sin(PI * clamp(k)))).multiplyScalar(1.5), dir(mix(1.12, 2.1, k) + between(-0.12, 0.12), 0.84 + between(-0.2, 0.14)), lift), up: away2, girth: taper(0.25, 0.3, from2) });
  };
  for (let i = 0; i < 7; i++) comb(clamp((i + between(0.1, 0.9)) / 7), "mid", between(0.0028, 0.0046), 0.0017, between(0.0008, 0.0022), 0.3);
  for (let i = 0; i < 12; i++) comb((i + random()) / 12, "fine", between(0.001, 0.0018), 0.0008, between(0.001, 0.0034), 0.4);
}
const away2 = (p: Vector3): Vector3 => p.clone().sub(CROWN).normalize();

/** Schnauzbart: von der Mitte unter der Nase nach außen, über den Mundwinkel hinab, die Spitzen leicht aufgestellt */
function moustache(net: Net, head: Head): void {
  const random = rng(97), between = (a: number, b: number) => a + (b - a) * random();
  const hair = (size: Size, side: number, k: number, more: { width: number; thick: number; steps: number; lift: number; far: number; from?: number }) => {
    const root = more.from ?? 0, path = (t: number): Vector3 => { const s = mix(root, more.far, t), x = side * (0.0008 + 0.0515 * s), y = 1.4415 - 0.0185 * k * (1 - 0.72 * s ** 1.6) + 0.004 * Math.sin(PI * clamp(s * 1.1)) - 0.0335 * s ** 1.9 + 0.006 * smooth(0.85, 1.12, s), z = head.face(x, Math.min(y, 1.438)); return v3(x, y, z + more.lift * Math.sin(PI * clamp(0.16 + s * 0.8)) ** 0.8 + 0.0012); };
    grow(net, { size, steps: more.steps, width: more.width, thick: more.thick, id: 0.5 + between(-0.2, 0.2), lean: 0.62 + between(-0.14, 0.14), path, up: (p) => v3(p.x * 0.55, 0.03 - 0.02 * k, 0.1).normalize(), girth: taper(0.55, 0.3, 0.46) });
  };
  for (const side of [1, -1]) {
    for (let i = 0; i < 6; i++) hair("wide", side, i / 5, { width: 0.0074, thick: 0.0044, steps: 13, lift: 0.0046 + 0.0026 * Math.sin((PI * i) / 5) + (i % 2) * 0.0012, far: 1.04 - 0.045 * Math.abs(i - 2) });
    for (let i = 0; i < 16; i++) hair("mid", side, ((i * 0.618) % 1) * 1.1, { width: between(0.0024, 0.0038), thick: 0.0032, steps: 12, lift: between(0.0078, 0.0112), far: between(0.7, 1.02), from: between(0, 0.2) });
    for (let i = 0; i < 12; i++) hair("fine", side, between(-0.06, 1.2), { width: between(0.0011, 0.0018), thick: 0.0009, steps: 9, lift: between(0.0095, 0.0128), far: between(0.66, 1.02), from: between(0, 0.35) });
  }
}
export function buildHair(paint: RGB, bone: (name: string) => number, skull: Head): FreshPart[] {
  const hair = new Net("haar", paint), beard = new Net("bart", paint), on = bone("head");
  wreath(hair, skull); combed(hair, skull); moustache(beard, skull);
  return [hair.part([], () => [[on, 1]]), beard.part([], () => [[on, 1]])];
}
