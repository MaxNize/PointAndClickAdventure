// Wie ruhig ist eine Kamerafahrt? Misst Tempo, Beschleunigung und Schwenk, für die Tests und zum Abstimmen der Werte.
export type Pose = { position: readonly [number, number, number]; target: readonly [number, number, number] };
export type Calm = { t: number; speed: number; pull: number; /** Schwenk in Grad je s, rechts positiv */ pan: number; tilt: number; /** Grad je s² */ twist: number };

/** Grenzen für jede Kamera einer Szene: m/s², °/s, °/s, °/s². Sie werden nicht gelockert. */
export const LIMITS = { pull: 2, pan: 12, tilt: 6, twist: 12 } as const;

const DEG = 180 / Math.PI, STEP = 0.02;
const angles = ({ position: p, target: q }: Pose) => { const [x, y, z] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; return [Math.atan2(x, -z) * DEG, Math.atan2(y, Math.hypot(x, z)) * DEG] as const; };

export function calmOf(at: (t: number) => Pose, from: number, to: number, every = 0.1): Calm[] {
  const out: Calm[] = [];
  for (let t = from + STEP; t < to - STEP; t += every) {
    const [a, b, c] = [at(t - STEP), at(t), at(t + STEP)], v = angles(b), [u, w] = [a, c].map((p) => { const [yaw, tilt] = angles(p); return [yaw - 360 * Math.round((yaw - v[0]) / 360), tilt] as const; }) as [typeof v, typeof v], sum = (f: (i: 0 | 1 | 2) => number) => Math.hypot(f(0), f(1), f(2));
    out.push({
      t, speed: sum((i) => (c.position[i] - a.position[i]) / (2 * STEP)), pull: sum((i) => (a.position[i] - 2 * b.position[i] + c.position[i]) / STEP ** 2),
      pan: (w[0] - u[0]) / (2 * STEP), tilt: (w[1] - u[1]) / (2 * STEP), twist: Math.hypot(u[0] - 2 * v[0] + w[0], u[1] - 2 * v[1] + w[1]) / STEP ** 2,
    });
  }
  return out;
}
/** Bleibt alles unter den Grenzen? 3 % Luft, weil nur an einzelnen Zeitpunkten gemessen wird. */
export const isCalm = (calm: readonly Calm[]) => calm.every((c) => (Object.keys(LIMITS) as (keyof typeof LIMITS)[]).every((of) => 1.03 * Math.abs(c[of]) <= LIMITS[of]));
/** Zeitpunkte, an denen der Schwenk die Richtung wechselt. Unter `still` Grad je s gilt er als ruhend. */
export function turnsBack(calm: readonly Calm[], still = 1): number[] {
  const out: number[] = []; let side = 0;
  for (const { t, pan } of calm) { if (Math.abs(pan) < still) continue; const now = Math.sign(pan); if (side && now !== side) out.push(t); side = now; }
  return out;
}
