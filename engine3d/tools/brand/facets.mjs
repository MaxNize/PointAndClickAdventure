// Schliff der Buchstaben: Wer eine Schrift mit dem Meißel schneidet, lässt Flanken stehen, die sich in der Mitte des Strichs treffen.
// Jede Flanke ist ein Vieleck mit einer Richtung, so kann Licht sie einzeln treffen. Die Mitte liegt dort, wo der größte Kreis im
// Strich zwei Ränder zugleich berührt.
import Module from "manifold-3d";
import { flatten } from "./pen.mjs";

const wasm = await Module();
wasm.setup();
const STEP = 6, TURN = Math.PI / 18;
/** Feiner Schliff für den Namen auf dem Schirm: So groß gezeigt, sähe man in den Rundungen sonst Stufen. */
export const FINE = Math.PI / 45;
/** Unter diesem Knick (Bogenmaß) gehören zwei Kanten zu einem Bogen, darüber ist es eine Ecke. */
const CORNER = 0.3;
const swing = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Math.cos und `**` weichen je nach Node-Version in der letzten Stelle ab. Ungerundet kippte das Schwellen, und jeder Rechner zeichnete andere Flanken. */
const even = ([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4];
/** Knapp unter der Schwelle zählt als darauf */
const NEAR = 1e-9;

/** Äußerer Umriss ohne Überlappungen, Löcher laufen mit der Uhr */
export function outline(shapes, tolerance = 0.25) {
  const cut = new wasm.CrossSection(shapes.map((s) => flatten(s, tolerance).map(even)), "NonZero").simplify(0.1), polys = cut.toPolygons().map((p) => p.map(even));
  cut.delete();
  return polys;
}
/** Punkte des Umrisses mit der Richtung nach innen. Im Bogen dreht sie stetig, an einspringenden Ecken fächert sie auf. */
function samples(poly, step) {
  const n = poly.length, edges = poly.map((a, i) => { const b = poly[(i + 1) % n]; return { a, b, l: Math.hypot(b[0] - a[0], b[1] - a[1]), turn: Math.atan2(b[0] - a[0], a[1] - b[1]) }; });
  const bends = edges.map((e, i) => swing(edges[(i + 1) % n].turn - e.turn)), soft = (i) => { const v = bends[(i + n) % n]; return Math.abs(v) < CORNER ? v / 2 : 0; };
  return edges.flatMap(({ a, b, l, turn }, i) => {
    const parts = Math.max(1, Math.ceil(l / STEP)), from = turn - soft(i - 1), to = turn + soft(i), fan = bends[i] < -CORNER ? Math.ceil(-bends[i] / step) : 0;
    const along = Array.from({ length: parts + 1 }, (_, k) => ({ p: [a[0] + ((b[0] - a[0]) * k) / parts, a[1] + ((b[1] - a[1]) * k) / parts], turn: from + ((to - from) * k) / parts }));
    return [...along, ...Array.from({ length: Math.max(0, fan - 1) }, (_, k) => ({ p: b, turn: turn + (bends[i] * (k + 1)) / fan }))];
  });
}
/** Tiefe des Schnitts an einem Punkt: Halbmesser des größten Kreises, der ihn von innen berührt. Nachbarn im selben Bogen zählen nicht. */
function depth({ p, turn }, all) {
  const nx = Math.cos(turn), ny = Math.sin(turn);
  let r = 400;
  for (const q of all) {
    const dx = q.p[0] - p[0], dy = q.p[1] - p[1], along = dx * nx + dy * ny, far = dx * dx + dy * dy;
    if (along > 0.05 && (far > 700 || Math.abs(swing(q.turn - turn)) > 0.6)) r = Math.min(r, far / (2 * along));
  }
  return r;
}
/** Vielecke `{ turn, points }`, je Vieleck dreht der Bogen höchstens um `step`. `turn` ist die Richtung nach innen (Bogenmaß), `points` tragen als dritte Zahl die Tiefe. */
export function facets(shapes, step = TURN) {
  const rings = outline(shapes).map((r) => samples(r, step)), all = rings.flat(), out = [];
  for (const ring of rings) {
    const cut = ring.map((s) => { const r = depth(s, all); return { ...s, m: [s.p[0] + Math.cos(s.turn) * r, s.p[1] + Math.sin(s.turn) * r, r] }; });
    for (let i = 0; i < cut.length;) {
      let k = i + 1;
      while (k < cut.length && Math.abs(swing(cut[k].turn - cut[i].turn)) < step - NEAR) k++;
      const last = Math.min(k, cut.length - 1), run = cut.slice(i, last + 1), mid = cut[Math.floor((i + k - 1) / 2)].turn;
      if (run.length > 1) out.push({ turn: mid, points: [...run.map((s) => [...s.p, 0]), ...run.map((s) => s.m).reverse()] });
      i = k;
    }
  }
  return out.map((f) => ({ ...f, points: thin(f.points) }));
}
/** Nimmt Punkte weg, die auf der Geraden zwischen ihren Nachbarn liegen */
function thin(points, off = 0.15) {
  const keep = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = keep.at(-1), p = points[i], b = points[i + 1];
    if (b) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, away = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / l;
      if (away < off && (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1]) >= 0) continue;
    }
    keep.push(p);
  }
  return keep;
}
