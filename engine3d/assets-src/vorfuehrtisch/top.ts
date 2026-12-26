// Platte des Vorführtischs: Eichenbohlen links und rechts, dazwischen ein Feld aus Schiefer für alles, was heiß ist. Hundert Jahre
// Vorführungen: Ringe, Säure, Brände, und um den Schiefer der dunkle Kranz des Versuchs, der daneben ging. Oberkante `TOP`.
import type { BufferAttribute, BufferGeometry } from "three";
import { visible } from "../kit/hidden.ts";
import type { Kit, V2 } from "../kit/index.ts";
import { sheet, type Spot } from "../pruefungstisch/netz.ts";
import { acid, cut, dent, type Mark, put, rest, ring, smooth } from "../pruefungstisch/spuren.ts";
import { brand, type Brand } from "./brand.ts";

/** Gefäße stehen im Raum auf 0,82. Die Platte liegt einen Millimeter tiefer, damit nichts flimmert. */
export const TOP = 0.819, SIZE: V2 = [2.5, 0.58], SLATE: V2 = [0.14, 0.62];
const ROUND = 0.011, JOINTS = [-0.102, 0.088];

function wear(kit: Kit): Mark[] {
  const random = kit.rng("tisch/kerben");
  const scars = Array.from({ length: 74 }, () => {
    const at: V2 = [(random() - 0.5) * 2.3, -0.24 + 0.48 * Math.sqrt(random())], long = 0.02 + 0.1 * random() ** 2;
    return cut(put([[-0.5, 0], [0, (random() - 0.5) * 0.14], [0.5, 0]], at, long, 20 + (random() - 0.5) * 70), { wide: 0.0011 + 0.0012 * random(), deep: 0.0007 + 0.0009 * random(), old: 0.2 + 0.7 * random() });
  });
  const cracks = Array.from({ length: 12 }, (_, i) => {
    const long = 0.09 + 0.16 * random(), x = (i % 2 ? 1 : -1) * (1.24 - long / 2), z = -0.25 + 0.5 * random();
    return cut([-0.5, -0.2, 0.15, 0.5].map((t): V2 => [x + t * long, z + (random() - 0.5) * 0.006]), { wide: 0.0013 + 0.0008 * random(), deep: 0.002, old: 0.95 });
  });
  return [...scars, ...cracks];
}
/** Brände: ein großer links vom Schiefer, der nach vorn auslief, ein kleinerer rechts, der Rest sind Spritzer davon */
export const burns: readonly Brand[] = [
  brand([-0.085, 0.165], 0.07, { seed: 2, long: 1.5, drift: 205 }), brand([-0.31, 0.055], 0.018, { seed: 6 }), brand([-0.265, 0.245], 0.011, { seed: 13 }), brand([-0.205, -0.03], 0.008, { seed: 8 }),
  brand([0.8, 0.185], 0.042, { seed: 3, long: 1.4, drift: 20 }), brand([0.7, -0.215], 0.028, { seed: 5, long: 1.7 }), brand([0.93, 0.235], 0.012, { seed: 9 }), brand([0.725, 0.045], 0.01, { seed: 10 }), brand([-0.93, 0.235], 0.018, { seed: 11 }),
];
/** Hier sieht das Netz genau hin: im Kern und am Saum, nicht in der ganzen gebräunten Umgebung */
const burnt = (x: number, z: number): boolean => burns.some(({ box: [a, b, c, d] }) => Math.hypot((2 * x - a - c) / (c - a), (2 * z - b - d) / (d - b)) < 0.52);
const coal = (x: number, z: number): number => Math.max(...burns.map((b) => b.coal(x, z)));
/** Lage von Hand: links Klärwasser und Mörser, in der Mitte das Pult der Notizen, rechts der Leuchtstein */
const marks = (kit: Kit): Mark[] => [
  rest([0.03, 0.26], [0.24, 0.08], 0.003), rest([-0.62, 0.27], [0.2, 0.06], 0.002),
  ring([-0.79, 0.07], 0.062, { turn: 30, seed: 1, gap: 80 }), ring([-0.86, 0.03], 0.062, { turn: 210, seed: 2, gap: 50 }), ring([-0.7, 0.17], 0.047, { turn: 120, seed: 3 }), ring([-0.3, 0.12], 0.094, { turn: 280, seed: 4, gap: 110 }), ring([-0.14, 0.16], 0.05, { heat: 0.8, wide: 0.006, turn: 60, seed: 5, gap: 70 }),
  ring([0.86, 0.14], 0.055, { heat: 0.7, wide: 0.005, turn: 170, seed: 6, gap: 90 }), ring([1.05, 0.18], 0.04, { turn: 10, seed: 7 }), ring([1.1, 0.15], 0.04, { turn: 260, seed: 8 }), ring([-1.12, 0.14], 0.07, { turn: 90, seed: 9 }),
  acid([-0.55, 0.13], 0.055, { seed: 4, fray: 0.55 }), acid([-0.49, 0.2], 0.014, { seed: 7 }), acid([-0.6, 0.21], 0.009, { seed: 8 }), acid([-1.0, 0.2], 0.03, { seed: 12, long: 1.4 }), acid([0.98, -0.02], 0.04, { seed: 14 }),
  ...burns, dent([-0.4, 0.22], 0.014, 0.0015), dent([0.93, 0.21], 0.012, 0.0013), dent([-0.7, -0.05], 0.018, 0.0016), ...wear(kit),
];

