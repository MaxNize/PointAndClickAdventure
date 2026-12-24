/** Löst `a · x = b` für eine volle Matrix, `b` steht als letzte Spalte in `a`. */
function solve(a: Float64Array[]): number[] {
  const n = a.length, out = new Array<number>(n).fill(0);
  for (let c = 0; c < n; c++) {
    let best = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[best][c])) best = r;
    [a[c], a[best]] = [a[best], a[c]];
    for (let r = c + 1; r < n; r++) { const f = a[r][c] / a[c][c]; if (f) for (let k = c; k <= n; k++) a[r][k] -= f * a[c][k]; }
  }
  for (let r = n - 1; r >= 0; r--) { let s = a[r][n]; for (let k = r + 1; k < n; k++) s -= a[r][k] * out[k]; out[r] = s / a[r][r]; }
  return out;
}

/**
 * Runde Folge mit kleinstem Ruck: Wo `hold` groß ist, trifft sie `goal`, sonst geht sie den weichsten Weg. So glättet auch
 * die Vorlage ihre Fußbahnen.
 */
export function smoothest(goal: readonly number[], hold: readonly number[], calm = 1): number[] {
  const n = goal.length, a = Array.from({ length: n }, () => new Float64Array(n + 1)), third = [-1, 3, -3, 1], scale = calm * 1e-9 * n ** 6 / n;
  for (let i = 0; i < n; i++) {
    for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) a[(i + p) % n][(i + q) % n] += scale * third[p] * third[q];
    a[i][i] += hold[i]; a[i][n] += hold[i] * goal[i];
  }
  return solve(a);
}
