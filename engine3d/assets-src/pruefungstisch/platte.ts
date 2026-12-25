// Platte des Prüfungstischs: vier Bohlen, an beiden Enden ein Hirnholz mit Dübeln, vorn ein eingelassener Maßstab aus
// Messing. Was darauf liegt und steht, hat Spuren hinterlassen (spuren.ts). Oberkante bei `TOP`.
import type { BufferGeometry } from "three";
import { SIGNS } from "../fenster-rund/signs.ts";
import type { Kit, V2 } from "../kit/index.ts";
import { sheet, type Spot } from "./netz.ts";
import { sliced } from "./scheiben.ts";
import { acid, burn, cut, dent, type Mark, put, rest, ring, smooth } from "./spuren.ts";

export const TOP = 0.85, TABLE: V2 = [2.6, 0.75], END = 0.14;
/** Maßstab: Mitte und Breite des Messings, Länge zwischen den Hirnhölzern. */
export const RULE = { z: 0.268, wide: 0.026, long: TABLE[0] - 2 * END - 0.012 } as const;
/** Kante der Platte: so weit rundet sie ab, tiefer liegt ihr Rand nie. */
const ROUND = 0.012;
const JOINTS = [-0.198, 0.012, 0.176];

const tally = ([x, z]: V2, n: number, turn: number): Mark[] => {
  const strokes = Array.from({ length: Math.min(n, 4) }, (_, i): V2[] => [[i * 0.0095, 0], [i * 0.0095 + 0.0014, 0.036]]);
  if (n === 5) strokes.push([[-0.007, 0.007], [0.036, 0.03]]);
  return strokes.map((s, i) => cut(put(s, [x, z], 1, turn), { wide: 0.0026, deep: 0.002, old: 0.9 + 0.03 * (i % 3), blunt: true }));
};
const carved = (name: string, at: V2, size: number, turn: number, old = 0.85): Mark[] => SIGNS[name]!.map((path) => cut(put(path, at, size, turn), { wide: 0.0034, deep: 0.0026, old: Math.min(1, old + 0.12), blunt: true }));

/** Schnitte, die sich dort häufen, wo gearbeitet wurde. */
function scars(kit: Kit): Mark[] {
  const random = kit.rng("kerben"), spread = (mid: number, by: number) => mid + (random() + random() - 1) * by;
  const zones: [x: number, z: number, wide: number, deep: number, count: number, turn: number][] = [[0.3, 0.14, 0.2, 0.09, 26, 24], [-0.42, 0.13, 0.13, 0.1, 16, -30], [0.75, 0.05, 0.4, 0.2, 18, 12], [-0.85, -0.02, 0.35, 0.25, 16, 40]];
  return zones.flatMap(([x, z, wide, deep, count, turn]) => Array.from({ length: count }, () => {
    const at: V2 = [spread(x, wide), Math.min(0.24, spread(z, deep))], long = 0.02 + 0.09 * random() ** 2, t = turn + (random() - 0.5) * 50, bow = (random() - 0.5) * 0.12;
    return cut(put([[-0.5, 0], [0, bow], [0.5, 0]], at, long, t), { wide: 0.001 + 0.0011 * random(), deep: 0.0005 + 0.0009 * random(), old: 0.15 + 0.7 * random() });
  }));
}

/** Trockenrisse entlang der Faser, meist an den Enden der Bohlen. */
function shakes(kit: Kit): Mark[] {
  const random = kit.rng("risse");
  return Array.from({ length: 24 }, (_, i) => {
    const end = i % 3 ? (i % 2 ? 1 : -1) : 0, long = 0.07 + 0.2 * random(), x = end ? end * (TABLE[0] / 2 - END - 0.004 - long / 2) : (random() - 0.5) * 1.9, z = -0.34 + 0.58 * random(), wave = () => (random() - 0.5) * 0.005;
    return cut([-0.5, -0.25, 0, 0.25, 0.5].map((t): V2 => [x + t * long, z + wave()]), { wide: 0.0011 + 0.0009 * random(), deep: 0.002, old: 0.95 });
  });
}

