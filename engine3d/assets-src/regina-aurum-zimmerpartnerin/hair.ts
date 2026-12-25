// Reginas langes, offenes Haar: breite, weich gewellte Bahnen vom Scheitel, wie in der Vorlage. Sie folgen dem Kopf, fallen und
// legen sich auf Schultern und Umhang. Strähnen gliedern die Bahnen, einzelne Haare stehen nur am Rand für das Gegenlicht.
import { Vector3 } from "three";
import type { SourcePart } from "../kit/import/read.ts";
import { locks } from "./locks.ts";
import { Net } from "../kit/figur/mesh.ts";
import { strand, THREAD } from "../kit/figur/strands.ts";
import { capeAt } from "./cape.ts";
import { clamp, keyed, mix, smooth, v3, wrap, type FreshPart, type RGB } from "../kit/figur/shape.ts";

const TOP = 1.573, MID = 1.452, Z = -0.008;
/** Hülle unter dem Kopf: vorn, Seite, hinten */
const side = keyed([[1.05, 0.122], [1.12, 0.136], [1.2, 0.141], [1.28, 0.137], [1.36, 0.1375], [1.42, 0.1355], [MID, 0.133]]), back = keyed([[1.05, 0.104], [1.12, 0.122], [1.2, 0.127], [1.28, 0.119], [1.36, 0.119], [1.42, 0.1265], [MID, 0.1285]]), front = keyed([[1.05, 0.1], [1.2, 0.108], [1.3, 0.1], [1.36, 0.108], [1.41, 0.118], [MID, 0.1225]]);
/** Winkel zwischen −π und π, 0 vorn */
/** Hülle ohne Schulter: Kuppel, Seiten, leichte Einschnürung unter dem Kranz */
function shell(turn: number, y: number): number {
  const s = Math.sin(turn), c = Math.cos(turn), low = Math.min(y, MID), a = side(low), b = c > 0 ? front(low) : back(low), dome = y > MID ? Math.sqrt(Math.max(0, 1 - ((y - MID) / (TOP - MID)) ** 2)) : 1, band = smooth(0.75, 1.05, Math.abs(wrap(turn)));
  return (1 / Math.hypot(s / a, c / b)) * dome - band * 0.0055 * Math.exp(-(((y - 1.537) / 0.011) ** 2)) + band * 0.0035 * Math.exp(-(((y - 1.503) / 0.02) ** 2));
}
/** Abstand der Haarfläche von der Kopfachse. Unter dem Kinn liegt sie nie tiefer als der Umhang. */
export function hairRadius(turn: number, y: number): number {
  if (y >= SOFT) return shell(turn, y);
  // Mittel über ein Stück der Höhe: Das Haar schwenkt schon ab dem Kinn auf die Schulter zu, statt auf ihr zu knicken
  let sum = 0;
  for (const [d, w] of NEAR) sum += w * Math.max(shell(turn, y + d), onCape(turn, Math.min(y + d, REST)) * smooth(SOFT, REST, y + d));
  return Math.max(sum + 0.0035 * smooth(SOFT, REST, y), y < REST ? onCape(turn, y) : 0);
}
/** Ab hier zieht die Schulter das Haar nach außen */
const SOFT = 1.4, NEAR = [[-0.036, 0.1], [-0.022, 0.2], [-0.008, 0.2], [0.008, 0.2], [0.022, 0.2], [0.036, 0.1]] as const;
/** Höhe, in der das Haar auf der Schulter aufliegt */
const REST = 1.256;
const table = new Map<number, number>();
/** Umhang unter dem Haar, in Stufen von einem Grad und zwei Millimetern gemerkt */
function onCape(turn: number, y: number): number {
  const deg = Math.round((wrap(turn) * 180) / Math.PI), row = Math.round(y * 500), key = deg * 10000 + row, known = table.get(key);
  if (known !== undefined) return known;
  let far = 0;
  for (let d = -9; d <= 9; d += 3) { const a = ((deg + d) * Math.PI) / 180, height = Math.max(row / 500, 1.128); let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const v = (lo + hi) / 2; if (capeAt(a, v).y > height) lo = v; else hi = v; } const p = capeAt(a, lo, 0.0065); far = Math.max(far, Math.hypot(p.x, p.z - Z)); }
  table.set(key, far);
  return table.get(key)!;
}

