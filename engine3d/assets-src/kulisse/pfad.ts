// Liest die Umrisse der Zeichnung: SVG-Pfade mit M, L, Q, A und Z, absolut, ein geschlossener Zug.
import type { V2 } from "../kit/index.ts";

/** Punkte des Pfads in SVG-Einheiten. `steps`: Teile je Kurve, `arc`: Grad je Teil eines Bogens. */
export function outline(d: string, steps = 6, arc = 15): V2[] {
  const out: V2[] = [];
  for (const [, op, rest] of d.matchAll(/([MLQA])([^MLQAZ]*)/g)) {
    const n = rest.trim().split(/[\s,]+/).map(Number), size = { M: 2, L: 2, Q: 4, A: 7 }[op as "M"];
    for (let i = 0; i < n.length; i += size) {
      const p = n.slice(i, i + size), from = out[out.length - 1];
      if (op === "Q") for (let k = 1; k <= steps; k++) { const t = k / steps, u = 1 - t; out.push([u * u * from[0] + 2 * u * t * p[0] + t * t * p[2], u * u * from[1] + 2 * u * t * p[1] + t * t * p[3]]); }
      else if (op === "A") out.push(...bow(from, [p[5], p[6]], p[0], p[3] > 0, p[4] > 0, arc));
      else out.push([p[0], p[1]]);
    }
  }
  const [a, b] = [out[0], out[out.length - 1]];
  return Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6 ? out.slice(0, -1) : out;
}

/** Kreisbogen nach den Regeln von SVG. */
function bow(a: V2, b: V2, r: number, large: boolean, sweep: boolean, arc: number): V2[] {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), h = Math.sqrt(Math.max(0, r * r - (d * d) / 4)) * (large === sweep ? -1 : 1);
  const c = [(a[0] + b[0]) / 2 - (dy / d) * h, (a[1] + b[1]) / 2 + (dx / d) * h], from = Math.atan2(a[1] - c[1], a[0] - c[0]);
  let turn = Math.atan2(b[1] - c[1], b[0] - c[0]) - from;
  if (sweep && turn < 0) turn += Math.PI * 2;
  if (!sweep && turn > 0) turn -= Math.PI * 2;
  const n = Math.max(1, Math.ceil(Math.abs((turn * 180) / Math.PI) / arc));
  return Array.from({ length: n }, (_, i): V2 => { const w = from + (turn * (i + 1)) / n; return [c[0] + Math.cos(w) * r, c[1] + Math.sin(w) * r]; });
}
