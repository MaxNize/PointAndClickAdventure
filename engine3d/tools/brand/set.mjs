// Setzt Wörter: Abstände nach Augenmaß statt nach Tabelle. Zwischen zwei Buchstaben liegt immer gleich viel Fläche.
import { flatten, mapShape, wind } from "./pen.mjs";
import { line } from "./line.mjs";
import { round } from "./round.mjs";
import { straight } from "./straight.mjs";

const ROWS = 36;
export const letter = (s, name) => {
  if (s.line) return line(s, name).map((c) => wind(c, c.hole));
  const dots = name === "Ü", draw = name === "E" && !s.round ? straight.E : { ...straight, ...round }[dots ? "U" : name];
  if (!draw) throw new Error(`brand.letter-missing: Den Buchstaben „${name}“ gibt es noch nicht.`);
  const extra = dots ? [0.2, 0.48].map((at) => mapShape(round.O({ ...s, H: s.H * 0.13, over: 0, dot: 0 })[0], ([x, y]) => [x + s.H * at, y + s.H * 1.09])) : [];
  return [...draw(s), ...extra].map((c) => wind(c, c.hole));
};
/** Rand je Zeile: `side` 1 rechts, -1 links */
function profile(s, shapes, side) {
  const polys = shapes.filter((c) => !c.hole).map((c) => flatten(c, 4)), rows = Array(ROWS).fill(-Infinity);
  for (const p of polys) for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    for (let k = 0; k < ROWS; k++) {
      const y = ((k + 0.5) / ROWS) * s.H;
      if (a[1] <= y !== b[1] <= y) rows[k] = Math.max(rows[k], side * (a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])));
    }
  }
  return rows;
}
/** Verschiebung des rechten Buchstabens, bei der die Fläche dazwischen `s.gap` im Mittel ist. Tiefe Buchten zählen nur bis `s.deep`. */
function fit(s, before, after) {
  const right = profile(s, before, 1), left = profile(s, after, -1), edge = Math.max(...right), first = Math.max(...left);
  const mean = (d) => { let sum = 0; for (let k = 0; k < ROWS; k++) sum += Math.max(0, Math.min(s.deep, d - Math.max(right[k], edge - s.deep) - Math.max(left[k], first - s.deep))); return sum / ROWS; };
  const near = Math.max(...right.map((r, k) => r + left[k])) + s.least;
  let low = near, high = near + 900;
  for (let i = 0; i < 24; i++) { const m = (low + high) / 2; if (mean(m) < s.gap) low = m; else high = m; }
  return low;
}
/** Wort als Liste `{ name, shapes, x }`, linker Rand bei 0 */
export function set(s, text) {
  const out = [];
  let x = 0, wait = 0;
  for (const name of text) {
    if (name === " ") { wait = s.space; continue; }
    const shapes = letter(s, name), last = out.at(-1);
    x = last ? last.x + fit(s, last.raw, shapes) + wait : Math.max(...profile(s, shapes, -1));
    wait = 0;
    out.push({ name, raw: shapes, x, shapes: shapes.map((c) => mapShape(c, ([a, b]) => [a + x, b])) });
  }
  return out;
}
export const extent = (word) => { const p = word.flatMap((l) => l.shapes.flatMap((c) => flatten(c, 2))), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return { left: Math.min(...xs), right: Math.max(...xs), low: Math.min(...ys), high: Math.max(...ys) }; };
