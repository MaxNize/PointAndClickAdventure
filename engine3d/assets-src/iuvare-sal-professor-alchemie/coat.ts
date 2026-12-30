// Iuvares Kittel: schwerer, weich gewaschener Leinenstoff in einem Stück von der Schulter bis zum Saum. Rückennaht, unten ein Gehschlitz mit breitem
// Übertritt. Die linke Hand der Gelenke steckt in seiner Tasche (pocket.ts): Dort beult sie das Tuch aus und zieht Falten.
// Winkel `turn`: 0 vorn, π/2 nach +x, ±π hinten. Höhen und Längen in Metern.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { clamp, keyed, mix, ridge, smooth, v3, wrap, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import { borrow, type Skin } from "../kit/figur/weights.ts";
import type { Source } from "../kit/import/read.ts";
import { bell, joined, only, panel, TAU, within } from "./cloth.ts";

/** Höhe, halbe Breite, Tiefe hinten und vorn */
const CUTS = [
  [1.44, 0.05, 0.048, 0.044], [1.428, 0.076, 0.055, 0.05], [1.412, 0.106, 0.065, 0.058], [1.392, 0.131, 0.076, 0.067], [1.365, 0.147, 0.084, 0.076], [1.33, 0.148, 0.09, 0.084], [1.28, 0.136, 0.089, 0.088],
  [1.22, 0.121, 0.083, 0.085], [1.17, 0.116, 0.081, 0.083], [1.1, 0.123, 0.086, 0.085], [1.05, 0.131, 0.092, 0.088], [0.95, 0.142, 0.098, 0.093], [0.85, 0.148, 0.102, 0.096], [0.7, 0.151, 0.105, 0.1], [0.55, 0.155, 0.109, 0.103], [0.43, 0.16, 0.113, 0.106],
] as const;
export const NECK = CUTS[0][0], HEM = 0.446;
const [wide, back, front] = [1, 2, 3].map((k) => keyed([...CUTS].reverse().map((c) => [c[0], c[k]!] as const))) as [(y: number) => number, (y: number) => number, (y: number) => number];
/** Abstand der ruhigen Fläche von der Körperachse */
export function ring(turn: number, y: number): number { const s = Math.abs(Math.sin(turn)), c = Math.cos(turn), n = mix(2, 2.35, within(1.1, 1.36, 0.05, y)); return ((s / wide(y)) ** n + (Math.abs(c) / (c > 0 ? front(y) : back(y))) ** n) ** (-1 / n); }
/** Winkel, unter dem die Fläche vorn die Breite `x` erreicht */
export const turnOfX = (x: number, y: number): number => Math.atan(x / front(y) / Math.sqrt(Math.max(0.03, 1 - (x / wide(y)) ** 2)));

/** Vordere Kante je Seite: Die Hand in der Tasche zieht ihre Seite weiter auf */
const OPEN = { 1: keyed([[HEM, 0.093], [0.7, 0.087], [0.95, 0.078], [1.08, 0.07], [1.2, 0.062], [1.32, 0.054], [1.4, 0.044], [NECK, 0.032]]), [-1]: keyed([[HEM, 0.112], [0.7, 0.105], [0.95, 0.09], [1.08, 0.076], [1.2, 0.064], [1.32, 0.054], [1.4, 0.044], [NECK, 0.032]]) } as const;
export const edgeOf = (s: 1 | -1, y: number): number => s * turnOfX(OPEN[s](y) + 0.003 * Math.sin(y * 17 + s) * smooth(1.05, 0.8, y), y);

/** Mitte der Taschenhand als Winkel und Höhe, in der Ruhe der Hüfte */
export const HAND = { turn: -1.5, y: 0.945 } as const;
/** Unter der Hand gibt das Tuch zum Körper hin nach, sonst käme sie innen durchs Futter. Die Tasche darüber bleibt, wo sie ist (pocket.ts) */
export const dent = (turn: number, y: number): number => 0.0225 * bell(turn, -1.57, 0.32) * bell(y, 0.95, 0.065);
/** Wie weit die Hand das Tuch vom Körper abhebt. Auch die vordere Kante steht dort ab: Darunter hebt sich beim Gehen der Oberschenkel, und am Gürtel hängen die Röhrchen */
const lifted = (turn: number, y: number): number => 0.017 * bell(turn, HAND.turn, 0.62) * (y > HAND.y ? bell(y, HAND.y, 0.085) : bell(y, HAND.y, 0.16)) + 0.012 * bell(turn, -0.96, 0.26) * smooth(-1.42, -1.12, turn) * within(0.8, 1.05, 0.06, y) - dent(turn, y);

