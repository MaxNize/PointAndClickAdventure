// Ein Abschnitt der Türfahrt: die ruckärmste Bewegung zwischen zwei Punkten, an deren Enden Ort und Tempo feststehen und die
// Beschleunigung null ist. So gehen Anfahrt, gerade Strecke durch die Tür und Ausfahrt ohne Knick ineinander über.
import type { Vector3 } from "three";

export type Pose = { position: Vector3; speed: Vector3 };
export type Leg = { sec: number; at(t: number): Vector3 };

/** Glocke von 0 bis 1 mit Scheitel bei `top` und weichem Anfang und Ende */
const bump = (s: number, top: number) => { const k = 3 / top - 3; return (s ** 3 * (1 - s) ** k) / (top ** 3 * (1 - top) ** k); };

/** `bend`: So weit weicht der Weg aus, am weitesten nach dem Anteil `top` der Zeit, von der Tür aus gerechnet. An beiden Enden ändert das weder Ort noch Tempo noch Beschleunigung. */
export function leg(from: Pose, to: Pose, sec: number, bend: Vector3, top: number, door: "start" | "end"): Leg {
  const way = to.position.clone().sub(from.position), sum = (a: number, b: number) => from.speed.clone().multiplyScalar(a * sec).addScaledVector(to.speed, b * sec);
  const [c3, c4, c5] = [way.clone().multiplyScalar(10).sub(sum(6, 4)), way.clone().multiplyScalar(-15).add(sum(8, 7)), way.clone().multiplyScalar(6).sub(sum(3, 3))];
  return {
    sec,
    at(t) {
      const s = Math.min(1, Math.max(0, t / sec));
      return from.position.clone().addScaledVector(from.speed, sec * s).addScaledVector(c3, s ** 3).addScaledVector(c4, s ** 4).addScaledVector(c5, s ** 5)
        .addScaledVector(bend, bump(door === "start" ? s : 1 - s, top));
    },
  };
}

/** Mittlere Beschleunigung zum Quadrat: Je kleiner, desto ruhiger die Fahrt. Dazu die größte (m/s²) */
export function effort({ sec, at }: Leg, samples = 40): { mean: number; peak: number } {
  const dt = sec / samples, points = Array.from({ length: samples + 1 }, (_, i) => at(i * dt));
  let sum = 0, peak = 0;
  for (let i = 1; i < samples; i++) {
    const push = points[i - 1]!.clone().add(points[i + 1]!).addScaledVector(points[i]!, -2).lengthSq() / dt ** 4;
    sum += push;
    peak = Math.max(peak, push);
  }
  return { mean: sum / (samples - 1), peak: Math.sqrt(peak) };
}
export const strain = (l: Leg): number => effort(l).mean;

/** Schärfer (m/s²) beschleunigt keine Kamera, sonst ruckt es. Was darüber liegt, wiegt so schwer wie zu wenig Abstand. */
const MOST_PUSH = 20, HARSH = 200;

/** Sucht den ruhigsten Bogen, bei dem nichts zu nahe kommt: erst im Raster, dann feiner um den besten Fund. */
export function calmest(make: (along: number, aside: number) => Leg, trouble: (leg: Leg) => number): { leg: Leg; cost: number; trouble: number } {
  let best: { leg: Leg; cost: number; trouble: number; along: number; aside: number } | undefined;
  const look = (along: number, aside: number) => {
    const next = make(along, aside), { mean, peak } = effort(next), near = trouble(next) + HARSH * Math.max(0, peak - MOST_PUSH), cost = near + mean;
    if (!best || cost < best.cost) best = { leg: next, cost, trouble: near, along, aside };
  };
  for (const along of [-0.6, 0, 0.6]) for (let aside = -2.4; aside < 2.5; aside += 0.4) look(along, aside);
  for (const step of [0.2, 0.1, 0.05]) {
    const { along, aside } = best!;
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) look(along + a * step, aside + b * step);
  }
  return best!;
}

/** Von 0 auf 1 mit weichem Anfang und Ende und gleichmäßiger Mitte: So dreht der Blick, ohne in der Mitte zu reißen. */
export function glide(x: number): number {
  const s = Math.min(1, Math.max(0, x)), soft = 0.36, top = 1 / (1 - soft);
  // Fläche unter einer Rampe, die auf `soft` weich ansteigt
  const ramp = (q: number) => soft * (q ** 3 - q ** 4 / 2);
  if (s < soft) return top * ramp(s / soft);
  if (s > 1 - soft) return 1 - top * ramp((1 - s) / soft);
  return top * (soft / 2 + s - soft);
}
