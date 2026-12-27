// Kurzes, alltägliches Haar: Vom Wirbel aus fällt es rundum, vorn als weicher Pony leicht zur Seite, über die Ohren und hinten gestuft in
// den Nacken. Drei Größen: breite Strähnen geben die Fläche, mittlere gliedern sie, wenige schmale laufen zur selben Spitze.
import { Vector3 } from "three";
import type { SourcePart } from "../kit/import/read.ts";
import { Net } from "../kit/figur/mesh.ts";
import { rng } from "../kit/figur/random.ts";
import { clamp, keyed, mix, smooth, v3, wrap, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import { strand, THREAD, type Ring } from "../kit/figur/strands.ts";

const C = v3(0, 1.5, -0.006), PI = Math.PI;
/** Schädel der Lieferung, je Richtung der äußerste Punkt, in einem Raster aus Winkel und Höhe */
function skullOf(face: SourcePart): (d: Vector3) => number {
  const COLS = 72, ROWS = 48, far = new Float32Array((COLS + 1) * (ROWS + 1)), a = v3(0, 0, 0), b = v3(0, 0, 0), c = v3(0, 0, 0), { position, index } = face;
  const cell = (d: Vector3) => [((Math.atan2(d.x, d.z) + PI) / (2 * PI)) * COLS, (Math.acos(clamp(d.y, -1, 1)) / PI) * ROWS] as const;
  for (let t = 0; t < index.length; t += 3) {
    a.fromArray(position, index[t]! * 3).sub(C); b.fromArray(position, index[t + 1]! * 3).sub(C); c.fromArray(position, index[t + 2]! * 3).sub(C);
    // Kein Gesicht unter dem Haar: Kinn und Hals zählen nicht
    if (a.y < -0.09) continue;
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [0.33, 0.33], [0.5, 0], [0, 0.5], [0.5, 0.5]] as const) { const p = a.clone().multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v), r = p.length(), [x, y] = cell(p.divideScalar(r)); for (const i of [Math.floor(x), Math.ceil(x)]) for (const j of [Math.floor(y), Math.ceil(y)]) { const k = j * (COLS + 1) + i; if (r > far[k]!) far[k] = r; } }
  }
  return (d) => { const [x, y] = cell(d), i = Math.min(COLS - 1, Math.floor(x)), j = Math.min(ROWS - 1, Math.floor(y)), at = (m: number, n: number) => far[n * (COLS + 1) + m]!; return mix(mix(at(i, j), at(i + 1, j), x - i), mix(at(i, j + 1), at(i + 1, j + 1), x - i), y - j); };
}
/** Winkel um den Kopf, 0 vorn, ±π hinten */
const turnOf = (d: { x: number; z: number }): number => Math.atan2(d.x, d.z);
/**
 * Hülle des Haars um die Kopfmitte. Sie folgt dem Schädel: am Scheitel locker, an der Schläfe und im Nacken eng, wie bei einem kurzen
 * Schnitt. Stünde sie unten ab, läse man einen Topf.
 */
function hull(d: Vector3): number {
  const low = Math.max(0, -d.y), back = Math.max(0, -d.z), side = Math.abs(d.x), under = mix(mix(0.12, 0.101, side ** 2), 0.079, smooth(0.05, 0.75, back));
  const bone = 1 / Math.hypot(d.x / 0.1135, d.y / (d.y > 0 ? 0.1215 : under), d.z / (d.z > 0 ? 0.1045 : 0.0985));
  return bone + 0.0062 + 0.0058 * smooth(-0.05, 0.45, d.y) * smooth(0.99, 0.75, d.y) + 0.0045 * back * smooth(-0.15, 0.3, d.y) - 0.0026 * smooth(0.15, 0.55, low);
}
/** Unterkante nach dem Winkel, links negativ: Der Pony fällt schräg nach rechts, neben dem Auge läuft er in die Schläfe, über dem Ohr ein Bogen, dahinter bis in den Nacken. */
const LINE = keyed([[-PI, 1.4265], [-2.5, 1.4325], [-2.1, 1.449], [-1.82, 1.468], [-1.55, 1.4835], [-1.33, 1.483], [-1.14, 1.4755], [-0.98, 1.4865], [-0.76, 1.5045], [-0.45, 1.522], [-0.2, 1.5265], [0.15, 1.52], [0.45, 1.5115], [0.7, 1.501], [0.92, 1.487], [1.12, 1.4745], [1.33, 1.483], [1.55, 1.4835], [1.82, 1.468], [2.1, 1.449], [2.5, 1.4325], [PI, 1.4265]]);
/** Wirbel: hinter dem höchsten Punkt, ein wenig neben der Mitte */
const WHORL = v3(0.14, 0.93, -0.36).normalize();

