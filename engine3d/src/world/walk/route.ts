// Weg und Tempo eines laufenden Dings: Punkte im Grundriss werden zu einer runden Spur, die Zeit wird zu Strecke und
// Tempo. Reine Rechnung. Alles ist eine Funktion der Zeit, deshalb gleich bei 30 und 60 Bildern und beliebig vor- und
// zurückspulbar.

export type RouteSpec = {
  /** Punkte in Metern, [x, z] */
  path: readonly (readonly [number, number])[];
  /** Reisetempo in m/s */
  speed: number;
  /** Anfahren und Bremsen in m/s² (Mittel) */
  accelerate: number; brake: number;
  /** Am ersten Punkt schon in vollem Tempo */
  moving?: boolean | undefined;
};
/** Ort und Blickrichtung (um y, 0 = +z) */
export type Place = { x: number; z: number; yaw: number };
export type Route = {
  readonly length: number;
  /** Ab hier steht es */
  readonly seconds: number;
  /** Strecke, Tempo und Beschleunigung zur Zeit `t`. Vor 0 rollt ein schon laufendes Ding rückwärts weiter. */
  at(t: number): { s: number; v: number; a: number };
  /** Ort nach `s` Metern, davor und dahinter geradeaus weiter */
  place(s: number): Place;
};

const SAMPLES = 24;
type V2 = [number, number];

/** Catmull-Rom durch alle Punkte, an den Enden gerade weitergeführt */
function curve(path: RouteSpec["path"]): V2[] {
  const beyond = (a: readonly [number, number], b: readonly [number, number]): V2 => [2 * a[0] - b[0], 2 * a[1] - b[1]];
  const p = [beyond(path[0]!, path[1]!), ...path, beyond(path.at(-1)!, path.at(-2)!)], out: V2[] = [[...path[0]!]];
  for (let i = 1; i < p.length - 2; i++) {
    const [a, b, c, d] = [p[i - 1]!, p[i]!, p[i + 1]!, p[i + 2]!];
    for (let k = 1; k <= SAMPLES; k++) {
      const t = k / SAMPLES, at = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  return out;
}

/** Weg in Metern nach dem Anteil `u` einer weichen Rampe auf Tempo 1 in Zeit 1 */
const ramp = (u: number) => u ** 3 - u ** 4 / 2;
const smooth = (u: number) => u * u * (3 - 2 * u), slope = (u: number) => 6 * u * (1 - u);

export function createRoute(spec: RouteSpec): Route {
  const points = curve(spec.path), sums = [0], yaws: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const dx = points[i]![0] - points[i - 1]![0], dz = points[i]![1] - points[i - 1]![1], yaw = Math.atan2(dx, dz), last = yaws.at(-1) ?? yaw;
    sums.push(sums[i - 1]! + Math.hypot(dx, dz));
    yaws.push(last + Math.atan2(Math.sin(yaw - last), Math.cos(yaw - last)));
  }
  const length = sums.at(-1)!;
  if (!(length > 0)) throw new Error("walk.path-empty: Der Weg hat keine Länge");
  // Zu kurz für das volle Tempo: Dann bleibt es darunter.
  const { accelerate, brake, moving = false } = spec, up = moving ? 0 : 1 / (2 * accelerate), down = 1 / (2 * brake);
  const speed = Math.min(spec.speed, Math.sqrt(length / (up + down))), rise = moving ? 0 : speed / accelerate, fall = speed / brake;
  const cruise = (length - speed * (rise + fall) / 2) / speed, seconds = rise + cruise + fall;

  /** Richtung in der Mitte jedes Stücks, dazwischen gemischt, sonst knickt der Körper */
  const yawAt = (i: number, u: number) => {
    const here = yaws[i]!, other = yaws[Math.min(yaws.length - 1, Math.max(0, i + (u < 0.5 ? -1 : 1)))]!;
    return here + (other - here) * Math.abs(u - 0.5);
  };
  return {
    length, seconds,
    at(t) {
      if (t < 0) return moving ? { s: t * speed, v: speed, a: 0 } : { s: 0, v: 0, a: 0 };
      if (t < rise) return { s: speed * rise * ramp(t / rise), v: speed * smooth(t / rise), a: (speed * slope(t / rise)) / rise };
      if (t < rise + cruise) return { s: speed * (rise / 2 + t - rise), v: speed, a: 0 };
      if (t >= seconds) return { s: length, v: 0, a: 0 };
      const u = (seconds - t) / fall;
      return { s: length - speed * fall * ramp(u), v: speed * smooth(u), a: (-speed * slope(u)) / fall };
    },
    place(s) {
      let lo = 0, hi = sums.length - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (sums[mid]! <= s) lo = mid; else hi = mid; }
      const u = (s - sums[lo]!) / (sums[hi]! - sums[lo]!), [a, b] = [points[lo]!, points[hi]!];
      return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, yaw: yawAt(lo, Math.min(1, Math.max(0, u))) };
    },
  };
}
