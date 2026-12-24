// Liest Umrisse aus der Zeichnung: SVG-Pfade mit M, L, Q, C, A und Z, absolut. Gleiche Regeln wie `kulisse/pfad.ts`,
// dazu Bezierkurven dritten Grades und Pfade aus mehreren Zügen. Kein Teil von `kit`, wird direkt importiert.
import type { V2 } from "./solid.ts";

const SIZE = { M: 2, L: 2, Q: 4, C: 6, A: 7 } as const;
type Op = keyof typeof SIZE;
export type PathOptions = {
  /** Teile je Kurve. */
  steps?: number;
  /** Grad je Teil eines Bogens. */
  arc?: number;
};

/** Alle Züge eines Pfads in SVG-Einheiten, je Zug ein geschlossener Umriss ohne doppelten Endpunkt. */
export function outlines(d: string, { steps = 6, arc = 15 }: PathOptions = {}): V2[][] {
  const strange = d.replace(/[MLQCAZ0-9.,\s-]/g, "");
  if (strange) throw new Error(`path: „${strange[0]}“ kann der Pfadleser nicht. Erlaubt sind M, L, Q, C, A und Z, absolut`);
  return d.split(/(?=M)/).filter((part) => part.trim()).map((part) => {
    const out: V2[] = [];
    for (const [, op, rest] of part.matchAll(/([MLQCA])([^MLQCAZ]*)/g)) {
      const n = rest.trim().split(/[\s,]+/).map(Number), size = SIZE[op as Op];
      if (n.length % size || n.some(Number.isNaN)) throw new Error(`path: „${op}${rest.trim()}“ braucht je Schritt ${size} Zahlen`);
      for (let i = 0; i < n.length; i += size) {
        const p = n.slice(i, i + size), from = out[out.length - 1];
        if (op === "A") out.push(...bow(from, [p[5], p[6]], p[0], p[3] > 0, p[4] > 0, arc));
        else if (op === "Q" || op === "C") for (let k = 1; k <= steps; k++) out.push(bezier([...from, ...p], k / steps));
        else out.push([p[0], p[1]]);
      }
    }
    const [a, b] = [out[0], out[out.length - 1]];
    return out.length > 1 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6 ? out.slice(0, -1) : out;
  });
}

/** Punkt einer Bezierkurve beliebigen Grades, Stützpunkte hintereinander als x, y. */
function bezier(points: readonly number[], t: number): V2 {
  let p = [...points];
  while (p.length > 2) p = p.slice(2).map((v, i) => p[i] + (v - p[i]) * t);
  return [p[0], p[1]];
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
