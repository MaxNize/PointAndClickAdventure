// Iuvares Hose: weiches, etwas zu langes Tuch ohne Bügelfalte. Von der Hüfte fallen lose Falten, die Knie sind ausgebeult, unten staucht sich der Saum
// auf den Stiefeln. Jedes Bein ist eine Bahn vom Bund bis zum Saum, oben ist ihr Querschnitt das halbe Becken.
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { fold, keyed, mix, ridge, smooth, v3, wrap, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";
import { bell, joined, only, panel, TAU, weld } from "./cloth.ts";

/** Bein: Höhe, Halbmesser, Mitte in x und z */
const LEG = [[0.1, 0.0405, 0.0662, 0.001], [0.14, 0.0396, 0.065, -0.001], [0.2, 0.0402, 0.0658, -0.0013], [0.28, 0.0425, 0.0655, -0.0025], [0.36, 0.0456, 0.0655, -0.0035], [0.44, 0.0455, 0.0652, -0.0009], [0.5, 0.0463, 0.0648, 0.001], [0.55, 0.0495, 0.0647, 0.003], [0.6, 0.0485, 0.0647, 0.0035], [0.68, 0.0508, 0.0635, 0.003], [0.76, 0.0556, 0.0623, 0.0027], [0.84, 0.0566, 0.0613, 0.0017], [0.92, 0.0575, 0.061, 0.001]] as const;
const [thick, midX, midZ] = [1, 2, 3].map((k) => keyed(LEG.map((c) => [c[0], c[k]!] as const))) as [(y: number) => number, (y: number) => number, (y: number) => number];
/** Becken: Höhe, halbe Breite, Tiefe hinten und vorn */
const PELVIS = [[0.84, 0.118, 0.058, 0.0595], [0.9, 0.1195, 0.0625, 0.062], [0.95, 0.121, 0.068, 0.0635], [1, 0.124, 0.0725, 0.065], [1.05, 0.118, 0.072, 0.0665], [1.1, 0.108, 0.069, 0.067]] as const;
const [wide, rear, fore] = [1, 2, 3].map((k) => keyed(PELVIS.map((c) => [c[0], c[k]!] as const))) as [(y: number) => number, (y: number) => number, (y: number) => number];

/** So weit greifen beide Hälften in der Körpermitte übereinander */
const LAP = 0.002, HEM = 0.112, WAIST = 1.1;
/** Weg von der Beinmitte bis zum Rand des halben Beckens in Richtung `a`. An der Körpermitte steht eine Wand */
function halfPelvis(a: number, y: number): number {
  const cx = midX(y), cz = midZ(y), dx = Math.sin(a), dz = Math.cos(a), deep = cz > 0 || dz > 0 ? fore(y) : rear(y), p = (dx / wide(y)) ** 2 + (dz / deep) ** 2, q = (cx * dx) / wide(y) ** 2 + (cz * dz) / deep ** 2, r = (cx / wide(y)) ** 2 + (cz / deep) ** 2 - 1;
  const out = (-q + Math.sqrt(Math.max(0, q * q - p * r))) / p;
  return dx < -1e-4 ? Math.min(out, (cx + LAP) / -dx) : out;
}
/** Hier geht das Bein in das halbe Becken über */
const joinAt = (y: number): number => smooth(0.845, 0.915, y);
/** Richtung der Naht vorn und hinten in der Körpermitte: Dort liegt immer eine Spalte */
const corner = (y: number, front: boolean): number => mix(front ? -0.86 : -2.28, Math.atan2(-midX(y) - LAP, (front ? fore(y) : -rear(y)) - midZ(y)), joinAt(y));
/** Spalten: ihr Winkel um das Bein. 0 vorn, π/2 außen */
function angle(u: number, y: number): number {
  const nodes = [[0, 0], [0.5, Math.PI], [0.64, TAU + corner(y, false)], [0.86, TAU + corner(y, true)], [1, TAU]] as const, i = Math.max(0, nodes.findIndex((n) => n[0] >= u) - 1), [a, b] = [nodes[i]!, nodes[i + 1]!];
  return mix(a[1], b[1], (u - a[0]) / (b[0] - a[0]));
}
/** Falten, `a` wie oben, `s` 1 für das Bein bei +x */
function relief(a: number, y: number, s: number): number {
  const turn = wrap(a), front = Math.max(0, Math.cos(turn)), back = Math.max(0, -Math.cos(turn)), wild = noise3(Math.sin(turn) * 1.6 + s * 4, y * 11, Math.cos(turn) * 1.6);
  // Unter dem Knie hängt das Tuch lose: lange, schräge Falten, jedes Bein anders
  const loose = 0.0058 * smooth(0.5, 0.36, y) * smooth(0.13, 0.22, y) * fold(turn * 1.5 + y * 9 * s + 1.5 * wild + s) + 0.0022 * smooth(0.52, 0.3, y) * fold(turn * 2.5 - y * 14 + wild * 2 + s * 2);
  // Knie: vorn ausgebeult, darunter und in der Kehle Querfalten
  const knee = 0.0058 * bell(y, 0.553, 0.036) * front ** 1.3 + 0.0056 * ridge(y - 0.503 + 0.02 * Math.sin(turn + 0.6 * s) + 0.004 * wild, 0.0075) * (0.4 + 0.6 * front) + 0.0042 * ridge(y - 0.47 - 0.024 * Math.sin(turn - 0.9 * s), 0.0075) + 0.006 * bell(y, 0.53, 0.05) * fold(y * 80 + 0.9 * Math.sin(turn) * s + wild) * back ** 0.8;
  // Vom Schritt ziehen Falten schräg über den Oberschenkel
  const thigh = smooth(0.95, 0.88, y) * smooth(0.62, 0.74, y), pulled = 0.0048 * thigh * fold((y - 0.86) * 42 + 1.9 * Math.sin(turn + 0.6) + wild + s) * (0.35 + 0.65 * front) + 0.0032 * smooth(0.9, 0.78, y) * smooth(0.56, 0.68, y) * fold(turn * 1.5 - y * 7 * s + wild * 1.3);
  // Unten staucht sich das zu lange Bein: drei ungleiche Wülste, vorn der Knick über dem Spann
  const push = 0.0084 * ridge(y - 0.196 - 0.012 * Math.sin(turn + s), 0.0112) + 0.0088 * ridge(y - 0.166 + 0.013 * Math.sin(turn * 1 - 0.8 * s) - 0.004 * wild, 0.0108) + 0.0056 * ridge(y - 0.225 + 0.016 * Math.sin(turn - 1.7 * s), 0.012), snap = -0.0052 * bell(y, 0.147 + 0.007 * Math.sin(turn + s), 0.0085) * (0.4 + 0.6 * front);
  const hem = -0.0011 * bell(y, HEM + 0.0165, 0.0014) + 0.0022 * smooth(HEM + 0.022, HEM, y), side = -0.0009 * bell(turn, 1.62, 0.03);
  return loose + knee + pulled + push + snap + hem + side + 0.0009 * wild;
}
/** Punkt auf der Hose: `a` Winkel um das Bein */
function clothAt(s: number, a: number, y: number) {
  const up = joinAt(y), near = Math.min(...[true, false].map((front) => Math.abs(wrap(a - corner(y, front))))), center = up * smooth(0.4, 0.04, near), r = mix(thick(y), halfPelvis(a, y), up) + relief(a, y, s) * (1 - 0.7 * smooth(0.93, 1.02, y)) * (1 - center), x = midX(y) + Math.sin(a) * r, deep = midZ(y) + Math.cos(a) * r, z = deep - Math.sign(deep) * 0.0014 * smooth(0.0012, -LAP, x) * smooth(0.012, 0.03, Math.abs(deep));
  // Der Saum liegt vorn auf dem Spann und reicht hinten tiefer
  return v3(s * Math.max(x, -LAP), y + smooth(0.19, HEM, y) * (0.012 * Math.cos(a) + 0.003 * Math.sin(a * 2 + s)), z);
}
/** Reihen: an Schritt, Knie und Saum dicht */
const rows = keyed([[0, WAIST], [0.08, 0.98], [0.22, 0.85], [0.36, 0.68], [0.55, 0.5], [0.7, 0.33], [0.84, 0.2], [1, HEM]]);
/** Gewichte eines Punkts, das andere Bein auf das eigene übertragen: Gelenk und Summe */
function gathered({ joint, weight }: FreshPart, i: number, other: ReadonlyMap<number, number>): Map<number, number> {
  const sum = new Map<number, number>();
  for (let k = i * 4; k < i * 4 + 4; k++) { const j = other.get(joint[k]!) ?? joint[k]!; sum.set(j, (sum.get(j) ?? 0) + weight[k]!); }
  return sum;
}
/** Höchstens vier Gewichte: Die Hüfte hält mit `hold`, den Rest teilen sich die drei stärksten anderen Gelenke */
function fourOf(sum: ReadonlyMap<number, number>, hips: number, hold: number): (readonly [number, number])[] {
  const all = [...sum].filter(([j, w]) => j !== hips && w > 0).sort((a, b) => b[1] - a[1]).slice(0, 3), whole = all.reduce((n, [, w]) => n + w, 0);
  return whole ? [[hips, hold], ...all.map(([j, w]) => [j, (w / whole) * (1 - hold)] as const)] : [[hips, 1]];
}
/** Jede Hälfte folgt nur dem eigenen Bein. Schreitet es aus, schiebt sie sich an der anderen vorbei, statt neben der Naht eine Wand aufzuspannen. Den Bund hält die Hüfte */
function ownLeg(part: FreshPart, other: ReadonlyMap<number, number>, hips: number): FreshPart {
  for (let i = 0; i < part.position.length / 3; i++) {
    const sum = gathered(part, i, other), four = fourOf(sum, hips, Math.max(sum.get(hips) ?? 0, smooth(0.93, 1.02, part.position[i * 3 + 1]!)));
    for (let k = 0; k < 4; k++) { part.joint[i * 4 + k] = four[k]?.[0] ?? 0; part.weight[i * 4 + k] = four[k]?.[1] ?? 0; }
  }
  return part;
}
const COLS = 52, ROWS = 170;
export function buildTrousers(source: Source, paint: RGB): FreshPart {
  const old = source.parts.get("hose")!, bone = (name: string) => source.bones.findIndex((b) => b.name === name), twins = (from: string, to: string) => new Map(source.bones.flatMap((b, i) => (b.name.endsWith(from) ? [[i, bone(b.name.slice(0, -2) + to)] as const] : [])));
  return joined("hose", ([1, -1] as const).map((s) => {
    const net = new Net("hose", paint), at = (u: number, v: number) => { const y = rows(v); return clothAt(s, angle(((s > 0 ? u : 1 - u) + 0.5) % 1, y), y); };
    panel(net, [COLS, ROWS], at, { thick: 0.0022, open: "u", anchor: 0, inside: new Net("weg", paint) });
    weld(net); // Die Bahn schließt hinten
    // Innenseite des Saums: So weit sieht man von unten hinein
    net.grid(26, 5, (u, v) => { const p = at(u, 1 - 0.07 * v); return p.lerp(v3(s * midX(p.y), p.y, midZ(p.y)), 0.055); }, { closed: true, flip: true });
    return ownLeg(net.part([only(old, (x, y) => x * s > (y > 0.9 ? -0.004 : 0.0004))]), s > 0 ? twins("_l", "_r") : twins("_r", "_l"), bone("hips"));
  }));
}
