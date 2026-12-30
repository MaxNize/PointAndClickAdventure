// Honors Hose: gebügeltes Schultuch mit schmaler Falte vorn und hinten. Vom Bund fällt sie schlicht und glatt, die Knie sind ein wenig ausgebeult, unten
// staucht sich der Saum auf dem Schuh. Jedes Bein ist eine Bahn vom Bund bis zum Saum, oben ist ihr Querschnitt das halbe Becken.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, smooth, v3, wrap, type FreshPart, type RGB, type Surface } from "../kit/figur/shape.ts";
import type { SourcePart } from "../kit/import/read.ts";
import { bell, joined, only, TAU } from "./body.ts";

/** Bein der Lieferung: Höhe, Halbmesser, Mitte in x und z */
const LEG = [[0.085, 0.0326, 0.053, 0.0012], [0.11, 0.0312, 0.053, 0.0004], [0.14, 0.0294, 0.0528, -0.0008], [0.2, 0.0284, 0.0525, -0.0018], [0.28, 0.0298, 0.0525, -0.0026], [0.34, 0.0316, 0.0525, -0.0022], [0.4, 0.0318, 0.0525, -0.0004], [0.46, 0.0328, 0.0524, 0.0024], [0.5, 0.0338, 0.0522, 0.0036], [0.54, 0.0336, 0.0519, 0.0034], [0.6, 0.0349, 0.0512, 0.0027], [0.68, 0.0378, 0.0501, 0.0021], [0.76, 0.0404, 0.0488, 0.0004], [0.82, 0.0426, 0.0472, -0.0014], [0.86, 0.0445, 0.0452, -0.0026], [0.89, 0.0452, 0.0446, -0.003]] as const;
const [thick, midX, midZ] = [1, 2, 3].map((k) => keyed(LEG.map((c) => [c[0], c[k]!] as const))) as [(y: number) => number, (y: number) => number, (y: number) => number];
/** Becken: Höhe, halbe Breite, Tiefe hinten und vorn */
const PELVIS = [[0.85, 0.0898, 0.0492, 0.0454], [0.88, 0.0876, 0.0502, 0.0464], [0.9, 0.0808, 0.0514, 0.0477], [0.92, 0.0728, 0.0524, 0.0489], [0.94, 0.0688, 0.053, 0.0493], [0.965, 0.0668, 0.05, 0.049]] as const;
const [wide, rear, fore] = [1, 2, 3].map((k) => keyed(PELVIS.map((c) => [c[0], c[k]!] as const))) as [(y: number) => number, (y: number) => number, (y: number) => number];

