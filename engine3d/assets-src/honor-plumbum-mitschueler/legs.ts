// Honors Hose: gebügeltes Schultuch mit scharfer Falte vorn und hinten. Zug am Schritt, ein wenig ausgebeulte Knie, unten staucht sich der Saum auf
// dem Schuh. Jedes Bein ist eine Bahn vom Bund bis zum Saum, oben ist ihr Querschnitt das halbe Becken.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, ridge, smooth, v3, wrap, type FreshPart, type RGB, type Surface } from "../kit/figur/shape.ts";
import type { SourcePart } from "../kit/import/read.ts";
import { bell, joined, only, TAU } from "./body.ts";

/** Bein der Lieferung: Höhe, Halbmesser, Mitte in x und z */
const LEG = [[0.085, 0.0326, 0.053, 0.0012], [0.11, 0.0312, 0.053, 0.0004], [0.14, 0.0294, 0.0528, -0.0008], [0.2, 0.0284, 0.0525, -0.0018], [0.28, 0.0298, 0.0525, -0.0026], [0.34, 0.0316, 0.0525, -0.0022], [0.4, 0.0318, 0.0525, -0.0004], [0.46, 0.0328, 0.0524, 0.0024], [0.5, 0.0338, 0.0522, 0.0036], [0.54, 0.0336, 0.0519, 0.0034], [0.6, 0.0349, 0.0512, 0.0027], [0.68, 0.0378, 0.0501, 0.0021], [0.76, 0.0404, 0.0488, 0.0004], [0.82, 0.0426, 0.0472, -0.0014], [0.86, 0.0445, 0.0452, -0.0026], [0.89, 0.0452, 0.0446, -0.003]] as const;
const [thick, midX, midZ] = [1, 2, 3].map((k) => keyed(LEG.map((c) => [c[0], c[k]!] as const))) as [(y: number) => number, (y: number) => number, (y: number) => number];
/** Becken: Höhe, halbe Breite, Tiefe hinten und vorn */
const PELVIS = [[0.85, 0.0898, 0.0515, 0.0482], [0.88, 0.0876, 0.0528, 0.0492], [0.9, 0.0808, 0.0536, 0.0494], [0.92, 0.0728, 0.0535, 0.0492], [0.94, 0.0688, 0.053, 0.0493], [0.965, 0.0668, 0.05, 0.049]] as const;
const [wide, rear, fore] = [1, 2, 3].map((k) => keyed(PELVIS.map((c) => [c[0], c[k]!] as const))) as [(y: number) => number, (y: number) => number, (y: number) => number];

