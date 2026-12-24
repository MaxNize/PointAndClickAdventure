// Passt Licht, das auf den Flächen gerechnet ist, auf Stützstellen ein: kleinste Fehlerquadrate, nach Fläche gewichtet.
// Direkt an den Ecken zu rechnen wäre falsch, denn viele Ecken stecken im Nachbarteil. Ein schwacher Zug entlang der
// Kanten glättet das Rauschen und füllt Stützstellen, die keine gültige Probe haben.
export type FitSystem = {
  /** Zahl der Stützstellen */
  knots: number;
  /** Je Probe drei Stützstellen und deren Anteile */
  at: Int32Array; share: Float32Array;
  /** Fläche, für die die Probe steht. 0 = ungültig */
  weight: Float32Array;
  /** Je Dreieck drei Stützstellen und seine Fläche, für die Glättung */
  tri: Int32Array; area: Float32Array;
};

/** `values`: je Probe `channels` Zahlen. Ergebnis je Stützstelle, nie negativ, außer in den Kanälen aus `signed`. */
export function fitKnots({ knots, at, share, weight, tri, area }: FitSystem, values: Float32Array, channels: number, signed: readonly number[] = [], smooth = 0.06, steps = 40): Float32Array {
  const out = new Float32Array(knots * channels), samples = weight.length, tris = area.length, diagonal = new Float64Array(knots);
  const pull = new Float32Array(tris);
  for (let s = 0; s < samples; s++) for (let j = 0; j < 3; j++) { const b = share[s * 3 + j]!; diagonal[at[s * 3 + j]!]! += weight[s]! * b * b; }
  for (let t = 0; t < tris; t++) {
    const w = (pull[t] = smooth * Math.max(area[t]!, 1e-7) / 3), a = tri[t * 3]!, b = tri[t * 3 + 1]!, c = tri[t * 3 + 2]!;
    if (a !== b) { diagonal[a]! += w; diagonal[b]! += w; } if (b !== c) { diagonal[b]! += w; diagonal[c]! += w; } if (c !== a) { diagonal[c]! += w; diagonal[a]! += w; }
  }
  const apply = (x: Float64Array, y: Float64Array) => {
    y.fill(0);
    for (let s = 0; s < samples; s++) {
      const w = weight[s]!; if (!w) continue;
      const a = at[s * 3]!, b = at[s * 3 + 1]!, c = at[s * 3 + 2]!, p = share[s * 3]!, q = share[s * 3 + 1]!, r = share[s * 3 + 2]!, v = w * (p * x[a]! + q * x[b]! + r * x[c]!);
      y[a]! += p * v; y[b]! += q * v; y[c]! += r * v;
    }
    for (let t = 0; t < tris; t++) {
      const w = pull[t]!, a = tri[t * 3]!, b = tri[t * 3 + 1]!, c = tri[t * 3 + 2]!, ab = w * (x[a]! - x[b]!), bc = w * (x[b]! - x[c]!), ca = w * (x[c]! - x[a]!);
      y[a]! += ab - ca; y[b]! += bc - ab; y[c]! += ca - bc;
    }
  };
  const x = new Float64Array(knots), r = new Float64Array(knots), z = new Float64Array(knots), p = new Float64Array(knots), q = new Float64Array(knots), sum = new Float64Array(knots);
  const dot = (a: Float64Array, b: Float64Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!; return s; };
  for (let c = 0; c < channels; c++) {
    // Startwert: gewichtetes Mittel der Proben ringsum. Was keine hat, beginnt beim Mittel des Ganzen.
    r.fill(0); x.fill(0); sum.fill(0);
    let mean = 0, total = 0;
    for (let s = 0; s < samples; s++) { const w = weight[s]!; if (!w) continue; const v = values[s * channels + c]!; mean += w * v; total += w; for (let j = 0; j < 3; j++) { const k = at[s * 3 + j]!, b = w * share[s * 3 + j]!; r[k]! += b * v; sum[k]! += b; } }
    mean /= total || 1;
    for (let i = 0; i < knots; i++) x[i] = sum[i]! > 1e-12 ? r[i]! / sum[i]! : mean;
    apply(x, q);
    for (let i = 0; i < knots; i++) { r[i]! -= q[i]!; z[i] = diagonal[i] ? r[i]! / diagonal[i]! : 0; p[i] = z[i]!; }
    let rz = dot(r, z);
    const enough = rz * 1e-8;
    for (let step = 0; step < steps && rz > enough; step++) {
      apply(p, q);
      const k = rz / dot(p, q);
      for (let i = 0; i < knots; i++) { x[i]! += k * p[i]!; r[i]! -= k * q[i]!; z[i] = diagonal[i] ? r[i]! / diagonal[i]! : 0; }
      const next = dot(r, z), b = next / rz;
      for (let i = 0; i < knots; i++) p[i] = z[i]! + b * p[i]!;
      rz = next;
    }
    for (let i = 0; i < knots; i++) out[i * channels + c] = signed.includes(c) ? x[i]! : Math.max(0, x[i]!);
  }
  return out;
}