/**
 * Mit dem Haar über dem Schädel wäre sie 1 cm größer als geliefert. Oberhalb der Stirn setzt sich deshalb alles weich ein wenig, das Haar und
 * der verdeckte Schädel darunter gleich viel: So bleibt der Schnitt, und nichts kommt hindurch.
 */
export function settled(position: Float32Array, normal: Float32Array): void {
  const FROM = 1.55, DROP = 1.274;
  for (let i = 1; i < position.length; i += 3) {
    const h = position[i]! - FROM;
    if (h <= 0) continue;
    position[i] = FROM + h - DROP * h * h;
    v3(normal[i - 1]!, normal[i]! / (1 - 2 * DROP * h), normal[i + 1]!).normalize().toArray(normal, i - 1);
  }
}

/**
 * Der Hinterkopf wölbt sich unten zum Boden und fände kein Licht, von hinten bliebe er schwarz. Normale und Faser richten sich dort deshalb
 * ein Stück auf, als fiele das Haar gerader: So reicht das Glanzband schwächer werdend bis zur Spitze, und man ahnt die Strähnen.
 */
function raised(position: Float32Array, normal: Float32Array, along: Float32Array): void {
  const UP = 0.21, KEEP = 0.3, out = v3(0, 0, 0), n = v3(0, 0, 0), t = v3(0, 0, 0);
  for (let i = 0; i < position.length; i += 3) {
    const k = (i / 3) * 4, z = position[i + 2]!, /* Am Wirbel laufen die Strähnen nach allen Seiten, dort bleibt alles */ share = smooth(-0.01, -0.05, z) * smooth(1.585, 1.55, position[i + 1]!);
    if (!share) continue;
    out.set(position[i]!, 0, z - C.z).normalize(); n.fromArray(normal, i); t.fromArray(along, k);
    // Neigung der Fläche gegen die Senkrechte, aus der Richtung der Faser: unter null zeigt sie zum Boden
    const lean = Math.atan2(t.dot(out), -t.y), turn = share * (1 - KEEP) * Math.max(0, UP - lean), c = Math.cos(turn), s = Math.sin(turn);
    for (const a of [n, t]) { const flat = a.dot(out), high = a.y; a.addScaledVector(out, flat * c - high * s - flat).setY(flat * s + high * c); }
    n.toArray(normal, i); t.toArray(along, k);
  }
}

const RINGS: Readonly<Record<"wide" | "mid" | "fine", Ring>> = {
  wide: [[-1, 0], [-0.78, 0.6], [-0.4, 0.9], [-0.1, 0.84], [0.25, 1], [0.7, 0.68], [1, 0], [0, -0.3]], mid: [[-1, 0], [-0.52, 0.74], [0, 1], [0.52, 0.74], [1, 0], [0, -0.4]], fine: THREAD,
};
type Lock = {
  size: keyof typeof RINGS; /** Ohne Rückseite: Sie liegt auf anderen Strähnen auf */ flat: boolean; steps: number; width: number; thick: number; id: number;
  /** Winkel um den Kopf, an dem die Spitze liegt, und wie weit sie über der Unterkante endet */ turn: number; up: number;
  /** Beginn auf dem Weg vom Wirbel, 0 bis 1 */ start: number;
  /** Schwung quer dazu, im Bogenmaß */ bow: number;
  /** Höhe über der Hülle, Bauch in der Mitte, Einzug an der Spitze, in Metern */ layer: number; lift: number; curl: number;
};
/** Richtung zur Spitze: der Punkt der Hülle auf dieser Höhe */
function tipOf(turn: number, y: number): Vector3 {
  const d = v3(0, 0, 0);
  let lat = 0;
  for (let i = 0; i < 12; i++) { d.set(Math.sin(turn) * Math.cos(lat), Math.sin(lat), Math.cos(turn) * Math.cos(lat)); lat = Math.asin(clamp((y - C.y) / hull(d), -0.95, 0.95)); }
  return d;
}
const slerp = (a: Vector3, b: Vector3, t: number): Vector3 => { const w = Math.acos(clamp(a.dot(b), -1, 1)); return a.clone().multiplyScalar(Math.sin((1 - t) * w) / Math.sin(w)).addScaledVector(b, Math.sin(t * w) / Math.sin(w)); };

