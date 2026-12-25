// Griff um einen Gegenstand mit rundem Querschnitt: sucht je Finger die Beugung, bei der Kuppe und mittleres Glied anliegen und
// nichts hineinragt. Fest gerechnet beim Bau, damit die Finger den Hals des Kolbens wirklich umfassen.
import type { Vector3 } from "three";
import { Euler, Quaternion } from "three";
import { FINGERS } from "../import/poseStage.ts";
import { JOINTS, THICK, type Finger } from "./hand.ts";

/** Abstand eines Punkts im Raum der Hand vom Gegenstand, innen negativ */
export type Thing = (p: Vector3) => number;
/** Beugung der drei Glieder und Spreizen in Grad. Beim Daumen: Drehung der Wurzel um z und y, dann die Beugung */
export type Bend = readonly [number, number, number, number, number];
export type Hold = Record<Finger, Bend>;
const RAD = Math.PI / 180, turn = (x: number, y: number, z: number) => new Quaternion().setFromEuler(new Euler(x * RAD, y * RAD, z * RAD, "ZYX"));

/** Drehungen der drei Gelenke, rechte Hand. Die linke spiegelt y und z. */
export function turnsOf(f: Finger, [a, b, c, d, e]: Bend): [Quaternion, Quaternion, Quaternion] {
  if (f === "thumb") return [turn(a, e, -d), turn(b, 0, -b * 0.35), turn(c, 0, -c * 0.35)];
  return [turn(d, 0, -a), turn(0, 0, -b), turn(0, 0, -c)];
}
type Spot = { at: Vector3; r: number; part: number };
/** Mitten der Glieder entlang des Fingers im Raum der Hand, je mit Radius */
export function reachOf(f: Finger, bend: Bend): Spot[] {
  const j = JOINTS[f], r = THICK[f], turns = turnsOf(f, bend), q = new Quaternion(), at = j[0].clone(), out: Spot[] = [];
  for (let i = 0; i < 3; i++) {
    q.multiply(turns[i]!); const way = j[i + 1]!.clone().sub(j[i]!).applyQuaternion(q);
    for (const t of [0.25, 0.5, 0.75, 1]) out.push({ at: at.clone().addScaledVector(way, t), r: (r[i]! + (r[i + 1]! - r[i]!) * t) / 1000, part: i + t });
    at.add(way);
  }
  return out;
}

const LIMITS: Record<"finger" | "thumb", readonly (readonly [number, number])[]> = { finger: [[-8, 82], [4, 98], [2, 62], [-11, 11], [0, 0]], thumb: [[-34, 30], [0, 42], [0, 50], [-8, 62], [-30, 30]] };
/** So liegt die Hand locker: zum kleinen Finger hin stärker gebeugt */
export const EASY: Hold = { thumb: [4, 10, 12, 14, 0], index: [14, 20, 10, 1, 0], middle: [18, 26, 13, 0, 0], ring: [23, 32, 16, 0, 0], pinky: [28, 34, 18, -2, 0] };

/** Verbessert jeden Winkel einzeln, erst grob, dann fein */
function settle(from: Bend, limits: readonly (readonly [number, number])[], cost: (b: Bend) => number): Bend {
  let best = from, low = cost(from);
  for (let step = 16; step > 0.3; step /= 2) for (let again = 0; again < 14; again++) {
    const before = low;
    for (let i = 0; i < 5; i++) for (const s of [-step, step]) {
      const next = best.map((v, k) => (k === i ? Math.min(limits[i]![1], Math.max(limits[i]![0], v + s)) : v)) as unknown as Bend, c = cost(next);
      if (c < low) { low = c; best = next; }
    }
    if (low === before) break;
  }
  return best;
}

export type Wish = { /** Finger, die anliegen sollen, mit Gewicht */ touch: Partial<Record<Finger, number>>; start?: Partial<Hold>; /** Ort der Kuppe */ aim?: Partial<Record<Finger, Vector3>> };
export function holdOf(thing: Thing, { touch, start = {}, aim = {} }: Wish): Hold {
  const done: { at: Vector3; r: number }[] = [], hold = {} as Record<Finger, Bend>;
  for (const f of FINGERS) {
    const easy = start[f] ?? EASY[f], limits = LIMITS[f === "thumb" ? "thumb" : "finger"], weight = touch[f] ?? 0, goal = aim[f];
    /** Wie schlecht ein Punkt des Fingers liegt: im Gegenstand, vor ihm, neben dem Ziel, in einem anderen Finger */
    const wrong = ({ at, r, part }: Spot): number => {
      const gap = (thing(at) - r) * 1000, tip = part === 2.75, press = tip ? weight : part === 1.5 ? weight * 0.25 : 0;
      const others = done.reduce((s, o) => s + Math.min(0, (at.distanceTo(o.at) - (r + o.r) * 0.93) * 1000) ** 2 * 6, 0);
      return Math.min(0, gap) ** 2 * 30 + press * gap * gap + (goal && tip ? (at.distanceTo(goal) * 1000) ** 2 / 4 : 0) + others;
    };
    // Glieder beugen sich miteinander, das letzte etwa halb so weit wie das mittlere
    const stiff = (b: Bend) => b.reduce((s, v, i) => s + ((v - easy[i]!) / 13) ** 2, 0) + (f === "thumb" ? 0 : ((b[2] - b[1] * 0.55) / 9) ** 2);
    const cost = (b: Bend): number => reachOf(f, b).reduce((s, spot) => s + wrong(spot), stiff(b));
    // Mehrere Anfänge, von locker bis geschlossen: Aus einem allein bliebe ein Finger manchmal auf der falschen Seite hängen
    const found = [1, 0.5, 1.5].map((s) => settle(easy.map((v, i) => (i < 3 ? v * s : v)) as unknown as Bend, limits, cost)).sort((a, b) => cost(a) - cost(b))[0]!;
    hold[f] = found; done.push(...reachOf(f, found));
  }
  return hold;
}