/** Lage von Hand: links wird gebraut (Ringe, Säure), in der Mitte gearbeitet, rechts stehen die Figuren vor alten Bränden. */
function marks(kit: Kit): Mark[] {
  return [
    rest([-0.12, 0.33], [0.24, 0.1], 0.0042), rest([0.66, 0.35], [0.17, 0.07], 0.0022), rest([-0.98, 0.36], [0.15, 0.07], 0.002),
    acid([-0.79, 0.105], 0.06, { seed: 4, fray: 0.5 }), acid([-0.735, 0.2], 0.018, { seed: 7 }), acid([-0.862, 0.182], 0.011, { seed: 8 }), acid([-0.7, 0.145], 0.007, { seed: 9 }), acid([-0.67, 0.19], 0.005, { seed: 10 }),
    acid([0.235, 0.215], 0.034, { seed: 12, long: 1.35 }), acid([0.31, 0.2], 0.009, { seed: 13 }), acid([1.02, -0.1], 0.05, { seed: 14 }), acid([-0.36, -0.22], 0.075, { seed: 15, fray: 0.6 }),
    burn([0.685, 0.12], 0.04, { seed: 2, long: 1.25 }), burn([-0.5, 0.205], 0.017, { seed: 3 }), burn([1.1, 0.13], 0.026, { seed: 6 }), burn([0.3, -0.19], 0.055, { seed: 5 }), burn([-0.915, 0.32], 0.012, { seed: 11 }),
    ring([0.585, 0.205], 0.047, { heat: 0.85, wide: 0.0055, gap: 90, turn: 40, seed: 1 }), ring([0.2, 0.09], 0.06, { heat: 0.7, wide: 0.006, gap: 40, turn: 200, seed: 2 }), ring([-0.52, 0.08], 0.05, { heat: 0.55, wide: 0.005, gap: 120, turn: 100, seed: 5 }),
    ...([[-1.02, 0.15, 0.052, 20], [-0.955, 0.175, 0.052, 250], [-0.6, 0.165, 0.058, 300], [-0.9, -0.1, 0.04, 90], [-0.44, 0.02, 0.04, 10], [0.4, 0.17, 0.033, 160], [0.445, 0.195, 0.033, 40], [0.96, 0.2, 0.045, 210], [1.0, 0.165, 0.045, 80], [0.8, -0.16, 0.055, 0], [-0.68, -0.18, 0.045, 130], [0.06, 0.2, 0.036, 60]] as const)
      .map(([x, z, r, turn], i) => ring([x, z], r, { turn, seed: 20 + i, gap: 40 + 14 * (i % 5) })),
    ...tally([0.78, 0.225], 5, 3), ...tally([0.832, 0.225], 5, -2), ...tally([0.885, 0.227], 3, 5), ...tally([-0.41, 0.23], 5, -4), ...tally([-0.36, 0.228], 4, 2),
    ...carved("quecksilber", [0.49, 0.1], 0.05, 9), ...carved("blei", [-0.305, 0.12], 0.046, -14, 0.7), ...carved("eisen", [1.045, 0.225], 0.034, 6), ...carved("silber", [0.335, 0.075], 0.036, 20, 0.6), ...carved("kupfer", [-1.115, 0.215], 0.04, -8), ...carved("gold", [-0.23, 0.205], 0.026, 0, 0.9),
    dent([0.14, 0.17], 0.012, 0.0013), dent([0.17, 0.03], 0.017, 0.0016), dent([-0.33, 0.055], 0.01, 0.001), dent([0.84, 0.13], 0.011, 0.0012), dent([-0.46, -0.08], 0.02, 0.0016),
    ...scars(kit), ...shakes(kit),
  ];
}

