// Latzschürze aus schwerem Tuch: Latz mit Zug an den Trägern, Taillenband, langer Schoß mit Saum und aufgesetzter Tasche. Die Träger
// kreuzen sich im Rücken, das Band ist hinten zur Schleife gebunden. Der Schoß hängt an den vier Gelenken `schuerze_*`.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { clamp, keyed, mix, smooth, v3, wrap, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Skin } from "../kit/figur/weights.ts";
import { blend, outward, oval, PI, SIDES, trunk, trunkHold, turnAt, type Bones } from "./body.ts";
import { creased, curve, ribbon, seam, slub, spaced, type Crease } from "./folds.ts";

export const WAIST = 1.083, HEM = 0.633;
/** Fadendicke der Schürze gegen gewöhnliches Tuch */
const COARSE = 1.55;
/** Schoß: Höhe, halbe Breite, Tiefe vorn */
const SKIRT = [[HEM, 0.172, 0.1465], [0.7, 0.1605, 0.1395], [0.82, 0.1465, 0.1265], [0.94, 0.133, 0.1155], [1, 0.1232, 0.11], [1.04, 0.1172, 0.1045], [1.07, 0.112, 0.0965], [1.095, 0.105, 0.0935]] as const;
const [wide, front] = [1, 2].map((k) => keyed(SKIRT.map((r) => [r[0], r[k]!] as const))) as [(y: number) => number, (y: number) => number];
/** Halber Winkel des Schoßes: oben fast bis zur Naht der Hose, unten etwas offener */
const reach = keyed([[HEM, 1.19], [0.82, 1.2], [0.94, 1.25], [1.02, 1.33], [1.08, 1.42]]);
/** Schweres, oft gewaschenes Leinen fällt in wenigen breiten Bahnen, die am Saum am weitesten ausholen und nach oben verlaufen. Am Band
 *  sitzen nur kurze Kräusel. Nichts davon ist steiler als rund 20 Grad: Steile Flanken fangen Streiflicht und wirken wie Leder. */
