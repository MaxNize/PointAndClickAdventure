// Bewegung `gauge` (docs/vertrag/messwert.md): Ein Knoten folgt einem Wert des Kerns, etwa der Balken einer Waage der Summe darauf.
// Ohne three und ohne Browser wie motions.ts.
import type { WorldState } from "@engine/core/state/conditions.ts";
import { createSpring } from "./flywheel.ts";
import type { Motion, MotionOf, Pose } from "./motionSchema.ts";

/** Wert des Kerns zu einem Namen wie `scale.<id>`. Ohne Ergebnis bleibt der Knoten in Ruhe, die Prüfung meldet es. */
export type ReadGauge = (name: string, state: WorldState) => number | undefined;
type Stops = MotionOf<"gauge">["stops"];
type Channel = keyof Pose;

/** Was ein Kanal ohne Angabe bedeutet */
const neutral = (c: Channel) => (c === "scale" || c === "sy" ? 1 : 0);
const channelsOf = (poses: readonly Pose[]) => [...new Set(poses.flatMap((p) => Object.keys(p) as Channel[]))];

/** Lage bei `value`: zwischen zwei Stufen gerade, außerhalb die der letzten Stufe. */
export function poseAt(stops: Stops, value: number): Pose {
  const i = stops.findIndex(([at]) => at > value);
  if (i <= 0) return stops.at(i)?.[1] ?? {};
  const [[from, a], [to, b]] = [stops[i - 1]!, stops[i]!], share = (value - from) / (to - from);
  return Object.fromEntries(channelsOf([a, b]).map((c) => {
    const start = a[c] ?? neutral(c);
    return [c, start + ((b[c] ?? neutral(c)) - start) * share];
  }));
}

export type Gauge = {
  /** Neuer Wert ab `t`. `snap`: sofort und in Ruhe dort. */
  set(value: number, t: number, snap?: boolean): void;
  pose(t: number): Pose;
};

/**
 * Mit `hz` und `damping` federt die Lage und nicht der Wert: Sonst schwänge ein Balken über einen Knick in `stops` schief und
 * an den Enden gar nicht. Bei „Bewegung verringern“ geht dieselbe Feder ohne Nachschwingen ans Ziel.
 */
function createGauge({ stops, hz, damping }: MotionOf<"gauge">, calm: () => boolean): Gauge {
  let aim: Pose = {};
  const spring = (c: Channel, d: number) => createSpring(hz!, d, 0, neutral(c));
  const springs = hz === undefined || damping === undefined ? undefined
    : channelsOf(stops.map(([, p]) => p)).map((c) => ({ c, free: spring(c, damping), still: spring(c, 1) }));
  return {
    set(value, t, snap) {
      aim = poseAt(stops, value);
      for (const { c, free, still } of springs ?? []) for (const s of [free, still]) s.set(aim[c] ?? neutral(c), t, snap);
    },
    pose(t) {
      if (!springs) return aim;
      const quiet = calm();
      return Object.fromEntries(springs.map(({ c, free, still }) => [c, (quiet ? still : free).value(t)]));
    },
  };
}

/** Alle `gauge` eines Raums mit ihrem Namen */
export const gaugesOf = (motions: Readonly<Record<string, Motion>>, calm: () => boolean): ReadonlyMap<string, Gauge> =>
  new Map(Object.entries(motions).flatMap(([name, m]) => (m.type === "gauge" ? [[name, createGauge(m, calm)] as const] : [])));

/**
 * Liest die Werte aller `gauge` eines Raums und gibt sie an `set` weiter. Ohne `state` gilt der Spielstand vom letzten Abgleich.
 * Gelesen wird in jedem Bild: Ein Wert darf auch zwischen zwei Abgleichen laufen, sobald `state` ihn mitbringt.
 */
export function followGauges(motions: Readonly<Record<string, Motion>>, read: ReadGauge | undefined, set: (motion: string, value: number, t: number, snap: boolean) => void) {
  const all = Object.entries(motions).flatMap(([name, m]) => (m.type === "gauge" ? [{ name, from: m.read }] : []));
  let last: WorldState | undefined;
  return (t: number, state: WorldState | undefined = last, snap = false): void => {
    last = state;
    for (const { name, from } of all) {
      const value = state && read?.(from, state);
      if (value !== undefined) set(name, value, t, snap);
    }
  };
}
