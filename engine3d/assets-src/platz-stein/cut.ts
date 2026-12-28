// Schneidet ein Dreiecksnetz an den Grenzen eines Risses auf: Rand, Kante und Glut bekommen klare Linien, statt in einem Dreieck zu verlaufen.
// Wo eine Kante geschnitten wird, hängt nur von ihren zwei Enden ab. Nachbarn schneiden sie genauso, es entstehen keine Löcher.
export type Dot = readonly [x: number, y: number];

/** Zerlegt Dreiecke entlang `value = level` für jede Grenze. `values` wächst mit `points`, je Punkt ein Wert. */
export function contour(points: Dot[], values: number[], triangles: readonly number[], levels: readonly number[]): number[] {
  let now = [...triangles];
  for (const level of levels) {
    const known = new Map<string, number>(), next: number[] = [];
    const cross = (a: number, b: number): number => {
      const [p, q] = a < b ? [a, b] : [b, a], key = `${p},${q}`, old = known.get(key);
      if (old !== undefined) return old;
      const t = (level - values[p]) / (values[q] - values[p]), at = points.push([points[p][0] + (points[q][0] - points[p][0]) * t, points[p][1] + (points[q][1] - points[p][1]) * t]) - 1;
      values[at] = level;
      known.set(key, at);
      return at;
    };
    for (let i = 0; i < now.length; i += 3) {
      const t = [now[i], now[i + 1], now[i + 2]], side = t.map((k) => Math.sign(values[k] - level)), odd = [0, 1, 2].find((k) => side[k] !== 0 && side[(k + 1) % 3] !== side[k] && side[(k + 2) % 3] !== side[k]);
      if (odd === undefined || !(side.includes(1) && side.includes(-1))) { next.push(...t); continue; }
      const [a, b, c] = [t[odd], t[(odd + 1) % 3], t[(odd + 2) % 3]], [sb, sc] = [side[(odd + 1) % 3], side[(odd + 2) % 3]];
      // Liegt eine Ecke genau auf der Grenze, genügt ein Schnitt durch die Kante gegenüber.
      if (sb === 0) { const m = cross(a, c); next.push(a, b, m, m, b, c); } else if (sc === 0) { const m = cross(a, b); next.push(a, m, c, m, b, c); }
      else { const m = cross(a, b), k = cross(a, c); next.push(a, m, k, m, b, c, m, c, k); }
    }
    now = next;
  }
  return now;
}
