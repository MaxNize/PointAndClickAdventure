// Feder für den Schriftzug: Striche werden zu geschlossenen Umrissen aus Kubiken (Bézier). Einheiten der Schrift, y nach oben,
// Grundlinie 0. Ein Umriss ist { from: [x, y], to: [[c1, c2, p] | [p], …] }.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const size = (v) => Math.hypot(v[0], v[1]), unit = (v) => { const l = size(v) || 1; return [v[0] / l, v[1] / l]; };
export const mix = (a, b, k) => a + (b - a) * k;

/** Kubik zwischen zwei Punkten mit den Tangenten `s` und `e`, für Kreisbögen genau genug (unter 0,03 % bei 45°) */
function hermite(a, s, b, e) {
  const chord = size(sub(b, a)), turn = Math.acos(Math.max(-1, Math.min(1, s[0] * e[0] + s[1] * e[1])));
  const reach = (chord * 2) / 3 / (1 + Math.cos(turn / 2));
  return [add(a, s, reach), add(b, e, -reach), b];
}
/** Glatte Kurve durch `f(t)` an den Stellen `stops` */
export function trace(f, stops) {
  const H = 1e-4, slope = (t, d) => unit(sub(f(t + d * H), f(t)).map((v) => v * d)), segs = [];
  for (let i = 1; i < stops.length; i++) segs.push(hermite(f(stops[i - 1]), slope(stops[i - 1], 1), f(stops[i]), slope(stops[i], -1)));
  return segs;
}
export const steps = (n, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
const back = (segs, from) => segs.map((s, i) => { const p = i ? segs[i - 1].at(-1) : from; return s.length === 1 ? [p] : [s[1], s[0], p]; }).reverse();

/**
 * Strich mit wechselnder Breite. `at(t)`: Mitte, `width(t)`: volle Breite, `lean`: -1 bis 1 verschiebt die Mitte im Strich.
 * `start`, `end`: Ecken, die der Abschluss zusätzlich nimmt.
 */
export function brush({ at, width, stops = steps(6), start = [], end = [] }) {
  const H = 1e-4, side = (k) => (t) => {
    const d = unit(sub(at(Math.min(1, t + H)), at(Math.max(0, t - H)))), w = (width(t) / 2) * k;
    return [at(t)[0] - d[1] * w, at(t)[1] + d[0] * w];
  };
  const left = side(1), right = side(-1), out = trace(left, stops), home = trace(right, stops);
  return { from: left(stops[0]), to: [...out, ...end.map((p) => [p]), [right(stops.at(-1))], ...back(home, right(stops[0])), ...start.map((p) => [p])] };
}

/**
 * Balken von `bottom` nach `top`, oben und unten waagrecht geschnitten, mit ausgestellten Enden. So entstehen Stämme und Schrägen.
 * `foot`, `head`: wie weit jede Seite am Ende ausstellt [links, rechts], `soft`: wie weit die Ausstellung in den Strich reicht.
 */
export function bar({ bottom, top, width, foot = [0, 0], head = [0, 0], soft = 200, waist = 0 }) {
  const [x0, y0] = bottom, [x1, y1] = top, h = y1 - y0, cx = (y) => mix(x0, x1, (y - y0) / h), half = width / 2;
  const reach = Math.min(soft, h * 0.46), edge = (k, y, out = 0) => [cx(y) + k * (half + out), y];
  const flank = (k, a, b) => [
    [edge(k, y0 + reach * 0.16, a * 0.34 - waist * 0.2), edge(k, y0 + reach * 0.46, -waist * 0.7), edge(k, y0 + reach, -waist)],
    [edge(k, y1 - reach, -waist)],
    [edge(k, y1 - reach * 0.46, -waist * 0.7), edge(k, y1 - reach * 0.16, b * 0.34 - waist * 0.2), edge(k, y1, b)],
  ];
  const up = flank(-1, foot[0], head[0]), other = flank(1, foot[1], head[1]), from = edge(-1, y0, foot[0]);
  return { from, to: [...up, [edge(1, y1, head[1])], ...back(other, edge(1, y0, foot[1]))] };
}
/** Balken quer: dieselbe Form, um 90° gelegt */
export function arm({ left, right, width, tail = [0, 0], tip = [0, 0], soft = 160, waist = 0 }) {
  const s = bar({ bottom: [left[1], left[0]], top: [right[1], right[0]], width, foot: tail, head: tip, soft, waist }), turn = ([x, y]) => [y, x];
  return { from: turn(s.from), to: s.to.map((q) => q.map(turn)) };
}
/** Geschlossene Ellipse, `tilt` in Grad */
export function oval({ x, y, rx, ry, tilt = 0 }) {
  const a = (tilt * Math.PI) / 180, f = (t) => { const u = t * 2 * Math.PI, p = rx * Math.cos(u), q = ry * Math.sin(u); return [x + p * Math.cos(a) - q * Math.sin(a), y + p * Math.sin(a) + q * Math.cos(a)]; };
  return { from: f(0), to: trace(f, steps(8)) };
}
export const poly = (points) => ({ from: points[0], to: points.slice(1).map((p) => [p]) });

export const mapShape = (s, f) => ({ ...s, from: f(s.from), to: s.to.map((q) => q.map(f)) });
/** Als Linienzug, `tolerance` in Einheiten */
export function flatten(s, tolerance = 0.6) {
  const out = [s.from];
  for (const q of s.to) {
    const a = out.at(-1), b = q.at(-1);
    if (q.length === 1) { out.push(b); continue; }
    const bend = Math.max(size(sub(add(q[0], a, -1), [(b[0] - a[0]) / 3, (b[1] - a[1]) / 3])), size(sub(add(q[1], b, -1), [(a[0] - b[0]) / 3, (a[1] - b[1]) / 3])));
    const n = Math.max(1, Math.ceil(Math.sqrt((bend * 0.75) / tolerance)));
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; out.push([0, 1].map((k) => u ** 3 * a[k] + 3 * u * u * t * q[0][k] + 3 * u * t * t * q[1][k] + t ** 3 * b[k])); }
  }
  return out;
}
export const area = (points) => points.reduce((sum, p, i) => { const q = points[(i + 1) % points.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
/** Dreht den Umlauf um: gefüllte Umrisse laufen gegen die Uhr, Löcher mit ihr. */
export function wind(s, hole = false) {
  if (area(flatten(s, 4)) > 0 !== hole) return s;
  const to = back(s.to, s.from), end = s.to.at(-1).at(-1);
  return { ...s, from: end, to };
}