const edge = (inside: number): number => (inside >= ROUND ? 0 : Math.sqrt(Math.max(0, ROUND ** 2 - (ROUND - inside) ** 2)) - ROUND);
/** Vorn blank und angestoßen, sonst nur gerundet */
function rim({ noise }: Kit, x: number, z: number, s: Spot): void {
  const far = Math.min(SIZE[1] / 2 - Math.abs(z), SIZE[0] / 2 - Math.abs(x)), polish = 1 - smooth(0.004, 0.032, far), chip = smooth(0.7, 0.76, noise(x * 28, z * 40, 31)) * (1 - smooth(0.009, 0.014, far));
  s.h = Math.max(-ROUND, s.h + edge(far) - 0.004 * chip);
  s.wear += (0.5 + 0.4 * noise(x * 7, z * 8, 41) - s.wear) * polish * (z > 0 ? 1 : 0.4); s.dirt += (0.45 - s.dirt) * chip; s.tone -= 0.15 * chip;
}
/** Ruß rund um den Schiefer, strahlig ausgefranst */
const soot = ({ noise }: Kit, x: number, z: number): number => {
  const mid = (SLATE[0] + SLATE[1]) / 2, dx = Math.max(0, Math.abs(x - mid) - 0.22), a = Math.atan2(z, x - mid);
  return smooth(0.17, 0.0, dx + 0.12 * (noise(a * 7, dx * 9, 3) - 0.5) + 0.05 * (noise(x * 60, z * 60, 9) - 0.5));
};
function planks(kit: Kit): (x: number, z: number) => Spot {
  const list = marks(kit), { noise } = kit;
  return (x, z) => {
    const board = JOINTS.filter((at) => z > at).length + (x > 0 ? 3 : 0), black = soot(kit, x, z);
    const s: Spot = { h: -0.0005 * noise(x * 7, z * 9, 3), wear: 0.12 + 0.28 * noise(x * 3, z * 7, 11), dirt: 0.1 + 0.34 * noise(x * 5, z * 11, 17), tone: [-0.1, -0.3, 0.02, -0.22, 0.3, -0.12][board]! + 0.5 * (noise(x * 2.2, z * 8, 23 + board) - 0.5) };
    for (const { box, at } of list) if (x > box[0] && z > box[1] && x < box[2] && z < box[3]) at(x, z, s);
    s.tone -= 1.1 * black * (board === 4 ? 0.25 : 1); s.wear *= 1 - 0.8 * black;
    const gap = Math.min(...JOINTS.map((at) => Math.abs(z - at - 0.001 * noise(x * 9, 1, 5)))), deep = 1 - smooth(0.001, 0.008, gap);
    s.h -= 0.004 * (1 - smooth(0.0007, 0.0024, gap)); s.dirt = Math.max(s.dirt, 0.95 * deep); s.tone -= 0.8 * deep; s.wear *= 1 - deep;
    rim(kit, x, z, s);
    return s;
  };
}
/** Schiefer: hell verkratzt, in der Mitte weiß gebrannt, ein Kreidekreis mit halb verwischtem Dreieck */
function stone({ noise }: Kit): { spot: (x: number, z: number) => Spot; line: (x: number, z: number) => number } {
  const mid = (SLATE[0] + SLATE[1]) / 2, corners = [90, 210, 330].map((a): V2 => [mid + 0.16 * Math.cos((a * Math.PI) / 180), 0.02 - 0.16 * Math.sin((a * Math.PI) / 180)]);
  const off = (x: number, z: number) => Math.min(...corners.map(([ax, az], i) => { const [bx, bz] = corners[(i + 1) % 3]!, t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)); }));
  /** Abstand zum Kreidestrich */
  const near = (x: number, z: number) => Math.min(Math.abs(Math.hypot(x - mid, z - 0.02) - 0.175), off(x, z));
  return { line: near, spot: (x, z) => {
    const r = Math.hypot(x - mid, z - 0.02), line = near(x, z), chalk = (1 - smooth(0.0018, 0.0042, line)) * smooth(0.28, 0.55, noise(x * 14, z * 14, 7) + 0.25 * noise(x * 160, z * 160, 8));
    const ash = smooth(0.12, 0.02, r + 0.05 * (noise(x * 22, z * 22, 5) - 0.5)), s: Spot = { h: -0.0007 * noise(x * 16, z * 24, 2), wear: 0.12 + 0.3 * noise(x * 6, z * 6, 1), dirt: 0.2, tone: -0.2 + 0.5 * noise(x * 9, z * 12, 4) + 0.3 * ash };
    s.wear = Math.max(s.wear, 0.95 * chalk, 0.4 * ash); s.tone += 1.2 * chalk; s.dirt += 0.5 * ash * (1 - chalk);
    rim({ noise } as Kit, x, z, s);
    return s;
  } };
}