type Head = { shell(d: Vector3): number };
/** Weg einer Strähne: im Bogen vom Wirbel zur Spitze, `off` Meter quer dazu */
function pathOf(head: Head, l: Lock): (t: number, off?: number) => Vector3 {
  const tip = tipOf(l.turn, LINE(wrap(l.turn)) + l.up), side = WHORL.clone().cross(tip).normalize();
  const way = (t: number): Vector3 => { const s = mix(l.start, 1, t); return slerp(WHORL, tip, mix(0.02, 1, s)).addScaledVector(side, l.bow * Math.sin(PI * Math.min(1, s * 1.02)) * smooth(0, 0.35, s)).normalize(); };
  return (t, off = 0) => {
    const d = way(t), e = 0.02, ahead = way(Math.min(1, t + e)).sub(way(Math.max(0, t - e))).normalize(), across = ahead.clone().cross(d).normalize();
    const p = d.clone().addScaledVector(across, (-off) / 0.12).normalize(), r = head.shell(p) + l.layer * smooth(0, 0.3, t) + l.lift * Math.sin(PI * clamp(t * 0.95)) - l.curl * smooth(0.6, 1, t) ** 1.6 - 0.0055 * smooth(0.16, 0, t);
    return C.clone().addScaledVector(p, r);
  };
}
/** Fäden, Wurzel und Spitze zählen über alle Strähnen hinweg. Begänne jede für sich, stünden sie wie Schindeln übereinander. */
function placed(net: Net, from: number): void {
  for (let k = from; k < net.count; k++) {
    const d = v3(net.position[k * 3]!, net.position[k * 3 + 1]!, net.position[k * 3 + 2]!).sub(C).normalize(), turn = turnOf(d), tip = tipOf(turn, LINE(turn)), whole = Math.acos(clamp(WHORL.dot(tip), -1, 1)), done = clamp(Math.acos(clamp(WHORL.dot(d), -1, 1)) / whole);
    net.second[k * 2] = done; net.uv[k * 2] = done * whole * 0.12;
  }
}
function grow(net: Net, head: Head, l: Lock): void {
  const path = pathOf(head, l), from = net.count;
  let length = 0;
  for (let k = 0; k < 8; k++) length += path(k / 8).distanceTo(path((k + 1) / 8));
  strand(net, { ring: l.flat && l.size !== "fine" ? RINGS[l.size].slice(0, -1) : RINGS[l.size], steps: l.steps, length, id: l.id, open: l.flat, paint: net.paint }, (k) => {
    // Zur Spitze hin stehen die Schnitte dichter, dort rundet sie sich
    const t = 1 - (1 - k / l.steps) ** 1.25, along = path(Math.min(1, t + 0.02)).sub(path(Math.max(0, t - 0.02))).normalize(), born = l.start < 0.08 ? 0.35 : 0.12, wideFrom = l.size === "wide" ? 0.5 : 0.35;
    // Die Spitze läuft rund zu: Lange Nadeln am Rand wirkten wie Fransen
    const taper = mix(born, 1, smooth(0, 0.42, t)) * Math.max(0.04, (1 - clamp((t - wideFrom) / (1.02 - wideFrom)) ** 2.1) ** 0.85), half = l.width * 0.5 * taper, high = l.thick * mix(0.4, 1, smooth(0, 0.3, t)) * Math.max(0.1, 1 - smooth(0.62, 1.03, t));
    const corner = (a: number, b: number) => {
      const q = path(t, a * half), raw = q.clone().sub(C).normalize(), up = raw.addScaledVector(along, -raw.dot(along)).normalize(), across = new Vector3().crossVectors(up, along);
      return [q.addScaledVector(up, b * high), b < 0 ? up.clone().negate() : up.clone().addScaledVector(across, a * (l.size === "wide" ? 0.46 : 0.62)).normalize()] as const;
    };
    return { t, along, half, corner };
  });
  placed(net, from);
}
/** Geschlossene Lage darunter mit derselben Faserrichtung, damit nirgends Haut blitzt */
function underlay(net: Net, head: Head): void {
  const COLS = 84, ROWS = 20, base = net.count, at = (i: number, j: number) => { const turn = -PI + (i / COLS) * 2 * PI, tip = tipOf(turn, LINE(turn) + mix(0.0125, 0.024, smooth(1.25, 0.9, Math.abs(turn)))), d = slerp(WHORL, tip, mix(0.004, 1, j / ROWS)); return C.clone().addScaledVector(d, head.shell(d) - 0.0028 - 0.003 * smooth(0.8, 1, j / ROWS)); };
  for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
    const p = at(i, j), down = at(i, Math.min(ROWS, j + 1)).sub(at(i, Math.max(0, j - 1))).normalize(), n = p.clone().sub(C).normalize();
    net.point(p, n.addScaledVector(down, -n.dot(down)).normalize(), [0, (i / COLS) * 0.6], [0, 0.5]); net.along.push(down.x, down.y, down.z, 1);
  }
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const a = base + j * (COLS + 1) + i, c = a + COLS + 1; net.index.push(a, c, a + 1, a + 1, c, c + 1); }
  placed(net, base);
}

