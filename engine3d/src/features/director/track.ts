// Kamerafahrt über mehrere Stützpunkte mit festen Zeiten, für Szenen, die etwas der Reihe nach zeigen. Reine Rechnung.
import { MathUtils } from "three";

export type V3 = readonly [number, number, number];

/** Kubisch durch alle Stützpunkte, an beiden Enden in Ruhe */
export function through(keys: readonly { t: number; v: V3 }[], t: number): V3 {
  if (t <= keys[0]!.t) return keys[0]!.v;
  const last = keys.length - 1;
  if (t >= keys[last]!.t) return keys[last]!.v;
  const i = keys.findIndex((_, n) => n < last && t < keys[n + 1]!.t), a = keys[i]!, b = keys[i + 1]!, dt = b.t - a.t, x = (t - a.t) / dt;
  const slope = (n: number, axis: 0 | 1 | 2) => (n === 0 || n === last ? 0 : (keys[n + 1]!.v[axis] - keys[n - 1]!.v[axis]) / (keys[n + 1]!.t - keys[n - 1]!.t));
  const at = (axis: 0 | 1 | 2) => {
    const x2 = x * x, x3 = x2 * x;
    return (2 * x3 - 3 * x2 + 1) * a.v[axis] + (x3 - 2 * x2 + x) * dt * slope(i, axis) + (3 * x2 - 2 * x3) * b.v[axis] + (x3 - x2) * dt * slope(i + 1, axis);
  };
  return [at(0), at(1), at(2)];
}

/** Bild zu einem Zeitpunkt (s), raumlokale Meter. `blur`: Stärke der Unschärfe, scharf ist `target`. */
export type Key = { t: number; position: V3; target: V3; fov: number; blur?: number };
export type TrackLook = Omit<Key, "t"> & { blur: number };

/** Mehrere Einstellungen hintereinander: Mit dem ersten Punkt einer Einstellung wird auf sie geschnitten. */
export function lookOf(takes: readonly (readonly Key[])[], t: number): TrackLook {
  const keys = takes.findLast((take) => t >= take[0]!.t) ?? takes[0]!;
  const next = keys.findIndex((k) => k.t > t), b = keys.at(next)!, a = next > 0 ? keys[next - 1]! : b, k = a === b ? 0 : MathUtils.smoothstep(t, a.t, b.t);
  return {
    position: through(keys.map(({ t: at, position: v }) => ({ t: at, v })), t), target: through(keys.map(({ t: at, target: v }) => ({ t: at, v })), t),
    fov: MathUtils.lerp(a.fov, b.fov, k), blur: MathUtils.lerp(a.blur ?? 0, b.blur ?? 0, k),
  };
}
