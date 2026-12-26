// Legt ein flaches Element der Oberfläche perspektivisch auf eine Fläche im Bild: aus vier Ecken wird ein `matrix3d`.
export type XY = readonly [number, number];
/** Abbildung x' = (a·x + b·y + c) / (g·x + h·y + 1), y' entsprechend, als [a b c d e f g h] */
export type Projection = readonly number[];

/** Löst das Gleichungssystem mit Zeilentausch. */
function solve(rows: number[][]): number[] {
  const n = rows.length;
  for (let c = 0; c < n; c++) {
    let best = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(rows[r]![c]!) > Math.abs(rows[best]![c]!)) best = r;
    [rows[c], rows[best]] = [rows[best]!, rows[c]!];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = rows[r]![c]! / rows[c]![c]!;
      for (let k = c; k <= n; k++) rows[r]![k]! -= f * rows[c]![k]!;
    }
  }
  return rows.map((row, i) => row[n]! / row[i]!);
}

/** `from`: vier Punkte im Element, `to`: wo sie im Bild liegen */
export function projection(from: readonly XY[], to: readonly XY[]): Projection {
  return solve(from.flatMap(([x, y], i) => { const [X, Y] = to[i]!; return [[x, y, 1, 0, 0, 0, -x * X, -y * X, X], [0, 0, 0, x, y, 1, -x * Y, -y * Y, Y]]; }));
}
export function project([a, b, c, d, e, f, g, h]: Projection, [x, y]: XY): XY {
  const w = g! * x + h! * y + 1;
  return [(a! * x + b! * y + c!) / w, (d! * x + e! * y + f!) / w];
}
/** Für `transform` mit `transform-origin: 0 0` */
export const matrix3d = ([a, b, c, d, e, f, g, h]: Projection): string => `matrix3d(${[a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, 1].map((v) => v!.toFixed(9)).join()})`;
