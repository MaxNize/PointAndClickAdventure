// Ebenen eines konvexen Kristalls, aus seinem Netz gelesen. Das Material `glas-splitter` (shard.ts) verfolgt daran den Blick im
// Inneren. Gebrochene Kanten zählen nicht mit: Sie sind schmal, und die großen Flächen allein ergeben denselben Körper.
import { Box3, Vector3, Vector4, type BufferAttribute, type BufferGeometry, type InstancedMesh, type Mesh, type Object3D } from "three";

/** So viele Flächen rechnet der Shader je Spiegelung. Mehr meldet `readFacets`, statt still falsch zu zeichnen. */
export const MAX_FACETS = 16;
/** Weiter läuft kein Blick im Kristall, in Metern (shard.ts). Einen größeren Körper zeichnete das Material falsch. */
export const FAR = 0.6;
/** Vervielfachte Netze (InstancedMesh) haben viele Lagen, das Material kennt nur die des Netzes. */
export const NO_INSTANCES = "Der Kristall steht als Instanz da, jeder braucht einen eigenen Knoten";
/** Kleinster Anteil an der Oberfläche, ab dem eine Richtung als Fläche zählt. */
const SHARE = 0.004;
/** Gleiche Ebene: Richtung auf rund 1,8 Grad, Abstand auf 0,5 mm genau. Die GLB rundet beides leicht. */
const SAME_WAY = 0.9995, SAME_PLACE = 0.0005;
/** So weit darf eine Ecke vor einer Fläche liegen, in Metern. */
const OUTSIDE = 0.0006;
/** Die Flächenvektoren eines geschlossenen Körpers heben sich auf. So viel der Oberfläche darf übrig bleiben, der Splitter hat 0,00003. */
const REST = 0.002;
/** So viel von der Oberfläche des Körpers, den die Ebenen einschließen, muss das Netz haben. Gebrochene Kanten kosten etwas. */
const COVER = 0.9;

export type Facets = {
  /** Immer `MAX_FACETS` Einträge: xyz Richtung nach außen, w Abstand. Leere (0, 0, 0, 1) trifft kein Blick. */ readonly planes: readonly Vector4[];
  /** Mitte des Fußes: Von hier aus sind die inneren Kristalle gewachsen. */ readonly root: Vector3;
  readonly count: number;
};
const EMPTY: Facets = { planes: Array.from({ length: MAX_FACETS }, () => new Vector4(0, 0, 0, 1)), root: new Vector3(), count: 0 };
const known = new WeakMap<BufferGeometry, Facets>();

type Found = { n: Vector3; w: number; area: number };
type Corner = (i: number, out: Vector3) => Vector3;
/** Alle ebenen Stücke, nach Größe. Entartete Dreiecke fallen weg. */
function pieces(count: number, corner: Corner): Found[] {
  const all: Found[] = [], a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i = 0; i + 2 < count; i += 3) {
    corner(i, a); corner(i + 1, b); corner(i + 2, c);
    const way = b.clone().sub(a).cross(c.clone().sub(a)), area = way.length();
    if (!(area > 1e-12)) continue;
    way.divideScalar(area);
    all.push({ n: way, w: way.dot(a.add(b).add(c)) / 3, area });
  }
  return all.sort((x, y) => y.area - x.area);
}

/** Fasst Stücke derselben Ebene zusammen. Die größten kommen zuerst und geben die Richtung vor. */
function merge(all: readonly Found[]): Found[] {
  // Nach Abstand abgelegt, denn an gebrochenen Kanten gibt es Tausende eigene Ebenen. Infrage kommen nur die Nachbarn.
  const found: Found[] = [], slots = new Map<number, number[]>();
  for (const piece of all) {
    const { n, w, area } = piece, slot = Math.floor(w / SAME_PLACE), same = (i: number) => found[i]!.n.dot(n) > SAME_WAY && Math.abs(found[i]!.w - w) < SAME_PLACE;
    const first = Math.min(...[slot - 1, slot, slot + 1].map((k) => slots.get(k)?.find(same) ?? Infinity));
    if (first < Infinity) { found[first]!.area += area; continue; }
    const own = slots.get(slot) ?? [];
    own.push(found.push(piece) - 1); slots.set(slot, own);
  }
  return found;
}