/**
 * Die Sonne steht tief hinter dem Tisch und spiegelt sich in jeder ebenen Fläche, auch in schwarzer. Verbranntes Holz ist aber
 * schuppig: Zum Kern hin kippen seine Normalen von der Sonne weg, dort bleibt es dunkel. Einzelne Schuppen fangen noch Licht.
 */
function charred({ noise }: Kit, g: BufferGeometry): BufferGeometry {
  const { position: p, normal: n } = g.attributes as { position: BufferAttribute; normal: BufferAttribute };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), k = (1 - smooth(0.85, 1.6, Math.min(...burns.map((b) => b.reach(x, z))))) * (1 - 0.6 * smooth(0.6, 0.78, noise(x * 55, z * 95, 4)));
    if (k <= 0) continue;
    const a = n.getX(i) + 0.8 * k * (noise(x * 70, z * 90, 1) - 0.5), b = n.getY(i) + (0.45 - n.getY(i)) * k, c = n.getZ(i) + k * (0.3 + 0.9 * noise(x * 60, z * 110, 2)), long = Math.hypot(a, b, c);
    n.setXYZ(i, a / long, b / long, c / long);
  }
  return g;
}
/** Von oben: Holz und Schiefer, dazu zwei Messingleisten auf den Stößen */
export function top(kit: Kit): { holz: BufferGeometry[]; tafel: BufferGeometry[]; messing: BufferGeometry[] } {
  const up = (g: BufferGeometry) => { const out = kit.place(g, { at: [0, TOP, 0] }); out.userData.painted = true; return out; }, spot = planks(kit), [a, b] = SLATE, half = SIZE[0] / 2;
  const slate = stone(kit), field = (from: number, to: number, tiles: V2, at: (x: number, z: number) => Spot, care: (z: number, x: number) => number) => up(sheet(kit, { at: [(from + to) / 2, 0], size: [to - from, SIZE[1]], tiles, depth: 7, open: 32, care, spot: at, uv: (x, z) => [x + 0.83 * JOINTS.filter((j) => z > j).length, z] }));
  const careful = (z: number, x: number): number => (burnt(x, z) ? (coal(x, z) > 0.9 ? 0.14 : 0.36) : z > 0.27 ? 0.42 : z < -0.08 ? 0.1 : 0.2), oak = [field(-half, a, [5, 2], spot, careful), field(b, half, [2, 2], spot, careful)].map((g) => charred(kit, g));
  // Verkohlte Kerne aus dem Stoff der Tafel, ohne deren Kreidestaub
  const black = (g: BufferGeometry, want: boolean) => visible(g, ([x, , z]) => coal(x, z) > 0.5 === want);
  const body = kit.paintWear(kit.place(kit.refine(visible(kit.uv(kit.bevelBox(SIZE[0], 0.05, SIZE[1], { bevel: 0.0015, segments: 1, rim: 0 }), "grain", { along: "x" }), (_, [, y, z]) => y < 0.9 && z > -0.5), 0.25), { at: [0, TOP - ROUND - 0.026, 0] }), { amount: 0.5, radius: 0.008, dirt: 0.5 });
  const strips = [a, b].map((x) => kit.paint(kit.place(kit.refine(kit.bevelBox(0.012, 0.004, SIZE[1] - 0.012, { bevel: 0.0012, segments: 1, rim: 0 }), 0.1), { at: [x, TOP - 0.0012, 0] }), { dirt: 0.5, wear: 0.4 }));
  return { holz: [...oak.map((g) => black(g, false)), body], tafel: [field(a, b, [2, 2], slate.spot, (z, x) => (slate.line(x, z) < 0.008 ? 0.3 : z > 0.27 ? 0.42 : 0.1)), ...oak.map((g) => kit.paint(black(g, true), { tone: -1, dirt: 0, wear: 0 }))], messing: strips };
}
