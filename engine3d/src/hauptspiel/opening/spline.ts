// Kubischer Spline durch alle Stützpunkte, mit Ruhe an beiden Enden. Ort, Geschwindigkeit und Beschleunigung sind stetig: Eine Kamera
// darauf ruckt nicht. Anders als `through` (features/director/track.ts), dort springt die Beschleunigung an jedem Punkt.
export type Knot = { t: number; v: readonly number[] };

/** Steigungen an den Stützpunkten: Lösung des dreigliedrigen Gleichungssystems, an den Enden 0 */
function slopes(x: readonly number[], y: readonly number[]): number[] {
  const n = x.length, h = (i: number) => x[i + 1]! - x[i]!, rise = (i: number) => (y[i + 1]! - y[i]!) / h(i), upper = [0], right = [0], out = Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const below = 1 / h(i - 1), above = 1 / h(i), middle = 2 * (below + above) - below * upper[i - 1]!;
    upper.push(above / middle);
    right.push((3 * (rise(i - 1) * below + rise(i) * above) - below * right[i - 1]!) / middle);
  }
  for (let i = n - 2; i > 0; i--) out[i] = right[i]! - upper[i]! * out[i + 1]!;
  return out;
}

export function spline(knots: readonly Knot[]): (t: number) => number[] {
  const x = knots.map((k) => k.t), rows = knots[0]!.v.map((_, c) => { const y = knots.map((k) => k.v[c]!); return { y, m: slopes(x, y) }; });
  return (at) => {
    const t = Math.min(x.at(-1)!, Math.max(x[0]!, at)), i = Math.max(0, Math.min(x.length - 2, x.findIndex((v) => v > t) - 1 + (t >= x.at(-1)! ? x.length : 0))), h = x[i + 1]! - x[i]!, u = (t - x[i]!) / h;
    return rows.map(({ y, m }) => (1 + 2 * u) * (1 - u) ** 2 * y[i]! + u * (1 - u) ** 2 * h * m[i]! + u * u * (3 - 2 * u) * y[i + 1]! + u * u * (u - 1) * h * m[i + 1]!);
  };
}