const FALLS: readonly Crease[] = [
  [-0.139, 0.612, -0.124, 0.9, 0.0205, 0.0088, 0.006], [-0.086, 0.612, -0.062, 0.8, 0.0165, 0.0056, -0.004], [-0.021, 0.612, -0.033, 0.88, 0.0235, 0.0086, 0.007], [0.052, 0.612, 0.034, 0.77, 0.0175, 0.0058, -0.005], [0.108, 0.612, 0.099, 0.93, 0.0225, 0.0096, 0.006],
  [-0.158, 1.09, -0.151, 0.93, 0.0122, 0.0036], [-0.122, 1.09, -0.129, 1, 0.0092, 0.0026], [-0.092, 1.09, -0.086, 0.9, 0.0135, 0.0036, 0.004], [-0.051, 1.09, -0.058, 1.01, 0.0088, 0.0022], [-0.015, 1.09, -0.009, 0.95, 0.0118, 0.0027, -0.003], [0.024, 1.09, 0.031, 1.015, 0.0086, 0.0021], [0.061, 1.09, 0.071, 0.9, 0.0138, 0.0035, -0.004], [0.1, 1.09, 0.095, 0.99, 0.0094, 0.0027], [0.136, 1.09, 0.142, 0.91, 0.0126, 0.0036, 0.003],
];
const falls = creased(FALLS);
const plain = (turn: number, y: number): Vector3 => { const r = oval(turn, wide(y), front(y), front(y), 2.45); return v3(Math.sin(turn) * r, y, Math.cos(turn) * r); };
/** Punkt auf dem Schoß, `lift` Meter über dem Tuch */
export function skirtAt(turn: number, y: number, lift = 0): Vector3 {
  const edge = (reach(y) - Math.abs(turn)) * 0.13, roll = 0.0055 * smooth(0.03, 0, edge) * smooth(1.05, 0.9, y) * Math.sin(y * 19 + (turn > 0 ? 1 : 2.4));
  const p = plain(turn, y), high = falls(turn * 0.128, y) * smooth(1.094, 1.066, y) + roll + slub(p, 0.0021, 13);
  return p.addScaledVector(outward(plain, turn, y), high + lift);
}
function skirt(net: Net, inside: Net): void {
  const rows = spaced([...Array.from({ length: 40 }, (_, i) => mix(1.094, 0.658, (i / 39) ** 0.94)), 0.6545, 0.6525, 0.651, 0.6495, 0.6475, 0.642, HEM]);
  const cols = spaced([0, 0.007, 0.018, 0.031, 0.035, 0.039, 0.044, ...Array.from({ length: 63 }, (_, i) => mix(0.06, 0.94, i / 62)), 0.956, 0.961, 0.965, 0.969, 0.982, 0.993, 1]);
  net.cloth(76, 46, (u, v) => {
    const y = rows(v), turn = mix(-1, 1, cols(u)) * reach(y), edge = (reach(y) - Math.abs(turn)) * 0.13;
    const hem = seam(y - 0.651, 0.0012, 0.0014) + 0.001 * smooth(0.6525, 0.649, y) + seam(edge - 0.0135, 0.0011, 0.0013) + 0.0008 * smooth(0.015, 0.012, edge);
    return skirtAt(turn, y, hem).add(v3(0, 0.0045 * Math.sin(turn * 3.1 + 0.6) * smooth(0.75, HEM, y) + 0.003 * Math.sin(turn * 7.3) * smooth(0.7, HEM, y), 0));
  }, { thick: 0.0026, inside, open: "us" });
}
/** Aufgesetzte Tasche auf seiner linken Seite: Der Eingriff steht leicht auf, die Ecken sind verriegelt */
export const POCKET = { left: -0.94, right: -0.19, top: 0.992, low: 0.876 } as const;
function pocket(net: Net): void {
  const { left, right, top, low } = POCKET, rows = spaced([0, 0.04, 0.1, 0.13, 0.15, 0.17, 0.25, 0.36, 0.47, 0.58, 0.69, 0.79, 0.87, 0.93, 0.955, 0.975, 1]), cols = spaced([0, 0.03, 0.045, 0.06, 0.1, 0.19, 0.28, 0.37, 0.46, 0.55, 0.64, 0.73, 0.82, 0.9, 0.94, 0.955, 0.97, 1]);
  const slack = creased([[0.03, 0.02, 0.05, 0.075, 0.009, 0.0024, 0.004], [0.068, 0.018, 0.052, 0.07, 0.009, 0.0026, -0.004], [0.012, 0.1, 0.04, 0.085, 0.007, 0.0018]]);
  net.cloth(34, 32, (u0, v0) => {
    const u = cols(u0), v = rows(v0), corner = 0.075 * smooth(0.8, 1, v) ** 2, w = mix(corner, 1 - corner, u), turn = mix(left, right, w), a = u * 0.094, b = v * 0.116, gape = Math.sin(PI * u);
    const y = mix(top, low, v) - 0.0035 * gape * smooth(0.25, 0, v), rim = Math.min(a, 0.094 - a, 0.116 - b), high = 0.0032 + 0.0066 * gape ** 1.4 * smooth(0.36, 0, v) + 0.003 * gape * Math.sin(PI * clamp(v * 1.05)) + slack(a, b) * gape + seam(rim - 0.0042, 0.0008, 0.0011) + seam(b - 0.0165, 0.0008, 0.0011) + 0.0006 * smooth(0.0165, 0.015, b);
    return skirtAt(turn, y, high);
  }, { thick: 0.0022, open: "ous" });
}