/** So weit greifen beide Hälften in der Körpermitte übereinander: Auch wenn die Hüfte schwingt, klafft dort nichts */
const LAP = 0.002, /** Die Kante taucht dabei ein wenig ab, so treffen sich die Hälften in einer geraden Linie */ DIP = 0.0014;
/** Weg von der Beinmitte bis zum Rand des halben Beckens in Richtung `a`. An der Körpermitte steht eine Wand */
function halfPelvis(a: number, y: number): number {
  const cx = midX(y), cz = midZ(y), dx = Math.sin(a), dz = Math.cos(a), deep = cz > 0 || dz > 0 ? fore(y) : rear(y), p = (dx / wide(y)) ** 2 + (dz / deep) ** 2, q = (cx * dx) / wide(y) ** 2 + (cz * dz) / deep ** 2, r = (cx / wide(y)) ** 2 + (cz / deep) ** 2 - 1;
  const out = (-q + Math.sqrt(Math.max(0, q * q - p * r))) / p;
  return dx < -1e-4 ? Math.min(out, (cx + LAP) / -dx) : out;
}
/** Richtung der Naht vorn und hinten in der Körpermitte: Dort liegt immer eine Spalte */
const corner = (y: number, front: boolean): number => mix(front ? -0.86 : -2.28, Math.atan2(-midX(y) - LAP, (front ? fore(y) : -rear(y)) - midZ(y)), smooth(0.826, 0.872, y));
/** Spalten: ihr Winkel um das Bein. 0 vorn auf der Bügelfalte, π/2 außen */
function angle(u: number, y: number): number {
  const nodes = [[0, 0], [0.5, Math.PI], [0.64, TAU + corner(y, false)], [0.86, TAU + corner(y, true)], [1, TAU]] as const, i = Math.max(0, nodes.findIndex((n) => n[0] >= u) - 1), [a, b] = [nodes[i]!, nodes[i + 1]!], k = (u - a[0]) / (b[0] - a[0]);
  // An den Bügelfalten dichter
  return mix(a[1], b[1], [k + 0.1 * -Math.sin(k * TAU), k ** 1.5, k, 1 - (1 - k) ** 1.5][i]!);
}
/** Zugabe vorn und hinten in Millimetern: Damit fällt das Tuch vom Bund bis zum Oberschenkel in einer Linie */
const fallFront = keyed([[0.81, 0], [0.82, 0.7], [0.83, 1.2], [0.84, 2.1], [0.85, 2.9], [0.86, 3], [0.87, 2.4], [0.88, 2.2], [0.89, 2.4], [0.9, 2.4], [0.91, 1.3], [0.92, 0.5], [0.93, 0]]);
const fallBack = keyed([[0.62, 0], [0.7, 0.55], [0.76, 1.5], [0.8, 0.96], [0.82, 1.45], [0.84, 2.2], [0.85, 2.9], [0.86, 2.9], [0.87, 2.5], [0.88, 2.8], [0.89, 3.2], [0.9, 2.8], [0.91, 1.2], [0.92, 0.4], [0.93, 0]]);
const HEM = 0.0875, WAIST = 0.955, BREAK = 0.1465;
/** Bügelfalte: schmal und weich */
const pressed = (turn: number, at: number): number => Math.exp((0.03 - Math.hypot(wrap(turn - at), 0.03)) / 0.085);
const wildAt = (turn: number, y: number, s: number): number => noise3(Math.sin(turn) * 1.6 + s * 4, y * 15, Math.cos(turn) * 1.6);
/** Stauchfalte: runder Rücken, enges, aber nicht spitzes Tal. −0,6 bis 0,4 */
const tuck = (x: number): number => Math.abs(Math.sin(x)) ** 1.15 - 0.6;
/** Falten, die das Tragen macht. In der Kniekehle wenige tiefe Querfalten, die schräg nach vorn unten auslaufen, am Saum die Stauchung über dem Schuh, dazwischen lange weiche Züge */
function creases(turn: number, y: number, s: number): number {
  const front = Math.max(0, Math.cos(turn)), back = Math.max(0, -Math.cos(turn)), flank = Math.abs(Math.sin(turn)), wild = wildAt(turn, y, s);
  const hollow = 0.0066 * bell(y, 0.486, 0.046) * tuck(y * 98 + 0.8 * Math.sin(turn) * s + 0.8 * wild) * back ** 0.7 + 0.0034 * bell(y, 0.474, 0.05) * tuck(y * 82 + 1.5 * Math.abs(turn) + wild) * flank * (1 - back);
  const snap = -0.0072 * bell(y, BREAK + 0.008 * Math.sin(turn + s), 0.011) * front ** 1.5 + 0.0046 * bell(y, BREAK - 0.024, 0.014) * front, stack = 0.0052 * smooth(0.225, 0.14, y) * smooth(HEM, HEM + 0.02, y) * tuck(y * 86 + 1.5 * Math.sin(turn + s * 0.8) + 0.6 * wild) * (0.45 + 0.55 * flank);
  const drape = 0.0044 * smooth(0.79, 0.68, y) * smooth(0.2, 0.3, y) * fold(turn * 1.5 + y * 13 * s + wild * 0.9) * (1 - 0.7 * pressed(turn, 0) - 0.7 * pressed(turn, Math.PI));
  return hollow + snap + stack + drape;
}
/** Höhe der Falte an einem Punkt der fertigen Hose, in Metern: über 0 ein Rücken, darunter ein Tal */
export function creaseAt(x: number, y: number, z: number): number {
  const s = x < 0 ? -1 : 1, a = Math.atan2(Math.abs(x) - midX(y), z - midZ(y)), high = y - smooth(0.16, HEM, y) * (0.0085 * Math.cos(a) - 0.0015);
  return creases(a, high, s);
}
/** Falten und Nähte, `a` wie oben, `s` 1 für das Bein bei +x */
function relief(a: number, y: number, s: number): number {
  const turn = wrap(a), front = Math.max(0, Math.cos(turn)), back = Math.max(0, -Math.cos(turn)), wild = wildAt(turn, y, s), leg = smooth(0.9, 0.84, y);
  // Am Knie ist die Bügelfalte flacher. Über dem Oberschenkel läuft sie aus
  const worn = 1 - 0.45 * bell(y, 0.497, 0.035), press = 0.003 * worn * smooth(0.83, 0.62, y) * (pressed(turn, 0) + 0.85 * pressed(turn, Math.PI)) - 0.0004 * leg;
  // Knie: vorn leicht ausgebeult
  const knee = 0.0032 * bell(y, 0.512, 0.044) * front ** 1.4 - 0.0016 * bell(y, 0.462, 0.02) * front;
  // Das Tuch fällt vom Bund gerade am Bein hinab, ohne Falte dazwischen
  const plain = (front * fallFront(y) + back * fallBack(y)) / 1000;
  // Seitennaht bis zum Saum
  const side = -0.0009 * bell(turn, 1.62, 0.028) * smooth(0.9, 0.88, y);
  const hem = -0.001 * bell(y, HEM + 0.0155, 0.0012) + 0.0006 * smooth(HEM + 0.0155, HEM + 0.012, y);
  return press + knee + plain + side + hem + creases(turn, y, s) + 0.0006 * wild;
}
/** Punkt auf der Hose: `a` Winkel um das Bein, 0 vorn, π/2 außen */
function clothAt(s: number, a: number, y: number, lift = 0): Vector3 {
  const up = smooth(0.826, 0.882, y), near = Math.min(...[true, false].map((front) => Math.abs(wrap(a - corner(y, front))))), center = up * smooth(0.4, 0.04, near);
  const r = mix(thick(y), halfPelvis(a, y), up) + relief(a, y, s) * (1 - smooth(0.88, 0.94, y) * 0.6) * (1 - center) + lift, x = midX(y) + Math.sin(a) * r, deep = midZ(y) + Math.cos(a) * r, z = deep - Math.sign(deep) * DIP * smooth(0.0012, -LAP, x) * smooth(0.012, 0.03, Math.abs(deep));
  // Der Saum liegt vorn auf dem Spann und reicht hinten tiefer
  return v3(s * Math.max(x, -LAP), y + smooth(0.16, HEM, y) * (0.0085 * Math.cos(a) - 0.0015), z);
}
/** Bahn eines Beins: `u` 0 vorn, außen herum nach hinten, `v` 0 am Bund, 1 am Saum */
const legAt = (s: number): Surface => (u, v) => { const y = rows(v); return clothAt(s, angle(u, y), y); };
/** Taschenrand: doppelt gelegtes Tuch entlang des schrägen Eingriffs, oben und unten verriegelt */
function pocket(net: Net, s: number): void {
  const line = (y: number) => 1.06 - (y - 0.872) * 12;
  net.cloth(5, 24, (u, v) => { const y = mix(0.915, 0.842, v), k = s > 0 ? u : 1 - u; return clothAt(s, line(y) + (k - 0.5) * 0.115, y, (0.0012 + 0.0009 * bell(k, 0.1, 0.2)) * (1 - 0.8 * smooth(0.88, 1, v)) - 0.0007 * bell(k, 0.72, 0.12)); }, { thick: 0.0018, open: "ous" });
}
/** Reihen: an Schritt, Knie und Saum dicht */
const rows = keyed([[0, WAIST], [0.06, 0.918], [0.24, 0.835], [0.4, 0.66], [0.52, 0.55], [0.7, 0.42], [0.82, 0.24], [0.9, 0.165], [1, HEM]]);
/** Das Tuch biegt sich über dem Knie in einem weiten Bogen, statt am Gelenk zu knicken: Höhe, ab der es dem Unterschenkel folgt, bis zu der es noch am Oberschenkel hängt */
const BEND = [0.59, 0.392] as const;
type Weights = readonly (readonly [number, number])[];
/** Gewichte eines Punkts der Vorlage. Was am anderen Bein hing, hängt jetzt am eigenen */
function borrowed(part: FreshPart, i: number, other: ReadonlyMap<number, number>): Map<number, number> {
  const sum = new Map<number, number>();
  for (let k = i * 4; k < i * 4 + 4; k++) { const j = other.get(part.joint[k]!) ?? part.joint[k]!; sum.set(j, (sum.get(j) ?? 0) + part.weight[k]!); }
  return sum;
}
/** Oben hält die Hüfte den Bund, den Rest teilen sich die drei stärksten Gelenke */
function heldByHips(sum: ReadonlyMap<number, number>, hips: number, y: number): Weights {
  const hold = Math.max(sum.get(hips) ?? 0, smooth(0.868, 0.926, y)), all = [...sum].filter(([j, w]) => j !== hips && w > 0).sort((a, b) => b[1] - a[1]).slice(0, 3), whole = all.reduce((n, [, w]) => n + w, 0);
  return whole ? [[hips, hold], ...all.map(([j, w]) => [j, (w / whole) * (1 - hold)] as const)] : [[hips, 1]];
}
/** Jede Hälfte folgt nur dem eigenen Bein. Schreitet es aus, schiebt sie sich an der anderen vorbei, statt neben der Naht eine Wand aufzuspannen. Den Bund hält die Hüfte */
function ownLeg(part: FreshPart, other: ReadonlyMap<number, number>, hips: number): FreshPart {
  const [thigh, shin] = [...other.values()] as [number, number];
  for (let i = 0; i < part.position.length / 3; i++) {
    const y = part.position[i * 3 + 1]!, over = smooth(BEND[0], BEND[1], y), knee = y < BEND[0] && y > BEND[1];
    const four: Weights = knee ? [[thigh, 1 - over], [shin, over]] : heldByHips(borrowed(part, i, other), hips, y);
    for (let k = 0; k < 4; k++) [part.joint[i * 4 + k], part.weight[i * 4 + k]] = four[k] ?? [0, 0];
  }
  return part;
}
/** Spalten und Reihen der Bahn. Zwischen den beiden Ecken liegt die Innenseite, siehe `angle` */
const COLS = 50, ROWS = 150, CORNERS = [32, 43] as const;
type Place = (row: number, col: number) => number;
const normalOf = (net: Net, i: number) => v3(net.normal[i * 3]!, net.normal[i * 3 + 1]!, net.normal[i * 3 + 2]!);
/** Eigene Punkte der Innenseite an den Ecken. Vorn und hinten gehen beide Hälften glatt ineinander über */
function cornerTwins(net: Net, at: Place): ReadonlyMap<number, number> {
  const twin = new Map<number, number>();
  for (let row = 0; row <= ROWS; row++) for (const [k, col] of CORNERS.entries()) {
    const i = at(row, col), y = net.position[i * 3 + 1]!, own = normalOf(net, i), split = smooth(0.835, 0.862, y);
    if (!split) continue;
    twin.set(i, net.point(v3(net.position[i * 3]!, y, net.position[i * 3 + 2]!), own.clone().lerp(normalOf(net, at(row, col + (k ? -1 : 1))), split).normalize(), [net.uv[i * 2]!, net.uv[i * 2 + 1]!], [net.second[i * 2]!, net.second[i * 2 + 1]!]));
    own.lerp(v3(0, own.y, own.z).normalize(), smooth(0.85, 0.872, y)).normalize().toArray(net.normal, i * 3);
  }
  return twin;
}
/** Neben der Naht wölbt sich das Tuch leicht nach außen: Von der Seite streift das Licht dort nicht über die ganze Fläche */
function roundSeam(net: Net, s: number, at: Place): void {
  for (let row = 0; row <= ROWS; row++) for (let col = 0; col <= COLS; col++) {
    const i = at(row, col), y = net.position[i * 3 + 1]!, near = 0.32 * smooth(0.835, 0.866, y) * smooth(0.045, 0.012, Math.abs(net.position[i * 3]!)), own = normalOf(net, i);
    if (near && (col <= CORNERS[0] || col >= CORNERS[1])) own.setX(own.x + s * near * Math.abs(own.z)).normalize().toArray(net.normal, i * 3);
  }
}
/** Die Innenseite jeder Hälfte hat an den Ecken eigene Punkte, die zum anderen Bein zeigen. Sichtbar wird sie nur im Schritt und ist dann so dunkel wie das Bein */
function innerSide(net: Net, s: number): void {
  const at: Place = (row, col) => row * (COLS + 1) + (s > 0 ? col : COLS - col), twin = cornerTwins(net, at);
  roundSeam(net, s, at);
  const [from, to] = s > 0 ? CORNERS : [COLS - CORNERS[1], COLS - CORNERS[0]];
  for (let t = 0; t < COLS * ROWS * 6; t++) { const cell = Math.floor(t / 6) % COLS, i = net.index[t]!; if (cell >= from && cell < to) net.index[t] = twin.get(i) ?? i; }
}
export function buildTrousers(paint: RGB, old: SourcePart, sides: ReadonlyMap<number, ReadonlyMap<number, number>>, hips: number): FreshPart {
  return joined("hose", [1, -1].map((s) => {
    const net = new Net("hose", paint), at = legAt(s);
    // Von außen gesehen läuft u nach rechts: links gespiegelt
    net.cloth(COLS, ROWS, (u, v) => at(s > 0 ? u : 1 - u, v), { thick: 0.0021, closed: true, open: "u", inside: new Net("weg", paint) });
    innerSide(net, s);
    net.grid(25, 5, (u, v) => { const p = at(s > 0 ? u : 1 - u, 1 - 0.075 * v), c = v3(s * midX(p.y), p.y, midZ(p.y)); return p.lerp(c, 0.0021 / 0.03); }, { closed: true, flip: true });
    pocket(net, s);
    // Jedes Bein borgt nur vom eigenen, sonst klebten die Innenseiten aneinander
    return ownLeg(net.part([only(old, (x, y) => x * s > (y > 0.885 ? -0.004 : 0.0004))]), sides.get(s)!, hips);
  }));
}