/** Oberfläche des Körpers, den die Ebenen einschließen. Lassen sie eine Seite offen, wird sie riesig. */
function enclosed(facets: readonly Found[], middle: Vector3, size: number): number {
  return facets.reduce((sum, own) => {
    const { n, w } = own, u = new Vector3(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize(), v = n.clone().cross(u), foot = middle.clone().addScaledVector(n, w - n.dot(middle));
    let ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => foot.clone().addScaledVector(u, s! * size).addScaledVector(v, t! * size));
    for (const cut of facets) if (cut !== own) ring = ring.flatMap((p, i) => {
      const q = ring[(i + 1) % ring.length]!, a = cut.n.dot(p) - cut.w, b = cut.n.dot(q) - cut.w, kept = a <= 0 ? [p] : [];
      return (a <= 0) === (b <= 0) ? kept : [...kept, p.clone().lerp(q, a / (a - b))];
    });
    return sum + ring.reduce((area, p, i) => area.add(p.clone().sub(foot).cross(ring[(i + 1) % ring.length]!.clone().sub(foot))), new Vector3()).length();
  }, 0);
}

/** Liest die Ebenen aus `count` Ecken, je drei ein Dreieck. Der Prüfschritt `assets` ruft dasselbe an der GLB auf. */
export function readFacets(count: number, corner: Corner): Facets {
  const all = pieces(count, corner), box = new Box3(), p = new Vector3(), rest = new Vector3();
  let total = 0;
  for (const { n, area } of all) { total += area; rest.addScaledVector(n, area); }
  const facets = merge(all).filter(({ area }) => area >= total * SHARE);
  if (facets.length > MAX_FACETS || facets.length < 4) throw new Error(`asset.facets: Der Kristall hat ${facets.length} Flächen, erlaubt sind 4 bis ${MAX_FACETS} ebene`);
  for (let i = 0; i < count; i++) {
    corner(i, p); box.expandByPoint(p);
    if (facets.some(({ n, w }) => n.dot(p) > w + OUTSIDE)) throw new Error("asset.facets: Der Kristall ist nicht konvex, eine Ecke liegt vor einer seiner Flächen");
  }
  const { min, max } = box, size = min.distanceTo(max);
  if (size >= FAR) throw new Error(`asset.facets: Der Kristall misst ${size.toFixed(2)} m in der Diagonale, erlaubt sind weniger als ${FAR}`);
  if (rest.length() > total * REST || total < COVER * enclosed(facets, box.getCenter(p), 4 * size)) throw new Error("asset.facets: Der Kristall ist nicht geschlossen, seine Flächen lassen eine Seite offen");
  return { planes: EMPTY.planes.map((empty, i) => { const f = facets[i]; return f ? new Vector4(f.n.x, f.n.y, f.n.z, f.w) : empty; }), root: new Vector3((min.x + max.x) / 2, min.y, (min.z + max.z) / 2), count: facets.length };
}

/** Ebenen eines Netzes, je Geometrie einmal gelesen. Passt der Körper nicht, bricht es mit `asset.facets` ab. */
export function facetsOf(object: Object3D | null): Facets {
  const geometry = (object as Mesh | null)?.geometry;
  if (!geometry?.attributes.position) return EMPTY;
  let facets = known.get(geometry);
  if (!facets) {
    const { index, attributes: { position } } = geometry;
    known.set(geometry, (facets = readFacets(index?.count ?? position.count, (i, out) => out.fromBufferAttribute(position as BufferAttribute, index?.getX(i) ?? i))));
  }
  return facets;
}

/** Prüft beim Laden (`library.apply`), was das Material nicht richtig zeichnen könnte. */
export function checkFacets(mesh: Mesh): void {
  if ((mesh as InstancedMesh).isInstancedMesh) throw new Error(`asset.facets: ${NO_INSTANCES}`);
  facetsOf(mesh);
}
