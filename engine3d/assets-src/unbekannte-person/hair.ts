// Kurzes, alltägliches Haar: Vom Wirbel aus fällt es rundum, vorn als weicher Pony leicht zur Seite, über die Ohren und hinten gestuft in
// den Nacken. Drei Größen: breite Strähnen geben die Fläche, mittlere gliedern sie, wenige schmale laufen zur selben Spitze.
import { Vector3 } from "three";
import type { SourcePart } from "../kit/import/read.ts";
import { Net } from "../kit/figur/mesh.ts";
import { rng } from "../kit/figur/random.ts";
import { clamp, keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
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
/** Hülle des Haars um die Kopfmitte: rund, hinten mit etwas Fülle, im Nacken eng */
function hull(d: Vector3): number {
  const low = Math.max(0, -d.y), back = Math.max(0, -d.z), r = 1 / Math.hypot(d.x / 0.1245, d.y / (d.y > 0 ? 0.1235 : 0.142), d.z / (d.z > 0 ? 0.1125 : 0.121));
  return r - 0.012 * low * back + 0.003 * smooth(0.2, 0.7, d.y) * back;
}
/** Unterkante nach dem Winkel von vorn: Pony, Schläfe, Bogen über dem Ohr, Nacken */
const LINE = keyed([[0, 1.5215], [0.3, 1.519], [0.55, 1.5095], [0.78, 1.49], [0.98, 1.4665], [1.16, 1.4515], [1.34, 1.4555], [1.55, 1.4625], [1.78, 1.4525], [2.05, 1.436], [2.45, 1.4235], [PI, 1.4175]]);
/** Wirbel: hinter dem höchsten Punkt, ein wenig neben der Mitte */
const WHORL = v3(0.14, 0.93, -0.36).normalize();

const RINGS: Readonly<Record<"wide" | "mid" | "fine", Ring>> = {
  wide: [[-1, 0], [-0.78, 0.6], [-0.4, 0.9], [-0.1, 0.84], [0.25, 1], [0.7, 0.68], [1, 0], [0, -0.3]], mid: [[-1, 0], [-0.52, 0.74], [0, 1], [0.52, 0.74], [1, 0], [0, -0.4]], fine: THREAD,
};
type Lock = {
  size: keyof typeof RINGS; steps: number; width: number; thick: number; id: number;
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
  const tip = tipOf(l.turn, LINE(Math.abs(l.turn)) + l.up), side = WHORL.clone().cross(tip).normalize();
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
    const d = v3(net.position[k * 3]!, net.position[k * 3 + 1]!, net.position[k * 3 + 2]!).sub(C).normalize(), turn = turnOf(d), tip = tipOf(turn, LINE(Math.abs(turn))), whole = Math.acos(clamp(WHORL.dot(tip), -1, 1)), done = clamp(Math.acos(clamp(WHORL.dot(d), -1, 1)) / whole);
    net.second[k * 2] = done; net.uv[k * 2] = done * whole * 0.12;
  }
}
function grow(net: Net, head: Head, l: Lock): void {
  const path = pathOf(head, l), from = net.count;
  let length = 0;
  for (let k = 0; k < 8; k++) length += path(k / 8).distanceTo(path((k + 1) / 8));
  strand(net, { ring: RINGS[l.size], steps: l.steps, length, id: l.id, open: l.size === "fine", paint: net.paint }, (k) => {
    const t = k / l.steps, along = path(Math.min(1, t + 0.02)).sub(path(Math.max(0, t - 0.02))).normalize(), born = l.start < 0.08 ? 0.35 : 0.12, wideFrom = l.size === "wide" ? 0.52 : 0.38;
    // Die Spitze läuft weich zu, nicht als Dreieck
    const taper = mix(born, 1, smooth(0, 0.42, t)) * Math.max(0.03, 1 - smooth(wideFrom, 1.04, t) ** 1.5), half = l.width * 0.5 * taper, high = l.thick * mix(0.4, 1, smooth(0, 0.3, t)) * Math.max(0.1, 1 - smooth(0.62, 1.03, t));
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
  const COLS = 84, ROWS = 20, base = net.count, at = (i: number, j: number) => { const turn = -PI + (i / COLS) * 2 * PI, tip = tipOf(turn, LINE(Math.abs(turn)) + 0.0125), d = slerp(WHORL, tip, mix(0.004, 1, j / ROWS)); return C.clone().addScaledVector(d, head.shell(d) - 0.0028 - 0.003 * smooth(0.8, 1, j / ROWS)); };
  for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
    const p = at(i, j), down = at(i, Math.min(ROWS, j + 1)).sub(at(i, Math.max(0, j - 1))).normalize(), n = p.clone().sub(C).normalize();
    net.point(p, n.addScaledVector(down, -n.dot(down)).normalize(), [0, (i / COLS) * 0.6], [0, 0.5]); net.along.push(down.x, down.y, down.z, 1);
  }
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const a = base + j * (COLS + 1) + i, c = a + COLS + 1; net.index.push(a, c, a + 1, a + 1, c, c + 1); }
  placed(net, base);
}