type Between = (a: number, b: number) => number;
/** Oben hebt sich hier und da ein Büschel, sonst wäre der Umriss glatt wie ein Helm */
const airyTuft = (i: number, between: Between): number => between(0.0008, i % 3 === 1 ? 0.0075 : 0.003);
/** Einzelne Büschel stehen an der Spitze einen Hauch ab, die übrigen legen sich an */
const curled = (i: number, nape: number, between: Between): number => (i % 5 === 2 && nape < 0.5 ? between(-0.0028, -0.0012) : between(0.0005, 0.0032));

export function buildHair(paint: RGB, bone: number, face: SourcePart): FreshPart {
  const net = new Net("haar", paint), next = rng(77), between = (a: number, b: number) => a + (b - a) * next(), skull = skullOf(face), head: Head = { shell: (d) => Math.max(hull(d), skull(d) + 0.0042) };
  const add = (l: Omit<Lock, "id">, id = next()) => grow(net, head, { ...l, id });
  underlay(net, head);
  // Rundum Büschel in drei Stufen wie Schuppen: Die unterste reicht bis zur Kante, jede weitere endet höher und liegt auf der vorigen
  const TIERS = [{ count: 28, up: 0, start: 0.3, layer: 0, turn: 0.5 }, { count: 22, up: 0.014, start: 0.1, layer: 0.0024, turn: 0.1 }, { count: 15, up: 0.037, start: 0, layer: 0.0044, turn: 0.35 }];
  for (const { count, up, start, layer, turn: shift } of TIERS) for (let i = 0; i < count; i++) {
    const step = (2 * PI) / count, at = -PI + (i + shift + between(-0.16, 0.16)) * step, off = Math.abs(at), front = smooth(1.15, 0.55, off), nape = smooth(1.9, 2.6, off);
    // Vorn fällt der Pony schräg zur Seite, an der Schläfe streicht es nach hinten, im Nacken gerade hinab
    const turn = at + 0.2 * front * smooth(-0.95, 0.15, at) + Math.sign(at) * 0.13 * smooth(0.95, 1.3, off) * smooth(2.4, 1.6, off) + between(-0.03, 0.03), bow = mix(0.07 * Math.sign(at) * smooth(0.7, 1.5, off) * smooth(PI, 2.2, off), -0.2 * smooth(-1, 0, at), front) + between(-0.03, 0.03), more = up * mix(1, 0.5, front) * mix(1, 2.1, nape) + between(-0.004, 0.006) * mix(1, 1.5, Math.max(front, nape)), /* Verschiebt das Glanzband: hinten darf es weiter streuen, vorn ergäbe das Flecken */ id = 0.5 + between(-0.5, 0.5) * mix(0.42, 0.64, nape), airy = up && nape < 0.5 ? airyTuft(i, between) : 0.0016, rise = (layer + (i % 2) * 0.0013) * mix(1, 0.6, nape), curl = curled(i, nape, between);
    const piece = (k: number, merge: number, l: Pick<Lock, "size" | "steps" | "width" | "thick"> & { more: number; high: number; from?: number }) => {
      const { more: longer, high, from, ...form } = l;
      add({ ...form, flat: up > 0 || form.size !== "wide", turn: turn + k * step * (1 - merge), up: more + longer, start: from ?? start, bow: bow + k * step * 0.3 * merge, layer: rise + high, lift: airy, curl: curl + between(0, 0.001) }, clamp(id + between(-0.14, 0.14)));
    };
    for (const k of [-0.36, 0.36]) piece(k, mix(0.3, 0.5, front), { size: "wide", steps: 10, width: 0.03, thick: 0.0042, more: between(0.002, 0.007), high: 0 });
    piece(between(-0.12, 0.12), 0.7, { size: "wide", steps: 11, width: 0.021, thick: 0.0048, more: -0.001, high: 0.001 });
    for (let m = 0; m < 3; m++) piece(between(-0.75, 0.75), 0.62, { size: "mid", steps: 9, width: between(0.006, 0.01), thick: between(0.0026, 0.0036), more: between(-0.004, 0.012), high: between(0.0012, 0.0028), from: Math.max(start, between(0.12, 0.45)) });
    if (i % 3 === 1) piece(between(-0.8, 0.8), 0.5, { size: "fine", steps: 8, width: 0.0019, thick: 0.0009, more: between(0, 0.012), high: 0.0036, from: between(0.35, 0.6) });
  }
  const part = net.part([], () => [[bone, 1]]);
  settled(part.position, part.normal);
  raised(part.position, part.normal, part.along!);
  return part;
}