export type Lock = { root: number; /** Winkel, in dem sie fällt */ fall: number; to: number; width: number; thick: number; layer: number; lift: number; curl: number; /** Anteil an der gemeinsamen Welle */ wave: number; id: number; steps: number; size: keyof typeof RINGS; /** 0 am Scheitel, 1 am Haaransatz */ start: number };
/** Querschnitte: breite Bahn mit flacher Wölbung und zwei Rillen, verdeckte Unterlage, Strähne, einzelnes Haar */
const RINGS = {
  wide: [[-1, 0], [-0.82, 0.55], [-0.5, 0.88], [-0.3, 0.8], [0, 1], [0.34, 0.82], [0.55, 0.9], [0.84, 0.52], [1, 0], [0, -0.3]], under: [[-1, 0], [-0.45, 0.85], [0.45, 0.85], [1, 0], [0, -0.3]], mid: [[-1, 0], [-0.55, 0.72], [0, 1], [0.55, 0.72], [1, 0], [0, -0.4]], fine: THREAD,
} as const;

/** Anteil der Bahn, der über der Kuppel liegt */
const crown = (l: Lock): number => { const skull = 0.115 * (1 - l.start * 0.6); return skull / (skull + Math.max(0.02, MID - l.to)); };
/** Punkt der Strähne: Kuppel bis zum Haaransatz, dann freier Fall. `off` Meter quer dazu, der Hülle folgend. */
export function lockPath(l: Lock): (t: number, off?: number) => Vector3 {
  const cut = crown(l);
  return (t, off = 0) => {
    const over = Math.min(1, t / cut), down = clamp((t - cut) / (1 - cut)), a = mix(0.1 + l.start * 0.9, Math.PI / 2, over), y = t < cut ? MID + (TOP - MID) * Math.cos(a) : mix(MID, l.to, down);
    // Nachbarn schwingen gemeinsam: Die Welle hängt an der Höhe und nur langsam am Winkel
    const main = mix(l.root, l.fall, smooth(0.08, 0.8, t)), beat = (MID - y) * 21 + 1.3 * Math.sin(main * 1.4 + 0.6), swell = l.wave * smooth(1.45, 1.3, y), ease = smooth(0, 0.18, t), turn = main + 0.062 * swell * Math.sin(beat) + off / Math.max(0.045, hairRadius(main, y));
    const r = hairRadius(turn, y) + l.layer * ease - 0.004 * (1 - ease) + l.lift * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 0.0032 * swell * Math.cos(beat) - l.curl * smooth(0.6, 1, t) ** 1.5;
    return v3(Math.sin(turn) * r, y, Z + Math.cos(turn) * r + 0.022 * (1 - smooth(0, 0.35, t)) * Math.cos(l.root));
  };
}
/** Über der Kuppel stehen die Schnitte dichter, dort biegt sich die Bahn am stärksten */
const placed = (s: number, cut: number): number => (s < 0.44 ? (s / 0.44) * cut : cut + ((s - 0.44) / 0.56) * (1 - cut));
/** Breite und Dicke einer Bahn an der Stelle `t` */
function girth(l: Lock, t: number): [number, number] {
  const born = 0.5 + 0.5 * smooth(0, 0.3, t), from = l.size === "wide" ? 0.58 : 0.45;
  return [l.width * 0.5 * born * Math.max(0.012, 1 - smooth(from, 1.02, t) ** 1.3), l.thick * born * Math.max(0.05, 1 - smooth(0.66, 1.02, t))];
}
/** Normale quer über den Schnitt: breite Bahnen flach mit einer Rille, Strähnen rund */
const lean = (size: Lock["size"], a: number): number => (size === "wide" ? a * 0.42 + (Math.abs(a) < 0.4 ? a * 0.5 : 0) : a * 0.62);
function grow(net: Net, l: Lock): void {
  const path = lockPath(l), cut = crown(l);
  strand(net, { ring: RINGS[l.size], steps: l.steps, length: TOP - l.to, id: l.id, open: l.size === "fine", paint: net.paint }, (k) => {
    const t = placed(k / l.steps, cut), along = path(Math.min(1, t + 0.012)).sub(path(Math.max(0, t - 0.012))).normalize(), [half, h] = girth(l, t);
    const corner = (a: number, b: number) => {
      const q = path(t, a * half), out = v3(q.x, 0.02 + 0.1 * smooth(1.45, 1.57, q.y), q.z - Z).normalize(), up = out.addScaledVector(along, -out.dot(along)).normalize(), across = new Vector3().crossVectors(up, along);
      return [q.addScaledVector(up, b * h), b < 0 ? up.clone().negate() : up.clone().addScaledVector(across, lean(l.size, a)).normalize()] as const;
    };
    return { t, along, half, corner };
  });
}