export function buildHair(paint: RGB, bone: number, face: SourcePart): FreshPart {
  const net = new Net("haar", paint), next = rng(77), between = (a: number, b: number) => a + (b - a) * next(), skull = skullOf(face), head: Head = { shell: (d) => Math.max(hull(d), skull(d) + 0.0042) };
  const add = (l: Omit<Lock, "id">, id = next()) => grow(net, head, { ...l, id });
  underlay(net, head);
  // Rundum Büschel in zwei Stufen: die untere reicht bis zur Kante, die obere endet darüber und liegt auf
  const TIERS = [{ count: 25, up: 0, start: 0.05, layer: 0, turn: 0.5 }, { count: 21, up: 0.026, start: 0, layer: 0.0032, turn: 0.1 }];
  for (const { count, up, start, layer, turn: shift } of TIERS) for (let i = 0; i < count; i++) {
    const step = (2 * PI) / count, at = -PI + (i + shift) * step, off = Math.abs(at), front = smooth(1.05, 0.6, off);
    // Vorn fällt der Pony leicht zur Seite, an der Schläfe streicht es nach hinten, im Nacken gerade hinab
    const turn = at + 0.1 * front + Math.sign(at) * 0.09 * smooth(0.8, 1.25, off) * smooth(2.4, 1.6, off), bow = mix(0.05 * Math.sign(at) * smooth(0.6, 1.5, off) * smooth(PI, 2.2, off), -0.13, front), more = up * mix(1, 0.62, front) + between(-0.0035, 0.0045), id = between(0.3, 0.7), rise = layer + (i % 2) * 0.0012;
    const piece = (k: number, merge: number, l: Pick<Lock, "size" | "steps" | "width" | "thick"> & { more: number; high: number; from?: number }) => {
      const { more: longer, high, from, ...form } = l;
      add({ ...form, turn: turn + k * step * (1 - merge), up: more + longer, start: from ?? start, bow: bow + k * step * 0.3 * merge, layer: rise + high, lift: 0.0018, curl: between(0.0015, 0.0045) }, clamp(id + between(-0.14, 0.14)));
    };
    for (const k of [-0.36, 0.36]) piece(k, 0.3, { size: "wide", steps: 15, width: 0.03, thick: 0.0048, more: between(0.002, 0.008), high: 0 });
    piece(between(-0.12, 0.12), 0.7, { size: "wide", steps: 16, width: 0.021, thick: 0.0056, more: 0, high: 0.0012 });
    for (let m = 0; m < 4; m++) piece(between(-0.75, 0.75), 0.62, { size: "mid", steps: 13, width: between(0.0055, 0.0095), thick: between(0.0028, 0.004), more: between(-0.004, 0.012), high: between(0.0014, 0.0032), from: between(0.12, 0.45) });
    if (i % 2) piece(between(-0.8, 0.8), 0.5, { size: "fine", steps: 10, width: 0.0019, thick: 0.0009, more: between(-0.002, 0.012), high: 0.0042, from: between(0.3, 0.6) });
  }
  return net.part([], () => [[bone, 1]]);
}
