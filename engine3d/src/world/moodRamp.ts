// Rampe einer Bildstimmung. Bei „Bewegung verringern“ wechselt sie nie schneller als `CALM_MS`, in beide Richtungen.
import { createFlywheel, type Flywheel } from "./flywheel.ts";

export const CALM_MS = 700;

/** Beide Räder laufen mit, gelesen wird das passende: Die Einstellung kann sich im laufenden Spiel ändern. */
export function moodRamp({ ms, offMs = ms }: { ms: number; offMs?: number | undefined }, calm: () => boolean = () => false): Flywheel {
  const usual = createFlywheel(0, ms / 1000, offMs / 1000), slow = createFlywheel(0, Math.max(ms, CALM_MS) / 1000, Math.max(offMs, CALM_MS) / 1000);
  const wheel = () => (calm() ? slow : usual);
  return { turns: (t) => wheel().turns(t), level: (t) => wheel().level(t), set: (on, t, snap) => { usual.set(on, t, snap); slow.set(on, t, snap); } };
}