/** Höhe der gerundeten Kante, 0 innen und −`ROUND` am Rand. */
const edge = (inside: number): number => (inside >= ROUND ? 0 : Math.sqrt(Math.max(0, ROUND ** 2 - (ROUND - inside) ** 2)) - ROUND);

/** Nacktes Holz an dieser Stelle. `end` ist −1 oder 1 auf einem Hirnholz, sonst 0. */
function wood({ noise }: Kit, end: number, x: number, z: number): Spot {
  const board = end ? 9 : JOINTS.filter((at) => z > at).length;
  const s: Spot = { h: -0.0005 * noise(x * 7, z * 9, 3) - 0.0004 * (board % 2), wear: 0.1 + 0.28 * noise(x * 3, z * 6, 11), dirt: 0.08 + 0.34 * noise(x * 5, z * 11, 17), tone: [-0.2, -0.42, -0.08, -0.28][board] ?? -0.45 };
  // Wo Geräte und Gefäße standen, blieb das Holz dunkel, nach vorn ist es blank gescheuert
  const back = smooth(0.12, -0.3, z);
  s.tone += 0.5 * (noise(x * 2.2, z * 7, 23) - 0.5) - 0.22 * back; s.dirt += 0.18 * back;
  return s;
}

/** Fugen zwischen den Bohlen und innen am Hirnholz, Schmutz sammelt sich darin. Dazu die Nut für den Maßstab. */
function joints({ noise }: Kit, end: number, x: number, z: number, s: Spot): void {
  const gap = Math.min(...(end ? [] : JOINTS.map((at) => Math.abs(z - at - 0.0012 * noise(x * 9, 1, 5)))), Math.abs(Math.abs(x) - (TABLE[0] / 2 - END)));
  s.h -= 0.004 * (1 - smooth(0.0006, 0.0022, gap)) + 0.0006 * (1 - smooth(0.002, 0.008, gap));
  const deep = 1 - smooth(0.001, 0.0075, gap); s.dirt = Math.max(s.dirt, 0.95 * deep); s.tone -= 0.9 * deep; s.wear *= 1 - deep;
  const rule = end ? 1 : Math.max(Math.abs(z - RULE.z) - RULE.wide / 2, Math.abs(x) - RULE.long / 2), groove = 1 - smooth(-0.0002, 0.0008, rule);
  s.h -= 0.0045 * groove; s.dirt = Math.max(s.dirt, 0.9 * (1 - smooth(0.0008, 0.005, rule)));
}

/** Kante: rund, vorn von Händen blank, mit ausgebrochenen Stellen. */
function rim({ noise }: Kit, x: number, z: number, s: Spot): void {
  const far = Math.min(TABLE[1] / 2 - Math.abs(z), TABLE[0] / 2 - Math.abs(x)), polish = 1 - smooth(0.004, 0.03, far);
  const chip = smooth(0.72, 0.775, noise(x * 30, z * 44, 31) + 0.12 * (noise(x * 190, z * 90, 37) - 0.5)) * (1 - smooth(0.009, 0.013, far + 0.005 * noise(x * 60, 4, 6)));
  s.h = Math.max(-ROUND, s.h + edge(far) - 0.0045 * chip);
  s.wear += (0.55 + 0.35 * noise(x * 8, z * 8, 41) - s.wear) * polish * (z > 0 ? 1 : 0.5);
  s.tone -= 0.12 * chip; s.dirt += (0.42 - s.dirt) * chip; s.wear *= 1 - 0.7 * chip;
}

const PEGS = [-0.27, -0.09, 0.09, 0.27];
const field = (kit: Kit, list: readonly Mark[], end: number) => (x: number, z: number): Spot => {
  const s = wood(kit, end, x, z);
  for (const { box, at } of list) if (x > box[0] && z > box[1] && x < box[2] && z < box[3]) at(x, z, s);
  joints(kit, end, x, z, s); rim(kit, x, z, s);
  if (end) for (const at of PEGS) peg(Math.hypot(x - end * (TABLE[0] - END) / 2, z - at), s);
  return s;
};
/** Dübel im Hirnholz, etwas herausgewachsen */
function peg(far: number, s: Spot): void {
  if (far > 0.014) return;
  s.h += 0.0009 * (1 - smooth(0.0075, 0.009, far)); s.tone += 0.45 * (1 - smooth(0.0075, 0.009, far));
  s.dirt = Math.max(s.dirt, 0.9 * Math.exp(-(((far - 0.0098) / 0.0013) ** 2)));
}