/** Latz: oben schmal, unten breit. Von den Trägern läuft Zug schräg nach unten, dazwischen hängt die Kante leicht durch. */
const BIB = { top: 1.2255, low: 1.094, half: (v: number) => mix(0.0465, 0.0735, v ** 1.35) } as const;
const tension = creased([[0.0405, 0.012, 0.004, 0.07, 0.0068, 0.0042, 0.005], [-0.0405, 0.012, -0.007, 0.076, 0.0068, 0.004, -0.005], [0.042, 0.014, 0.03, 0.1, 0.0064, 0.0032, 0.002], [-0.042, 0.014, -0.032, 0.094, 0.0064, 0.0034, -0.002], [0.034, 0.008, -0.024, 0.021, 0.005, 0.0022, -0.004], [0.05, 0.128, 0.012, 0.104, 0.0066, 0.0026, 0.003], [-0.055, 0.13, -0.014, 0.112, 0.0066, 0.0028, -0.003], [0.006, 0.134, 0.002, 0.1, 0.006, 0.002]]);
export function bibAt(x: number, y: number, lift = 0): Vector3 {
  const v = clamp((BIB.top - y) / (BIB.top - BIB.low)), off = 0.0052 + 0.0034 * Math.exp(-((x / 0.028) ** 2)) * smooth(0.42, 0.02, v);
  // Unter dem Taillenband liegt der Latz flach an, sonst schneidet seine Kante durch das Band
  return trunk(turnAt(x, y), y, mix(off + tension(x, BIB.top - y) * smooth(0, 0.05, v + 0.02) + slub(v3(x, y, 0), 0.0008, 30) + lift, 0.0034, smooth(1.109, 1.1005, y)));
}
function bib(net: Net): void {
  const rows = spaced([0, 0.03, 0.075, 0.095, 0.108, 0.12, 0.17, ...Array.from({ length: 20 }, (_, i) => mix(0.21, 1, i / 19))]), cols = spaced([0, 0.03, 0.05, 0.062, 0.075, ...Array.from({ length: 23 }, (_, i) => mix(0.11, 0.89, i / 22)), 0.925, 0.938, 0.95, 0.97, 1]);
  net.cloth(33, 26, (u0, v0) => {
    const u = cols(u0), v = rows(v0), half = BIB.half(v), x = mix(-half, half, u), sag = 0.0055 * Math.cos((x / half) * PI * 0.5) * smooth(0.5, 0, v), y = mix(BIB.top, BIB.low - 0.006, v) - sag, edge = half - Math.abs(x);
    return bibAt(x, y, seam(edge - 0.0062, 0.0008, 0.0011) + seam((v - 0.108) * 0.131, 0.0009, 0.0011) + 0.0007 * smooth(0.112, 0.1, v));
  }, { thick: 0.0024, open: "ous" });
}
/** Träger vom Latz über die Schulter, im Rücken gekreuzt, bis zum Band auf der anderen Seite. `t` 0 vorn, 1 hinten */
const height = keyed([[0, 1.214], [0.2, 1.281], [0.36, 1.332], [0.44, 1.3425], [0.52, 1.332], [0.64, 1.288], [0.82, 1.196], [1, 1.084]]), round = keyed([[0, turnAt(0.0375, 1.214)], [0.2, turnAt(0.054, 1.281)], [0.36, 1.2], [0.44, PI / 2], [0.52, 1.95], [0.64, 2.42], [0.82, PI], [1, PI + 0.86]]);
/** Höhe der Außenseite über der Weste: vorn über der Latzkante, dann eng, hinten liegt der rechte über dem linken */
const lying = (side: number, t: number): number => 0.0026 + 0.0054 * smooth(0.15, 0.05, t) + (side > 0 ? 0.0041 * Math.exp(-(((t - 0.82) / 0.1) ** 2)) : 0);
export const strapAt = (side: number, t: number, lift = 0): Vector3 => trunk(side * round(t), height(t), lying(side, t) + lift);
const PRESS = SIDES.map((side) => Array.from({ length: 60 }, (_, i) => strapAt(side, i / 59)));
/** 1 unter einem Träger: Dort drückt er das Tuch flach, und keine Falte hebt ihn an */
export const pressed = (p: Vector3): number => smooth(0.021, 0.0125, Math.min(...PRESS[p.x > 0 ? 0 : 1]!.map((q) => q.distanceTo(p)), ...(p.z < 0 ? PRESS[p.x > 0 ? 1 : 0]!.map((q) => q.distanceTo(p)) : [])));
/** Stelle der Weste unter `p`: läuft senkrecht auf die Fläche zu, bis Winkel und Höhe stimmen */
function under(p: Vector3, turn: number, y: number): readonly [turn: number, y: number] {
  for (let i = 0; i < 6; i++) { const at = trunk(turn, y), n = outward((a, b) => trunk(a, b), turn, y), to = p.clone().addScaledVector(n, -p.clone().sub(at).dot(n)); turn += wrap(Math.atan2(to.x, to.z) - turn); y = clamp(to.y, 1.05, 1.37); }
  return [turn, y];
}
/** Getragenes Tuch schmiegt sich an: Jede Stelle der Breite liegt für sich auf der Weste, an den Kanten am engsten. Ein gerades Band stünde
 *  auf der runden Schulter außen ab, und darunter wäre Licht zu sehen. */
