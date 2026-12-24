// Verdeckung auf der Standardkamera: Welcher Anteil der Bildfläche eines Kastens liegt hinter einem anderen?
// Kasten = { box: [x0, x1, y0, y1, hUnten_cm, hOben_cm], drehung } wie in grundriss.json. Kästen sind konvex, ihr Umriss ist es auch.
import { boxCorners } from "../../src/world/planWorld.ts";
import { followed } from "../../src/world/standardView.ts";

const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const crossV = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / Math.hypot(...a));

/** Bildpunkt (Brennweite 1) und Tiefe eines raumlokalen Punkts. `lio`: Standplatz, dem die Kamera folgt. */
export function projector(view, lio) {
  const { position: eye, target } = followed(view, lio);
  const forward = unit(sub(target, eye));
  const right = unit(crossV(forward, [0, 1, 0]));
  const up = crossV(right, forward);
  return (p) => {
    const v = sub(p, eye);
    const depth = dot(v, forward);
    return { at: [dot(v, right) / depth, dot(v, up) / depth], depth };
  };
}

const middle = (box) => boxCorners(box).reduce((s, p) => s.map((v, i) => v + p[i] / 8), [0, 0, 0]);

const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** Konvexe Hülle, gegen den Uhrzeigersinn. */
function hull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => list.reduce((h, p) => {
    while (h.length > 1 && turn(h.at(-2), h.at(-1), p) <= 0) h.pop();
    h.push(p);
    return h;
  }, []);
  return [...half(sorted).slice(0, -1), ...half(sorted.reverse()).slice(0, -1)];
}

const area = (ring) => ring.reduce((s, p, i) => s + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0) / 2;

/** Schnitt zweier konvexer Vielecke (Sutherland-Hodgman). */
function clip(subject, clipper) {
  let ring = subject;
  for (let i = 0; i < clipper.length && ring.length; i++) {
    const [a, b] = [clipper[i], clipper[(i + 1) % clipper.length]];
    ring = ring.flatMap((p, n) => {
      const q = ring[(n + 1) % ring.length];
      const [dp, dq] = [turn(a, b, p), turn(a, b, q)];
      const cut = dp * dq < 0 ? [[p[0] + ((q[0] - p[0]) * dp) / (dp - dq), p[1] + ((q[1] - p[1]) * dp) / (dp - dq)]] : [];
      return dp >= 0 ? [p, ...cut] : cut;
    });
  }
  return ring;
}

/** Umriss im Bild als konvexes Vieleck */
export const outline = (box, project) => hull(boxCorners(box).map((c) => project(c).at));

/** Teil von `ring`, der im Bild liegt. `fov`: senkrechter Bildwinkel in Grad */
export function onScreen(ring, fov, aspect = 16 / 9) {
  const h = Math.tan((fov * Math.PI) / 360), w = h * aspect;
  return clip(ring, [[-w, -h], [w, -h], [w, h], [-w, h]]);
}

/** Anteil 0…1 der Bildfläche von `target`, den `blocker` verdeckt. Liegt die Mitte von `blocker` weiter hinten, ist er 0. */
export function covered(target, blocker, project) {
  if (project(middle(blocker)).depth >= project(middle(target)).depth) return 0;
  const [t, b] = [target, blocker].map((box) => outline(box, project));
  const cut = clip(t, b);
  return cut.length > 2 ? area(cut) / area(t) : 0;
}