/** Grat mit rundem Rücken: Schräg über das Raster gelegt wird ein scharfer zur Säge */
const swell = (off: number, width: number): number => 1.45 * ridge(Math.hypot(off, 0.45 * width), width);
/** Grat zwischen zwei Stellen [Winkel, Höhe]: beginnt am Zugpunkt, läuft in die Fläche aus */
function crease(turn: number, y: number, a: readonly [number, number], b: readonly [number, number], width: number, high: number): number {
  const R = 0.125, ax = wrap(turn - a[0]) * R, ay = y - a[1], bx = wrap(b[0] - a[0]) * R, by = b[1] - a[1], long = Math.hypot(bx, by), t = (ax * bx + ay * by) / long ** 2, off = (ax * by - ay * bx) / long;
  if (t < -0.25 || t > 1.1 || Math.abs(off) > width * 5) return 0;
  return high * swell(off + 0.006 * Math.sin(t * 5), width * (0.7 + 0.8 * clamp(t))) * smooth(-0.22, 0.04, t) * smooth(1.05, 0.3, t);
}
/** Breite, weiche Röhrenfalte: runder Rücken, engeres Tal, nirgends eine Kante. −1 bis 1 */
const pipe = (a: number): number => Math.sin(a + 0.42 * Math.cos(a));
/** Knitter von schwerem Leinen: Kanten, die sich kreuzen und wieder verlieren */
function crumple(x: number, y: number, seed: number): number {
  // Zwei gegeneinander gedrehte Lagen: Ein einzelnes Raster zeichnet sonst eckige Flicken ins Tuch
  const lay = (a: number, f: number, k: number) => { const c = Math.cos(a), s = Math.sin(a), u = x * c + y * s, w = y * c - x * s; return noise3(u * f + 0.8 * noise3(w * f * 0.7, u * f * 0.5, k + 9), w * f * 0.62, k); };
  const n = 0.62 * lay(0.7, 15, seed) + 0.5 * lay(-0.9, 19, seed + 5);
  return Math.exp(-(Math.hypot(n, 0.05) - 0.05) / 0.13) * (0.65 + 0.35 * lay(0.3, 8, seed + 3)) - 0.35;
}
const [ELBOW, SIDE] = [-1.95, -1.72];
/** Falten und Zug auf dem Tuch, `turn` von −π bis π */
function relief(turn: number, y: number): number {
  const s = Math.sin(turn), c = Math.cos(turn), rear = Math.max(0, -c), flank = Math.abs(s), x = turn * 0.13, wild = noise3(s * 2.6, y * 5, c * 2.6 + 4), low = smooth(1.06, 0.62, y);
  // Unter der Hüfte fällt das Tuch in wenigen breiten Röhren, jede anders breit. Neben der Taschenhand hängt es glatt
  const warp = turn * 7.6 + 1.3 * Math.sin(turn * 1.7 + 0.8) + 0.9 * Math.sin(turn * 3.1 + 2.2) + 0.7 * noise3(s * 1.6, y * 2.2, c * 1.6), calm = 1 - 0.7 * bell(turn, HAND.turn, 0.5) * smooth(0.7, 0.86, y), each = 0.62 + 0.55 * noise3(turn * 1.9 + 7, 2.5, y * 1.1), from = 0.99 + 0.07 * Math.sin(turn * 4.3 + 1);
  const fall = 0.0205 * each * pipe(warp) * smooth(from, from - 0.42, y) * calm, second = 0.0034 * low * low * pipe(warp * 2.2 + 1) * calm;
  // Im Kreuz und in der Taille staucht sich der weite Kittel: einzelne Falten, die sich nicht kreuzen und nirgends rundum laufen
  const d = wrap(turn - Math.PI), waist = within(1.115, 1.215, 0.03, y) * (0.35 + 0.65 * Math.max(rear, flank ** 3)), slouch = waist * (0.0062 * swell(y - 1.18 - 0.022 * Math.sin(d * 1.3 + 0.6) - 0.007 * wild, 0.0088) * bell(d, 0.45, 0.85) + 0.0058 * swell(y - 1.15 + 0.018 * Math.sin(d * 1.5 - 0.3) + 0.008 * wild, 0.009) * bell(d, -0.4, 0.95) + 0.0044 * swell(y - 1.212 - 0.03 * d, 0.0078) * bell(d, -0.35, 0.5) + 0.0048 * swell(y - 1.163 + 0.02 * Math.sin(turn * 2) + 0.006 * wild, 0.0085) * flank ** 6);
  // Von der Schulter und unter dem Arm zieht es schräg zur Mitte
  let pull = 0;
  for (const side of [-1, 1]) pull += crease(turn, y, [side * 1.95, 1.29], [side * 2.75, 1.2], 0.0085, 0.0062) + crease(turn, y, [side * 2.05, 1.335], [side * 2.85, 1.27], 0.0085, 0.0048) + crease(turn, y, [side * 1.1, 1.29], [side * 0.72, 1.17], 0.0075, 0.005) + crease(turn, y, [side * 1.2, 1.24], [side * 0.85, 1.12], 0.007, 0.0042) + crease(turn, y, [side * 0.95, 1.36], [side * 0.6, 1.25], 0.0075, 0.0035);
  // Die Hand hängt in der Tasche: Von ihren Ecken laufen Falten zur Taille hinauf und zum Saum hinunter
  pull += crease(turn, y, [-1.05, 0.985], [-0.72, 1.12], 0.0085, 0.0078) + crease(turn, y, [ELBOW, 0.98], [-2.35, 1.15], 0.0095, 0.0082) + crease(turn, y, [SIDE, 0.99], [-1.88, 1.13], 0.007, 0.005) + crease(turn, y, [-2.05, 0.85], [-2.5, 0.62], 0.012, 0.0085) + crease(turn, y, [-1.02, 0.83], [-0.86, 0.6], 0.011, 0.0075) + crease(turn, y, [-1.62, 0.8], [-1.75, 0.55], 0.012, 0.006);
  const blade = 0.004 * rear * bell(Math.abs(turn), 2.6, 0.32) * bell(y, 1.315, 0.05), spine = -0.0035 * rear ** 6 * within(1.18, 1.38, 0.04, y);
  const rough = 0.0028 * crumple(x, y, 5) * mix(0.35 + 0.65 * Math.max(waist, within(0.9, 1.05, 0.04, y) * 0.7), /* Der Schoß hängt frei, Knitter säßen dort als kurze Kerben */ 0.12, smooth(0.98, 0.84, y));
  return fall + second + slouch + pull + blade + spine + rough + 0.0022 * wild * smooth(1.42, 1.3, y) + lifted(turn, y) - 0.02 * smooth(0.84, 0.45, holeShare(turn, y)) * smooth(HOLE.y - 0.01, HOLE.y + 0.02, y);
}
/** Armloch als Schleife auf dem Kittel: `up` 1 oben auf der Schulter, −1 unter der Achsel, `front` 1 vorn. Winkel und Höhe */
const HOLE = { y: 1.336, tall: 0.065, front: 0.47, back: 0.52 } as const;
export const armholeAt = (s: 1 | -1, up: number, front: number): readonly [number, number] => [s * (Math.PI / 2 - front * (front > 0 ? HOLE.front : HOLE.back)), HOLE.y + up * HOLE.tall];
/** 0 in der Mitte des Armlochs, 1 an seiner Naht. Unter der Achsel liegt der Kittel auch dahinter glatt weiter */
export function holeShare(turn: number, y: number): number { const off = Math.PI / 2 - Math.abs(wrap(turn)); return Math.hypot(off / (off > 0 ? HOLE.front : HOLE.back), (y - HOLE.y) / HOLE.tall); }
/** Saum: vorn hängt er tiefer, über der Taschenhand ist er hochgezogen, nirgends ganz gerade */
const sag = (turn: number, y: number): number => smooth(0.95, HEM, y) * (0.013 * bell(turn, HAND.turn - 0.1, 0.55) - 0.009 * bell(Math.abs(turn), 0.72, 0.3) + 0.005 * noise3(Math.sin(turn) * 2.2, 3, Math.cos(turn) * 2.2) - 0.004 * Math.max(0, -Math.cos(turn)));
/** Oberfläche des Kittels: Alles, was auf ihm sitzt, fragt hier. `lift` Meter darüber */
export function coatAt(turn: number, y: number, lift = 0): Vector3 { const r = ring(turn, y) + relief(wrap(turn), y) + lift; return v3(r * Math.sin(turn), y + sag(wrap(turn), y), r * Math.cos(turn)); }