function straps(net: Net): void {
  const STEPS = 58, e = 0.4 / STEPS;
  for (const side of SIDES) net.cloth(8, STEPS, (u, t) => {
    const c = strapAt(side, t), along = strapAt(side, Math.min(1, t + e)).sub(strapAt(side, Math.max(0, t - e))).normalize(), out = strapAt(side, t, 0.004).sub(c).normalize(), across = out.cross(along).normalize();
    const width = 0.0225 + 0.0012 * Math.sin(t * 17 + side), x = (u - 0.5) * width, [turn, y] = under(c.clone().addScaledVector(across, x), side * round(t), height(t));
    return trunk(turn, y, lying(side, t) + 0.0017 * (1 - (2 * u - 1) ** 2) + seam(width / 2 - Math.abs(x) - 0.003, 0.0006, 0.0011));
  }, { thick: 0.0024, open: "ous" });
}
/** Taillenband rundum, vorn über Latz und Schoß genäht, hinten geknotet */
const bandAt = (turn: number, y: number, lift: number): Vector3 => { const c = Math.cos(turn), r = Math.max(oval(turn, wide(y), front(y), 0.0795, 2.35), trunk(turn, y, 0.003).setY(0).length()); return v3(Math.sin(turn) * (r + lift), y, c * (r + lift)); };
function band(net: Net): void {
  const ruck = creased([[2.72, 0.004, 2.05, -0.002, 0.0042, 0.0016, 0.003], [-2.72, 0.002, -2.0, 0.003, 0.0042, 0.0018, -0.003], [2.75, -0.006, 2.3, -0.008, 0.0036, 0.0013], [-2.76, -0.005, -2.25, -0.007, 0.0036, 0.0014]]);
  net.cloth(96, 8, (u, v) => { const turn = mix(-PI, PI, u), y = WAIST + 0.0145 - 0.029 * v + 0.0016 * Math.sin(turn * 2 + 0.7), high = mix(1, 0.62, smooth(2.55, PI, Math.abs(turn))); return bandAt(turn, WAIST + (y - WAIST) * high, 0.0036 + 0.0008 * Math.sin(PI * v) + seam(Math.min(v, 1 - v) * 0.029 - 0.0036, 0.0007, 0.001) * smooth(2.7, 2.4, Math.abs(turn)) + ruck(turn, y - WAIST)); }, { thick: 0.0026, closed: true, open: "ou" });
}
/** Schleife: Knoten, zwei Schlaufen, zwei Enden, die schwer nach unten hängen */
function bow(net: Net): void {
  const z = -0.0855, y = WAIST;
  net.grid(14, 9, (u, v) => { const a = u * PI * 2, b = v * PI, s = Math.sin(b) ** 0.8, pinch = 1 + 0.12 * Math.cos(a * 3 + v * 4); return v3(-Math.cos(b) * 0.0112, y + Math.sin(a) * s * 0.0128 * pinch, z - 0.0045 - Math.cos(a) * s * 0.0082 * pinch); }, { closed: true, flip: true });
  const loops: readonly (readonly [number, readonly (readonly [number, number, number])[]])[] = [
    [1, [[0.003, 0.001, -0.004], [0.018, 0.0125, -0.0125], [0.043, 0.0095, -0.0165], [0.0605, -0.0085, -0.0125], [0.0545, -0.0205, -0.0055], [0.0335, -0.0145, -0.0035], [0.012, -0.004, -0.0035], [0.002, 0, -0.003]]],
    [-1, [[-0.003, 0.002, -0.004], [-0.02, 0.0105, -0.0135], [-0.047, 0.0035, -0.0165], [-0.0655, -0.0165, -0.0115], [-0.0575, -0.0275, -0.0045], [-0.035, -0.0185, -0.0035], [-0.012, -0.0055, -0.0035], [-0.002, 0, -0.003]]],
  ];
  const place = (points: readonly (readonly [number, number, number])[]) => curve(points.map(([a, b, c]) => { const back = trunk(a < 0 ? PI + Math.abs(a) / 0.08 : PI - a / 0.08, y + b, 0).z; return [a, y + b, Math.min(z - 0.001, back - 0.006) + c] as const; }));
  for (const [side, points] of loops) {
    const path = place(points), middle = path(0.42).add(path(0.6)).multiplyScalar(0.5);
    ribbon(net, path, (t) => path(t).sub(middle).setX((path(t).x - middle.x) * 0.8).normalize().add(v3(0, 0, t < 0.45 ? -0.9 : 0.5)).normalize(), { steps: 26, across: 8, width: (t) => mix(0.0125, 0.0265, smooth(0, 0.3, t) * smooth(1, 0.72, t)), thick: 0.0018, dome: 0.0022 * side * side, ends: false });
  }
  const tails: readonly (readonly (readonly [number, number, number])[])[] = [[[0.002, -0.004, -0.005], [0.0095, -0.024, -0.0095], [0.0175, -0.055, -0.0105], [0.0195, -0.095, -0.0085], [0.0265, -0.139, -0.0095]], [[-0.002, -0.004, -0.004], [-0.0105, -0.022, -0.0075], [-0.0185, -0.05, -0.0095], [-0.0255, -0.083, -0.0065], [-0.0245, -0.112, -0.0085]]];
  for (const points of tails) { const path = curve(points.map(([a, b, c]) => [a, y + b, z + c] as const)); ribbon(net, path, (t) => v3(0.35 * Math.sin(t * 5 + points[2]![0] * 90), 0.1, -1).normalize(), { steps: 24, across: 7, width: (t) => mix(0.0115, 0.0245, smooth(0, 0.28, t)), thick: 0.002, dome: 0.0026, stitched: 0.0032 }); }
}

