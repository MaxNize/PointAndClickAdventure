// Einzelne Geräusche einer Szene nach der Uhr. Ein Sprung überspringt sie, statt alles Versäumte auf einmal nachzuholen.
import type { Spot } from "../../features/sound/mixer.ts";

/** Länger (s) dauert kein Bild. Was mehr Zeit überbrückt, ist ein Sprung. */
export const LEAP = 0.5;
export type Timed<T> = { at: number; do: T };
export const dueIn = <T>(list: readonly Timed<T>[], from: number, to: number): T[] => (to - from > LEAP ? [] : list.filter(({ at }) => at > from && at <= to).map((e) => e.do));

/** Wie das Mischpult (mixer.ts, `play`) mit dem Abstand leiser wird */
const falloff = (m: number) => 4 / (4 + 0.7 * (Math.max(4, m) - 4));
/** Etwas sehr Fernes in seiner Richtung, aber nur `m` Meter weit weg. `gain` gleicht aus, was das Mischpult dafür abzieht. */
export function towards(eye: Spot, target: Spot, m: number): { at: Spot; gain: number } {
  const [x, y, z] = [target.x - eye.x, target.y - eye.y, target.z - eye.z], k = m / Math.max(1e-6, Math.hypot(x, y, z));
  return { at: { x: eye.x + x * k, y: eye.y + y * k, z: eye.z + z * k }, gain: 1 / falloff(m) };
}