/** Hier beginnt der Schlitz, so weit treten die Hälften unten übereinander (Winkel) */
const SLIT = 0.715, LAP = 0.56;
const slitAt = (y: number): number => smooth(SLIT + 0.004, SLIT - 0.045, y);
/** Übertritt je Hälfte. Die obere endet wie an einem echten Mantel in der Rückenmitte, ihre Kante setzt die Naht gerade fort. Die untere reicht weit darunter. Über dem Schlitz ist das nur eine Nahtzugabe: Dort steht nie ein Spalt */
const lapOf = (s: 1 | -1, y: number): number => (s > 0 ? mix(0.07, LAP, slitAt(y)) : 0.004);
const seam = (d: number): number => -0.0014 * bell(d, 0, 0.0016) + 0.0006 * bell(d, 0.0045, 0.002), stitch = (d: number): number => -0.0011 * bell(d, 0.0125, 0.0011) + 0.0007 * bell(d, 0.006, 0.004);
/** Spalten je Hälfte bis zur Rückenmitte, dahinter der Übertritt */
const COLS = 124, TUCK = 16, ROWS = 210;
/** Höhe der Reihe `v`: am Saum und an den Schultern dichter */
const rowAt = keyed([[0, NECK], [0.12, 1.365], [0.27, 1.22], [0.48, 1.07], [0.73, 0.8], [0.93, 0.5], [1, HEM]]);
/** Kante, Umschlag und Steppnaht brauchen eng liegende Spalten: Weg der Spalte `i` von `n` quer über eine Bahn */
const EDGE = [0, 0.0022, 0.0055, 0.0095, 0.0125, 0.0155, 0.02], LAST = EDGE.length - 1;
const across = (i: number, n: number, width: number): number => (i <= LAST ? EDGE[i]! : i >= n - 2 ? width - (n - i) * 0.0028 : mix(EDGE[LAST]!, width - 0.0056, (i - LAST) / (n - 2 - LAST)));
/** So weit rollt die vordere Kante nach außen, `d` Meter hinter ihr. Was auf dem Tuch sitzt, liegt dort mit an */
const rolled = (s: 1 | -1, y: number, d: number): number => 0.009 * bell(d, 0, 0.022) * smooth(1.1, 0.75, y) * (0.55 + 0.45 * Math.sin(y * 13 + s * 1.3)) + 0.004 * bell(d, 0, 0.016);
export const rollAt = (s: 1 | -1, turn: number, y: number): number => rolled(s, y, (Math.abs(turn) - Math.abs(edgeOf(s, y))) * ring(turn, y));
/** Punkt einer Hälfte. `u` läuft bei beiden im Bild von links nach rechts um den Körper: auf +x von vorn nach hinten, auf −x von hinten nach vorn */
function halfAt(s: 1 | -1, u: number, v: number): Vector3 {
  const y = rowAt(v), first = Math.abs(edgeOf(s, y)), i = Math.round((s > 0 ? u : 1 - u) * (COLS + TUCK)), slit = slitAt(y), extra = lapOf(s, y);
  let arc = 0, r = ring(first, y);
  if (i <= COLS) { const width = (Math.PI - first) * ring(mix(first, Math.PI, 0.5), y); r = width / (Math.PI - first); arc = first + across(i, COLS, width) / r; }
  else { const k = (i - COLS) / TUCK; r = back(y); arc = Math.PI + extra * k; }
  const d = (arc - first) * r, rest = (Math.PI + extra - arc) * back(y), turn = s * arc;
  // Vorn rollt die Kante ein wenig nach außen, unten schlägt der Saum um
  const roll = rolled(s, y, d), hem = y - HEM;
  // Seine rechte Hälfte tritt über: Sie hebt sich vor der Mitte ab, die andere taucht darunter
  const near = smooth(Math.PI - 0.2, Math.PI - 0.02, arc), over = s < 0 ? 0.0034 * near * slit : -0.0042 * smooth(Math.PI - 0.12, Math.PI + 0.01, arc) - 0.0085 * smooth(Math.PI, Math.PI + 0.3, arc) * slit;
  return coatAt(turn, y, roll + stitch(d) + mix(s < 0 ? seam((Math.PI - arc) * r) : 0, stitch(rest), slit) + over - 0.0012 * bell(hem, 0.021, 0.0014) + 0.0009 * bell(hem, 0.009, 0.009));
}

