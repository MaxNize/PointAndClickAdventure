// Konvexer Kristall aus Ebenen: Jede Fläche ist genau eben, ihre Kanten sind gebrochen und unregelmäßig ausgeplatzt.
// Eben müssen sie sein, weil das Material `glas-splitter` die Ebenen aus dem Netz liest und den Blick daran spiegelt
// (src/materials/facets.ts).
import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2, Vector3 } from "three";

/** Fläche des Kristalls: Richtung nach außen und Abstand vom Ursprung in Metern. */
export type Facet = { n: Vector3; w: number };
/** Fläche durch einen Punkt, Richtung als Winkel um Y (0 = nach vorn, 90 = nach rechts) und Neigung nach oben, in Grad. */
export function facet(around: number, up: number, [x, y, z]: readonly [number, number, number]): Facet {
  const a = (around * Math.PI) / 180, b = (up * Math.PI) / 180, n = new Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
  return { n, w: n.dot(new Vector3(x, y, z)) };
}

type Edge = { a: Vector3; b: Vector3; /** Fläche auf der anderen Seite */ other: number };
const BIG = 1, EPS = 1e-7;

/** Schneidet aus einer großen Scheibe in der Ebene alles weg, was vor den anderen liegt. */
function outline(facets: readonly Facet[], own: number): Edge[] {
  const { n, w } = facets[own]!, u = new Vector3(0, 1, 0).cross(n);
  if (u.lengthSq() < 1e-6) u.set(1, 0, 0).cross(n);
  u.normalize();
  const v = n.clone().cross(u), corner = (s: number, t: number) => n.clone().multiplyScalar(w).addScaledVector(u, s * BIG).addScaledVector(v, t * BIG);
  let points = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)].map((p) => ({ p, other: -1 }));
  facets.forEach((cut, k) => {
    if (k === own) return;
    const next: typeof points = [], far = (p: Vector3) => cut.n.dot(p) - cut.w;
    points.forEach(({ p, other }, i) => {
      const q = points[(i + 1) % points.length]!.p, a = far(p), b = far(q);
      if (a <= EPS) next.push({ p, other });
      if ((a <= EPS) !== (b <= EPS)) next.push({ p: p.clone().lerp(q, a / (a - b)), other: a <= EPS ? k : other });
    });
    points = next;
  });
  return points.map(({ p, other }, i) => ({ a: p, b: points[(i + 1) % points.length]!.p, other })).filter(({ a, b }) => a.distanceTo(b) > 1e-6);
}

export type Chipped = { /** Breite der gebrochenen Kante in Metern. */ bevel: number; /** Abstand der Punkte entlang der Kante. */ step: number; /** 0 bis 1 um die Vorgabe 0,5, gleich für beide Flächen einer Kante. */ noise: (p: Vector3) => number };

/** Kantenpunkte einer Fläche, um die Bruchbreite nach innen gerückt. Beide Flächen einer Kante fragen dieselben Orte. */
function border(edges: readonly Edge[], n: Vector3, { bevel, step, noise }: Chipped) {
  const inward = edges.map(({ a, b }) => n.clone().cross(b.clone().sub(a)).normalize()), out: { p: Vector3; at: Vector3; edge: number }[] = [];
  edges.forEach(({ a, b }, i) => {
    const count = Math.max(2, Math.ceil(a.distanceTo(b) / step)), before = inward[(i + edges.length - 1) % edges.length]!, after = inward[(i + 1) % edges.length]!;
    // Ecke: so weit nach innen, dass der Abstand zu beiden Kanten stimmt
    const corner = (from: Vector3, x: Vector3, y: Vector3) => from.clone().addScaledVector(x.clone().add(y), bevel / Math.max(0.35, 1 + x.dot(y)));
    const start = corner(a, before, inward[i]!), end = corner(b, inward[i]!, after);
    for (let k = 0; k < count; k++) {
      const t = k / count, at = a.clone().lerp(b, t), ragged = Math.sin(Math.PI * t) ** 0.35 * (noise(at) - 0.35) * 2.2 * bevel;
      out.push({ p: start.clone().lerp(end, t).addScaledVector(inward[i]!, Math.max(-0.6 * bevel, ragged)), at, edge: i });
    }
  });
  return out;
}

/** Der ganze Körper. Flächen haben scharfe Normalen, die Bruchkanten dazwischen runde. */
export function polish(facets: readonly Facet[], chipped: Chipped): BufferGeometry {
  const position: number[] = [], normal: number[] = [], index: number[] = [], rims = new Map<string, { p: Vector3; at: Vector3 }[]>();
  const push = (p: Vector3, n: Vector3) => { position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); return position.length / 3 - 1; };
  const corners = new Map<string, { p: Vector3; n: Vector3 }[]>(), keyOf = (p: Vector3) => p.toArray().map((x) => Math.round(x * 2e4)).join();
  facets.forEach(({ n }, own) => {
    const edges = outline(facets, own);
    if (edges.length < 3) throw new Error(`splitter: Fläche ${own} liegt ganz außerhalb des Kristalls`);
    const ring = border(edges, n, chipped), u = edges[0]!.b.clone().sub(edges[0]!.a).normalize(), v = n.clone().cross(u);
    const first = ring.map(({ p }) => push(p, n))[0]!;
    for (const [a, b, c] of ShapeUtils.triangulateShape(ring.map(({ p }) => new Vector2(p.dot(u), p.dot(v))), []) as [number, number, number][]) index.push(first + a, first + b, first + c);
    edges.forEach(({ a, other }, i) => {
      const from = ring.findIndex((r) => r.edge === i), all = ring.filter((r) => r.edge === i);
      rims.set(`${own}-${other}`, [...all, { ...ring[(from + all.length) % ring.length]!, at: edges[i]!.b }]);
      const key = keyOf(a); corners.set(key, [...(corners.get(key) ?? []), { p: ring[from]!.p, n }]);
    });
  });
  for (const [key, rim] of rims) {
    const [own, other] = key.split("-").map(Number) as [number, number], back = rims.get(`${other}-${own}`);
    if (own > other || !back) continue;
    // Drei Reihen: Fläche, ausgeplatzte Mitte, andere Fläche
    const nA = facets[own]!.n, nB = facets[other]!.n, middle = nA.clone().add(nB).normalize(), turned = [...back].reverse();
    const rows = rim.map((r, i) => { const s = turned[Math.min(i, turned.length - 1)]!, m = r.p.clone().add(s.p).multiplyScalar(0.5).lerp(r.at, 0.3 * (1 - chipped.noise(r.at))); return [push(r.p, nA), push(m, middle), push(s.p, nB)] as const; });
    for (let i = 0; i + 1 < rows.length; i++) for (const k of [0, 1] as const) { const [p, q] = [rows[i]!, rows[i + 1]!]; index.push(p[k], p[k + 1]!, q[k], q[k], p[k + 1]!, q[k + 1]!); }
  }
  for (const around of corners.values()) {
    const middle = around.reduce((s, c) => s.add(c.n), new Vector3()).normalize(), at = around.reduce((s, c) => s.add(c.p), new Vector3()).divideScalar(around.length);
    const side = around[0]!.p.clone().sub(at).normalize(), up = middle.clone().cross(side), angle = (p: Vector3) => { const d = p.clone().sub(at); return Math.atan2(d.dot(up), d.dot(side)); };
    const sorted = [...around].sort((a, b) => angle(a.p) - angle(b.p)), tip = push(at, middle), ids = sorted.map((c) => push(c.p, c.n));
    ids.forEach((id, i) => index.push(tip, id, ids[(i + 1) % ids.length]!));
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex(index);
  return g;
}