const CHAINS: readonly (readonly [number, string])[] = [[-1.7, "hair_0"], [1.7, "hair_1"], [-2.34, "hair_2"], [2.34, "hair_3"], [Math.PI, "hair_4"]];
/** Wo das Haar auf der Schulter liegt, bremst das Tuch: Es geht dort mit der Brust, darunter schwingt es wieder frei. */
const rests = (turn: number, y: number): number => 0.75 * smooth(1.35, 1.27, y) * smooth(1.13, 1.2, y) * smooth(0.034, 0.01, hairRadius(turn, y) - onCape(turn, y));
/** Je Strähne feste Anteile der Ketten, je Höhe das Glied */
export function buildHair(paint: RGB, bone: (name: string) => number): FreshPart {
  const net = new Net("haar", paint), owner: Lock[] = [];
  for (const l of locks()) { grow(net, l); while (owner.length < net.count) owner.push(l); }
  const shares = new Map<Lock, readonly (readonly [string, number])[]>();
  for (const l of new Set(owner)) { const near = CHAINS.map(([a, name]) => [name, 1 / (Math.abs(wrap(l.fall - a)) + 0.08) ** 2] as const).sort((a, b) => b[1] - a[1]).slice(0, 2), sum = near[0]![1] + near[1]![1]; shares.set(l, near.map(([n, w]) => [n, w / sum] as const)); }
  const head = bone("head"), chest = bone("chest");
  return net.part([], (p, k) => {
    const l = owner[k]!, free = l.to > 1.32 ? 0 : smooth(1.432, 1.372, p.y);
    if (free === 0) return [[head, 1]];
    const a = smooth(1.37, 1.245, p.y), b = smooth(1.255, 1.135, p.y);
    // Die vorderen Bahnen liegen auf der Schulter: Sie gehen mit der Brust, nur ein Rest schwingt mit. Frei schwängen sie bei einer Wendung durch den Rumpf.
    if (Math.abs(l.fall) < 1.2) { const rest = smooth(1.4, 1.27, p.y), own = shares.get(l)![0]![0]; return [[head, 1 - free], [bone(`${own}_0`), free * (1 - 0.86 * rest)], [chest, free * 0.86 * rest]]; }
    // Vier Gewichte je Punkt: Die Strähne gehört zwei Ketten, je Höhe höchstens zwei Gliedern
    const held = free * rests(l.fall, p.y), swing = free - held;
    return [[head, 1 - free], [chest, held], ...shares.get(l)!.flatMap(([name, w]) => [[bone(`${name}_0`), swing * w * (1 - a)], [bone(`${name}_1`), swing * w * a * (1 - b)], [bone(`${name}_2`), swing * w * b]] as const)];
  });
}
/** Teile, die am Kopf sitzen */
export const onHead = (net: Net, head: number, from: readonly SourcePart[] = []): FreshPart => net.part(from, () => [[head, 1]]);