type Bones = (name: string) => number;
/** Winkel der acht Schoßketten, einmal um den Körper: 0 bis 3 auf +x von vorn nach hinten, 4 bis 7 auf −x zurück */
const LANES = [1.211, 1.763, 2.313, 2.865, TAU - 2.865, TAU - 2.313, TAU - 1.763, TAU - 1.211] as const;
/** So fest hält die Hand den Stoff an seinem Platz. Sie liegt in jeder Bewegung gleich an der Hüfte, also trägt ihn dort die Hüfte. Nach unten und zu den Seiten gibt er weich nach */
export const heldAt = (turn: number, y: number): number => { const a = wrap(turn); return a > 0 ? 0 : within(-2.17, -0.85, 0.36, a) * smooth(0.68, 0.908, y); };
/** Seitlich geht der Schoß mit dem Oberschenkel mit. Sonst schöbe das Bein nur die hintere Bahn, und zwischen beiden spannte sich eine Wand */
const WITH_LEG = 0.3;
/** Feld zwischen zwei Ketten: Nummer der ersten und wie weit der Winkel darin zur zweiten reicht */
function laneAt(arc: number, y: number): { k: number; next: number } {
  let k = 0; while (k < 6 && arc > LANES[k + 1]!) k++;
  const t = clamp((arc - LANES[k]!) / (LANES[k + 1]! - LANES[k]!));
  return { k, next: k === 3 ? t - 0.24 * t * (1 - t) * smooth(0.64, HEM, y) : t };
}
/** Auf der Taschenseite beginnt das Mitgehen erst unter der Hand: Hüfte und Bein ziehen nie an derselben Stelle */
const legAt = (a: number, y: number): number => WITH_LEG * bell(Math.abs(a), 1.72, 0.62) * (a > 0 ? smooth(0.94, 0.6, y) : smooth(0.68, 0.48, y));
/** Gewichte des Schoßes an einer Stelle. `half`: Hälfte am Schlitz. Beide folgen denselben Ketten und bleiben übereinander, erst unten zieht jede ein wenig zu ihrer Seite */
export function skirtWeights(bone: Bones, turn: number, y: number, half: 1 | -1 | 0 = 0): (readonly [number, number])[] {
  const a = wrap(turn), side = half || (a >= 0 ? 1 : -1), arc = side * a < -Math.PI / 2 ? TAU - Math.abs(a) : Math.abs(a), held = heldAt(turn, y);
  const { k, next } = laneAt(arc, y), down = smooth(0.98, 0.77, y) + smooth(0.77, 0.56, y), n = Math.min(1, Math.floor(down)), low = down - n;
  const leg = legAt(a, y), rest = 1 - held - leg, joint = (chain: number, part: number) => bone(`schoss_${side > 0 ? chain : 7 - chain}_${part}`);
  // Drei Gelenke statt vier je Feld aus zwei Ketten und zwei Gliedern: Mit Hüfte oder Bein bleiben es vier, mehr trägt kein Punkt. Fiele das schwächste weg, spränge das Tuch
  const three = next + low <= 1 ? [[joint(k, n), 1 - next - low], [joint(k + 1, n), next], [joint(k, n + 1), low]] as const : [[joint(k + 1, n + 1), next + low - 1], [joint(k, n + 1), 1 - next], [joint(k + 1, n), 1 - low]] as const;
  return [[bone("hips"), held], [bone(a > 0 ? "thigh_r" : "thigh_l"), leg], ...three.map(([j, w]) => [j, w * rest] as const)];
}
/** Gewichte für alles, was am Kittel sitzt: oben wie die Lieferung, unter der Hüfte an den Schoßketten */
export function coatSkin(source: Source, net: Net, half: 1 | -1 | 0 = 0): Skin {
  const bone: Bones = (name) => source.bones.findIndex((b) => b.name === name), arm = new Set(source.bones.flatMap((b, i) => (/^(upperarm|forearm|hand|schoss)_/.test(b.name) ? [i] : [])));
  const old = source.parts.get("mantel")!, torso = only(old, (_x, y, _z, i) => y > 1.02 && [0, 1, 2, 3].every((k) => !old.weight[i * 4 + k] || !arm.has(old.joint[i * 4 + k]!))), body = borrow([torso], Float32Array.from(net.position));
  return (p, i) => {
    const turn = Math.atan2(p.x, p.z), share = smooth(1.115, 1.03, p.y);
    return [...[0, 1, 2, 3].map((k) => [body.joint[i * 4 + k]!, body.weight[i * 4 + k]! * (1 - share)] as const), ...(share > 0 ? skirtWeights(bone, turn, p.y, half).map(([j, w]) => [j, w * share] as const) : [])];
  };
}
export function buildCoat(source: Source, paint: { cloth: RGB; lining: RGB }): FreshPart[] {
  const made = ([1, -1] as const).map((s) => {
    const cloth = new Net("mantel", paint.cloth), lining = new Net("innen", paint.lining);
    panel(cloth, [COLS + TUCK, ROWS], (u, v) => halfAt(s, u, v), { thick: 0.0028, open: "us", inside: lining, anchor: s > 0 ? COLS : TUCK });
    return [cloth, lining].map((net) => net.part([], coatSkin(source, net, s)));
  });
  return ["mantel", "innen"].map((name, i) => joined(name, made.map((m) => m[i]!)));
}