/** Weg von der Beinmitte bis zum Rand des halben Beckens in Richtung `a`. An der Körpermitte steht eine Wand */
function halfPelvis(a: number, y: number): number {
  const cx = midX(y), cz = midZ(y), dx = Math.sin(a), dz = Math.cos(a), deep = cz > 0 || dz > 0 ? fore(y) : rear(y), p = (dx / wide(y)) ** 2 + (dz / deep) ** 2, q = (cx * dx) / wide(y) ** 2 + (cz * dz) / deep ** 2, r = (cx / wide(y)) ** 2 + (cz / deep) ** 2 - 1;
  const out = (-q + Math.sqrt(Math.max(0, q * q - p * r))) / p;
  return dx < -1e-4 ? Math.min(out, cx / -dx) : out;
}
/** Richtung der Naht vorn und hinten in der Körpermitte: Dort liegt immer eine Spalte */
const corner = (y: number, front: boolean): number => mix(front ? -0.86 : -2.28, Math.atan2(-midX(y), (front ? fore(y) : -rear(y)) - midZ(y)), smooth(0.85, 0.872, y));
/** Spalten: ihr Winkel um das Bein. 0 vorn auf der Bügelfalte, π/2 außen */
function angle(u: number, y: number): number {
  const nodes = [[0, 0], [0.5, Math.PI], [0.64, TAU + corner(y, false)], [0.86, TAU + corner(y, true)], [1, TAU]] as const, i = Math.max(0, nodes.findIndex((n) => n[0] >= u) - 1), [a, b] = [nodes[i]!, nodes[i + 1]!], k = (u - a[0]) / (b[0] - a[0]);
  // An den Bügelfalten dichter
  return mix(a[1], b[1], i === 0 ? k + 0.05 * -Math.sin(k * TAU) : k);
}
const HEM = 0.0875, WAIST = 0.955, BREAK = 0.1465;
/** Falten und Nähte, `a` wie oben, `s` 1 für das Bein bei +x */
function relief(a: number, y: number, s: number): number {
  const turn = wrap(a), front = Math.max(0, Math.cos(turn)), back = Math.max(0, -Math.cos(turn)), out = Math.max(0, Math.sin(turn)), inner = Math.max(0, -Math.sin(turn)), wild = noise3(Math.sin(turn) * 1.6 + s * 4, y * 15, Math.cos(turn) * 1.6), leg = smooth(0.9, 0.84, y);
  // Bügelfalte: ein scharfer Grat, der am Oberschenkel ausläuft und am Knie weicher wird
  const line = (at: number) => Math.exp(-Math.abs(wrap(turn - at)) / 0.13), worn = 1 - 0.45 * bell(y, 0.497, 0.035), press = 0.0058 * worn * (line(0) * smooth(0.915, 0.8, y) + 0.85 * line(Math.PI) * smooth(0.87, 0.76, y)) - 0.0011 * leg;
  // Knie: vorn leicht ausgebeult, in der Kehle Querfalten
  const knee = 0.0042 * bell(y, 0.512, 0.03) * front ** 1.4 - 0.0016 * bell(y, 0.462, 0.02) * front, hollow = 0.0042 * bell(y, 0.482, 0.042) * fold(y * 118 + 0.9 * Math.sin(turn) * s + wild) * back ** 0.8 + 0.0016 * bell(y, 0.47, 0.05) * fold(y * 96 + turn * 1.3 + wild) * (1 - back);
  // Schritt: Falten laufen vom Innenbein schräg nach außen
  const far = Math.hypot(Math.max(0, turn < 0 ? turn + 0.95 : turn + 0.95) * 0.043, y - 0.868), crotch = 0.0042 * smooth(0.075, 0.012, far) * front * (ridge(y - 0.872 - 0.42 * (turn + 0.9) * 0.043, 0.0045) + 0.8 * ridge(y - 0.851 - 0.3 * (turn + 0.9) * 0.043, 0.0045)) + 0.0017 * bell(y, 0.838, 0.02) * inner * fold(y * 170 + turn * 2), seat = 0.0018 * back * bell(y, 0.846, 0.022) * fold(y * 150 - turn * 1.2 + wild);
  // Seitennaht bis zum Saum
  const side = -0.0009 * bell(turn, 1.62, 0.028) * smooth(0.9, 0.88, y);
  // Unten bricht die Falte über dem Schuh und der Saum staucht sich
  const snap = -0.0072 * bell(y, BREAK + 0.008 * Math.sin(turn + s), 0.011) * front ** 1.5 + 0.0046 * bell(y, BREAK - 0.024, 0.014) * front, stack = 0.0036 * smooth(0.215, 0.13, y) * fold(y * 104 + 1.1 * Math.sin(turn + s * 0.8) + wild) * (0.35 + 0.65 * (out + inner));
  const hem = -0.001 * bell(y, HEM + 0.0155, 0.0012) + 0.0006 * smooth(HEM + 0.0155, HEM + 0.012, y), drape = 0.0024 * leg * smooth(0.2, 0.3, y) * fold(turn * 1.5 + y * 13 * s + wild * 1.4) * (1 - 0.7 * line(0) - 0.7 * line(Math.PI));
  return press + knee + hollow + crotch + seat + side + snap + stack + hem + drape + 0.0006 * wild;
}
/** Punkt auf der Hose: `a` Winkel um das Bein, 0 vorn, π/2 außen */
function clothAt(s: number, a: number, y: number, lift = 0): Vector3 {
  const up = smooth(0.85, 0.88, y), near = Math.min(...[true, false].map((front) => Math.abs(wrap(a - corner(y, front))))), center = up * smooth(0.4, 0.04, near);
  const r = mix(thick(y), halfPelvis(a, y), up) + relief(a, y, s) * (1 - smooth(0.88, 0.94, y) * 0.6) * (1 - center) + lift, x = midX(y) + Math.sin(a) * r, z = midZ(y) + Math.cos(a) * r;
  // Der Saum liegt vorn auf dem Spann und reicht hinten tiefer
  return v3(s * Math.max(x, 0), y + smooth(0.16, HEM, y) * (0.0085 * Math.cos(a) - 0.0015), z);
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
/** Im Schritt gehören beide Hälften zur Hüfte: Sonst klafft die Naht, sobald ein Bein ausschreitet */
function joinedSeat(part: FreshPart, hips: number): FreshPart {
  for (let i = 0; i < part.position.length / 3; i++) {
    const share = smooth(0.862, 0.876, part.position[i * 3 + 1]!) * smooth(0.02, 0.003, Math.abs(part.position[i * 3]!));
    if (!share) continue;
    const sum = new Map<number, number>([[hips, share]]);
    for (let k = i * 4; k < i * 4 + 4; k++) sum.set(part.joint[k]!, (sum.get(part.joint[k]!) ?? 0) + part.weight[k]! * (1 - share));
    const four = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4), whole = four.reduce((s, [, w]) => s + w, 0);
    for (let k = 0; k < 4; k++) { part.joint[i * 4 + k] = four[k]?.[0] ?? 0; part.weight[i * 4 + k] = (four[k]?.[1] ?? 0) / whole; }
  }
  return part;
}
export function buildTrousers(paint: RGB, old: SourcePart, hips: number): FreshPart {
  return joinedSeat(joined("hose", [1, -1].map((s) => {
    const net = new Net("hose", paint), at = legAt(s);
    // Von außen gesehen läuft u nach rechts: links gespiegelt
    net.cloth(50, 150, (u, v) => at(s > 0 ? u : 1 - u, v), { thick: 0.0021, closed: true, open: "u", inside: new Net("weg", paint) });
    net.grid(25, 5, (u, v) => { const p = at(s > 0 ? u : 1 - u, 1 - 0.075 * v), c = v3(s * midX(p.y), p.y, midZ(p.y)); return p.lerp(c, 0.0021 / 0.03); }, { closed: true, flip: true });
    pocket(net, s);
    // In der Körpermitte gehen beide Hälften glatt ineinander über
    for (let i = 0; i < net.count; i++) if (net.position[i * 3 + 1]! > 0.872 && Math.abs(net.position[i * 3]!) < 0.0015) { const n = v3(0, net.normal[i * 3 + 1]!, net.normal[i * 3 + 2]!).normalize(); n.toArray(net.normal, i * 3); }
    // Jedes Bein borgt nur vom eigenen, sonst klebten die Innenseiten aneinander
    return net.part([only(old, (x, y) => x * s > (y > 0.885 ? -0.004 : 0.0004))]);
  })), hips);
}
