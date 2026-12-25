// Folge eines Umhangs durch einen Clip. Fährt eine Hand schnell unter dem Saum hervor, gibt es oft zwei gültige Lagen: das Tuch auf dem
// Unterarm oder dahinter. Für jedes Bild stehen deshalb drei zur Wahl: aus der Ruhe gerechnet, vom vorigen und vom nächsten Bild her.
// Genommen wird die Folge, bei der am wenigsten Ärmel durch das Tuch kommt, auch zwischen zwei Bildern.
import { type AnimationClip, type Quaternion } from "three";
import type { Lay } from "./drape.ts";

export type Known = { lay: Lay; pose: readonly Quaternion[] };
/** Rechnet in der jetzigen Haltung der Figur */
export type Tailor = {
  /** Drehungen der Armgelenke */ arms(): readonly Quaternion[]; /** Lage aus der Ruhe heraus */ fresh(): Lay; /** Lage von einer bekannten her */ onward(from: Known): Lay;
  /** Zahl der Ärmelpunkte vor dem Tuch */ outside(lay: Lay): number;
};
const DEG = Math.PI / 180;
/** Bilder je Sekunde in schneller und in ruhiger Bewegung, und ab welcher Drehung eines Arms sie schnell ist */
const FPS = { fast: 45, calm: 10 }, CALM = 1.5 * DEG;
/** Ab diesem Winkel sind zwei Lagen verschieden. Was ein Bogenmaß kostet, in Punkten vor dem Tuch: als Sprung zum nächsten Bild, und als
 *  Abstand von der Lage aus der Ruhe. Ohne den zweiten bliebe das Tuch in der Luft stehen, wenn der Arm längst wieder hängt. */
const APART = 2 * DEG, LEAP = 6, DRIFT = 2;
/** Drehen sich die Bahnen von Bild zu Bild weiter, stehen dort und so viele Bilder davor und danach andere Lagen zur Wahl */
const RESTLESS = 7 * DEG, AROUND = 16;

/** Zeiten, zu denen gerechnet wird: dicht, wo sich ein Arm bewegt, sonst zehnmal je Sekunde */
export function timesOf(clip: AnimationClip, arms: () => readonly Quaternion[], show: (time: number) => void): number[] {
  const count = Math.max(2, Math.ceil(clip.duration * FPS.fast)), kept = [0];
  show(0);
  let pose = arms();
  for (let i = 1; i <= count; i++) {
    const time = (i / count) * clip.duration;
    show(time);
    const now = arms(), far = Math.max(...now.map((q, k) => q.angleTo(pose[k]!)));
    if (i === count || far > CALM || time - kept.at(-1)! > 1 / FPS.calm - 1e-6) { kept.push(time); pose = now; }
  }
  return kept;
}

const between = (a: Lay, b: Lay, k: number): Lay => a.map(({ turn, shift }, i) => ({ turn: turn.clone().slerp(b[i]!.turn, k), shift: shift.clone().lerp(b[i]!.shift, k) }));
/** Weiteste Drehung einer Bahn von einer Lage zur anderen */
const leap = (a: Lay, b: Lay): number => Math.max(...a.map(({ turn }, i) => turn.angleTo(b[i]!.turn)));
/** Glättet über je drei Bilder. Eine Falte, die in einem Bild umspringt, wandert so, statt zu zucken. */
const smoothed = (list: readonly Lay[]): Lay[] => list.map((lay, i) => (i === 0 || i === list.length - 1 ? lay : between(lay, between(list[i - 1]!, list[i + 1]!, 0.5), 0.5)));

/** Beste Folge durch die Lagen, die je Bild zur Wahl stehen */
export function chosen(times: readonly number[], tailor: Tailor, show: (time: number) => void): Lay[] {
  const poses = times.map((t) => { show(t); return tailor.arms(); }), options = times.map((t) => { show(t); return [tailor.fresh()]; });
  const jumps = options.flatMap(([now], i) => (i > 0 && leap(options[i - 1]![0]!, now!) > RESTLESS ? [i] : []));
  const pass = (order: readonly number[]) => {
    let last = options[order[0]!]![0]!;
    for (const [n, i] of order.entries()) {
      if (n === 0 || !jumps.some((j) => Math.abs(j - i) <= AROUND)) { last = options[i]![0]!; continue; }
      show(times[i]!);
      last = tailor.onward({ lay: last, pose: poses[order[n - 1]!]! });
      // Einig mit einer bekannten Lage: Dann weiter von ihr aus
      const same = options[i]!.find((o) => leap(o, last) < APART);
      if (same) last = same; else options[i]!.push(last);
    }
  };
  const order = times.map((_, i) => i);
  pass(order); pass(order.toReversed());
  let ways = options[0]!.map((lay) => ({ cost: 0, list: [lay] }));
  for (let i = 1; i < times.length; i++) {
    const alone = ways.length === 1 && options[i]!.length === 1;
    show(times[i]!);
    const own = options[i]!.map((lay) => (alone ? 0 : tailor.outside(lay) + DRIFT * leap(lay, options[i]![0]!)));
    show((times[i - 1]! + times[i]!) / 2);
    ways = options[i]!.map((lay, k) => ways.map(({ cost, list }) => ({ cost: alone ? cost : cost + own[k]! + tailor.outside(between(list.at(-1)!, lay, 0.5)) + LEAP * leap(list.at(-1)!, lay), list: [...list, lay] })).reduce((a, b) => (b.cost < a.cost ? b : a)));
  }
  const list = ways.reduce((a, b) => (b.cost < a.cost ? b : a)).list;
  // Nur glätten, wo dadurch kein Ärmel durchkommt
  return smoothed(list).map((soft, i) => { show(times[i]!); return tailor.outside(soft) > tailor.outside(list[i]!) ? list[i]! : soft; });
}