/** Winkel der vier Bahnen am Becken und Höhe ihres zweiten Gelenks */
const LANES = [-0.634, -0.234, 0.234, 0.634] as const, KNEE = 0.857;
/** Schoß: oben fest am Band, dann nach Winkel zwischen den Bahnen, nach Höhe zwischen ihren zwei Gliedern */
export function skirtSkin(bone: Bones): Skin {
  return (p) => {
    const turn = clamp(wrap(Math.atan2(p.x, p.z)), LANES[0], LANES[3]), i = turn < LANES[1] ? 0 : turn < LANES[2] ? 1 : 2, side = smooth(LANES[i]!, LANES[i + 1]!, turn), low = smooth(KNEE + 0.05, KNEE - 0.05, p.y), free = smooth(1.077, 1.005, p.y);
    const lanes = ([[i, 1 - side], [i + 1, side]] as const).flatMap(([n, w]): [number, number][] => [[bone(`schuerze_${n}_0`), w * (1 - low)], [bone(`schuerze_${n}_1`), w * low]]);
    return blend(trunkHold(bone, p), lanes, free);
  };
}
export function buildApron(paint: RGB, bone: Bones): FreshPart[] {
  const skirts = new Net("schoss", paint), sack = new Net("tasche", paint), lining = new Net("schossfutter", paint), top = new Net("latz", paint), tied = new Net("band", paint), hang = skirtSkin(bone), rest = (p: Vector3) => trunkHold(bone, p);
  skirt(skirts, lining); pocket(sack); bib(top); straps(top); band(tied); bow(tied);
  // Grobes Leinen: Der Stoff zeichnet Fäden von 1,9 mm je Meter UV, hier sind sie um diesen Faktor dicker
  for (const net of [skirts, sack, lining, top, tied]) net.uv.forEach((x, i) => { net.uv[i] = x / COARSE; });
  // Ausgewaschen: Auf dem Rücken jeder Falte ist das Tuch heller als im Tal
  for (let k = 0; k < skirts.count; k++) { const [x, y, z] = skirts.position.slice(k * 3, k * 3 + 3) as [number, number, number], turn = Math.atan2(x, z); skirts.second[k * 2] = Math.max(skirts.second[k * 2]!, 0.95 * smooth(0.0005, 0.0075, falls(turn * 0.128, y))); }
  return [skirts.part([], hang), sack.part([], hang), lining.part([], hang), top.part([], rest), tied.part([], (p) => (p.y < 1.066 ? [[bone("hips"), 1]] : rest(p)))];
}