/** Vorn an der Kante sieht man die Ausbrüche aus der Nähe, hinten stehen die Figuren und Geräte davor. */
const care = (z: number): number => (z > TABLE[1] / 2 - 0.03 ? 2 : z < -0.05 ? 0.55 : 1);

/** Holz der Platte, in Tischhöhe. */
export function planks(kit: Kit): BufferGeometry[] {
  const list = marks(kit), inner = TABLE[0] - 2 * END, up = (g: BufferGeometry) => { const out = kit.place(g, { at: [0, TOP, 0] }); out.userData.painted = true; return out; };
  const main = sheet(kit, { at: [0, 0], size: [inner, TABLE[1]], tiles: [6, 2], depth: 8, open: 32, care, spot: field(kit, list, 0), uv: (x, z) => { const k = JOINTS.filter((at) => z > at).length; return [x + 0.83 * k, z + 1.7 * k]; } });
  const ends = [-1, 1].map((side) => sheet(kit, { at: [side * (TABLE[0] - END) / 2, 0], size: [END, TABLE[1]], tiles: [1, 5], depth: 6, open: 16, care, spot: field(kit, list, side), uv: (x, z) => [z + 3 * side, x] }));
  // Unterbau: dieselbe Grundfläche, seine Seiten sind die sichtbare Kante
  const body = kit.paintWear(kit.place(sliced(kit.uv(kit.bevelBox(TABLE[0], 0.056, TABLE[1], { bevel: 0.0015, segments: 1, rim: 0.014 }), "grain", { along: "x" }), 0.03), { at: [0, TOP - ROUND - 0.028, 0] }), { amount: 0.5, radius: 0.008, dirt: 0.5 });
  return [up(main), ...ends.map(up), body];
}

/** Maßstab aus Messing: Teilstriche dunkel eingelassen, vier Schrauben. */
export function rule(kit: Kit): { messing: BufferGeometry[]; gusseisen: BufferGeometry[] } {
  const y = TOP - 0.0012, strip = kit.place(sliced(kit.bevelBox(RULE.long, 0.003, RULE.wide, { bevel: 0.0006, segments: 1, rim: 0 }), 0.03), { at: [0, y - 0.0012, RULE.z] });
  kit.paint(strip, { wear: 0.12, dirt: 0.75, tone: -0.35 });
  kit.paint(strip, { wear: 0.75, dirt: 0.15, tone: 0, where: ([x]) => Math.exp(-(((x + 0.12) / 0.3) ** 2)) + 0.7 * Math.exp(-(((x - 0.66) / 0.18) ** 2)) + 0.5 * kit.noise(x * 9, 2, 1) - 0.2 });
  const count = Math.floor((RULE.long - 0.06) / 0.01), ticks = Array.from({ length: count + 1 }, (_, i) => {
    const long = i % 10 === 0 ? 0.019 : i % 5 === 0 ? 0.013 : 0.008;
    return kit.place(kit.bevelBox(i % 10 ? 0.0015 : 0.0024, 0.001, long, { bevel: 0 }), { at: [(i - count / 2) * 0.01, y + 0.0001, RULE.z + RULE.wide / 2 - 0.002 - long / 2] });
  });
  const screws = kit.rivets([-1, -0.34, 0.34, 1].map((k) => [k * (RULE.long / 2 - 0.012), y + 0.0004, RULE.z] as const), { radius: 0.0055, style: "slot", up: [0, 1, 0] });
  return { messing: [strip, screws], gusseisen: [kit.merge(...ticks)] };
}
