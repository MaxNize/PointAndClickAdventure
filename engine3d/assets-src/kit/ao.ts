// Umgebungsverdeckung (R der Vertexfarbe): Strahlen gegen das ganze Asset, dazu Boden und Wand. Wo sich der Wert
// zwischen zwei Punkten stark ändert, wird die Kante geteilt, sonst zöge ein verdecktes Ende den Schatten über das Teil.
import type { BufferGeometry, InstancedMesh, Mesh, Object3D } from "three";
import { Matrix4, Vector3 } from "three";
import { coarseFrom, coarsePatches, isBuilding, liftCoarse, patchFilter } from "./aoCoarse.ts";
import { buildBvh, type Bvh } from "./bvh.ts";
import { edgeKey, splitEdges } from "./refine.ts";
import { colorOf, toSoup, triangles, weld } from "./solid.ts";

export type AoOptions = {
  /** Reichweite in Metern: So weit entfernte Flächen verdecken noch ein wenig. */
  distance?: number;
  rays?: number;
  strength?: number;
  /** Schmutz (B), der sich in verdeckten Stellen sammelt. */
  dirt?: number;
  /** Boden bei y = 0 und Wand bei z = 0 verdecken mit. Vorgabe: wenn das Asset dort beginnt. */
  ground?: boolean;
  wall?: boolean;
  /** Kanten ab dieser Länge dürfen geteilt werden, 0 = nie. */
  detail?: number;
  /** So viele Dreiecke dürfen höchstens dazukommen (Anteil). */
  growth?: number;
};

const DEFAULTS = { distance: 0.3, rays: 40, strength: 1, dirt: 0.45, detail: 0.05, growth: 0.3 };

/** Richtungen über der Fläche, dichter zur Normalen hin, mit gestaffelter Länge. */
function directions(rays: number): Float64Array {
  const d = new Float64Array(rays * 4), golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < rays; i++) {
    const u = (i + 0.5) / rays, r = Math.sqrt(u), a = i * golden;
    // Länge als eigene Folge, damit nahe Treffer voll und ferne wenig zählen.
    d.set([Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u), 0.12 + 0.88 * ((i * 0.6180339887 + 0.37) % 1)], i * 4);
  }
  return d;
}

type Sampler = (p: Vector3, n: Vector3) => number;
function sampler(bvhs: Bvh[], o: Required<Pick<AoOptions, "distance" | "rays">> & { ground: boolean; wall: boolean }): Sampler {
  const d = directions(o.rays), known = new Map<string, number>(), t = new Vector3(), b = new Vector3();
  return (p, n) => {
    const key = `${Math.round(p.x * 1e5)},${Math.round(p.y * 1e5)},${Math.round(p.z * 1e5)},${Math.round(n.x * 50)},${Math.round(n.y * 50)},${Math.round(n.z * 50)}`;
    const old = known.get(key);
    if (old !== undefined) return old;
    const x = p.x + n.x * 0.0012, y = p.y + n.y * 0.0012, z = p.z + n.z * 0.0012;
    let open = 0;
    if (!bvhs.some((v) => v.inside(x, y, z)) && !(o.ground && y < 0) && !(o.wall && z < 0)) {
      t.set(Math.abs(n.x) < 0.8 ? 1 : 0, Math.abs(n.x) < 0.8 ? 0 : 1, 0).cross(n).normalize();
      b.copy(n).cross(t);
      for (let i = 0; i < o.rays; i++) {
        const u = d[i * 4], v = d[i * 4 + 1], w = d[i * 4 + 2], far = d[i * 4 + 3] * o.distance;
        const dx = t.x * u + b.x * v + n.x * w, dy = t.y * u + b.y * v + n.y * w, dz = t.z * u + b.z * v + n.z * w;
        if ((o.ground && dy < 0 && y < -dy * far) || (o.wall && dz < 0 && z < -dz * far)) continue;
        if (!bvhs.some((s) => s.hit(x, y, z, dx, dy, dz, far))) open++;
      }
    }
    const value = open / o.rays;
    known.set(key, value);
    return value;
  };
}

/** Weicht die Mitte einer Kante mehr als so viel vom Mittel ihrer Enden ab, zeigt das Netz den Verlauf falsch. */
const WRONG = 0.1;

/** Rechnet die Verdeckung einer Geometrie und teilt Kanten, wo sie zu grob ist. Große Flächen mit groben Maschen bekommen keine (aoCoarse.ts). */
function bake(g: BufferGeometry, matrix: Matrix4, sample: Sampler, o: typeof DEFAULTS, building = false): BufferGeometry {
  const rotate = new Matrix4().extractRotation(matrix), p = new Vector3(), n = new Vector3(), p2 = new Vector3(), n2 = new Vector3(), limit = triangles(g) * (1 + o.growth) + 24, values: number[] = [];
  colorOf(g);
  let next = g;
  const read = (i: number) => { p.fromBufferAttribute(next.attributes.position, i).applyMatrix4(matrix); n.fromBufferAttribute(next.attributes.normal, i).applyMatrix4(rotate).normalize(); };
  const trace = () => { for (let i = values.length; i < next.attributes.position.count; i++) { read(i); values.push(sample(p, n)); } };
  /** Länge der Kante und größte Abweichung vom Mittel der Enden, null unter `WRONG` oder wenn sie kürzer als `least` ist. */
  const check = (a: number, b: number, least: number): { length: number; error: number } => {
    read(a); p2.copy(p); n2.copy(n); read(b);
    const length = p.distanceTo(p2);
    let error = 0;
    // Bei langen Kanten auch die Viertel prüfen: Ein schmaler Schatten in der Mitte einer Hälfte fiele sonst durch.
    if (length >= least) for (const t of length > o.detail * 4 ? [0.5, 0.25, 0.75] : [0.5]) error = Math.max(error, Math.abs(sample(p2.clone().lerp(p, t), n2.clone().lerp(n, t).normalize()) - (values[a] * (1 - t) + values[b] * t)));
    return { length, error: error > WRONG ? error : 0 };
  };
  trace();
  const coarse = coarsePatches(g, o.distance, building, (a, b) => check(a, b, 0).error > 0), from = coarseFrom(o.distance);
  for (let pass = 0; o.detail && pass < 5; pass++) {
    const { ids, count } = weld(next.attributes.position.array), index = next.index!.array, errors = new Map<number, number>(), skip = patchFilter(next, coarse);
    for (let i = 0; i < index.length; i++) {
      const a = index[i], b = index[i % 3 === 2 ? i - 2 : i + 1], { length, error } = check(a, b, o.detail);
      if (error && !(length > from && skip(a))) { const key = edgeKey(ids[a], ids[b], count); errors.set(key, Math.max(errors.get(key) ?? 0, error * length)); }
    }
    // Jede geteilte Kante kostet etwa zwei Dreiecke. Die wichtigsten zuerst.
    const room = Math.floor((limit - index.length / 3) / 2), sorted = [...errors].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, Math.max(0, room));
    if (!sorted.length) break;
    next = splitEdges(next, new Set(sorted.map((e) => e[0])), ids, count);
    trace();
  }
  if (coarse.size) liftCoarse(next, values, o.distance, patchFilter(next, coarse), (a, b, c) => {
    const at = new Vector3(), up = new Vector3();
    for (const i of [a, b, c]) { read(i); at.addScaledVector(p, 1 / 3); up.add(n); }
    return sample(at, up.normalize());
  });
  const color = colorOf(next).array;
  values.forEach((v, i) => {
    const ao = 1 - (1 - v) * o.strength;
    color[i * 4] = Math.round(Math.min(color[i * 4], 255 * ao));
    color[i * 4 + 2] = Math.round(Math.min(255, Math.max(color[i * 4 + 2], 255 * o.dirt * (1 - v) ** 2)));
  });
  return next;
}

function collect(mesh: Mesh, out: number[]): void {
  const { points, index } = toSoup(mesh.geometry), v = new Vector3(), instanced = mesh as InstancedMesh;
  const matrices = instanced.isInstancedMesh ? Array.from({ length: instanced.count }, (_, i) => { const m = new Matrix4(); instanced.getMatrixAt(i, m); return m.premultiply(mesh.matrixWorld); }) : [mesh.matrixWorld];
  for (const m of matrices) for (const i of index) { v.set(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]).applyMatrix4(m); out.push(v.x, v.y, v.z); }
}

/** Bewegtes trägt nur seine eigene Verdeckung, sonst liefe der Schatten der Ruhelage mit. */
function groupOf(mesh: Object3D, root: Object3D, moving: ReadonlySet<string>): { key: Object3D; alone: boolean } {
  let part: Object3D | undefined;
  for (let o: Object3D | null = mesh; o && o !== root; o = o.parent) {
    if (o.name.startsWith("pivot:") || moving.has(o.name)) return { key: o, alone: true };
    if (!part && o.name.startsWith("part:")) part = o;
  }
  return { key: part ?? root, alone: false };
}

/** Meshes, die niemanden verdecken: Klickkörper, Glas, Leuchtendes, Gemaltes. `bild` und die farbige Figur haben zudem eine eigene Vertexfarbe. */
export const isSolid = (mesh: Mesh): boolean => !mesh.name.startsWith("hotspot:") && !/^mat:(glas|leuchten|schnitt|wasser|himmel|bild|figur-(gesicht|haut|haar|stoff|leder|schleier|glanz))/.test((mesh.material as { name: string }).name);

/** Verdeckung für ein ganzes Asset. Unbewegtes verdeckt alles Unbewegte, `part:` sich selbst und bekommt den Rest. */
export function paintAOTree(root: Object3D, options: AoOptions = {}, moving: ReadonlySet<string> = new Set()): void {
  root.updateMatrixWorld(true);
  const meshes: Mesh[] = [], triangleLists = new Map<Object3D, number[]>(), low = new Vector3(Infinity, Infinity, Infinity), high = new Vector3(-Infinity, -Infinity, -Infinity);
  root.traverse((o) => { if ((o as Mesh).isMesh && isSolid(o as Mesh)) meshes.push(o as Mesh); });
  for (const mesh of meshes) {
    const { key } = groupOf(mesh, root, moving), list = triangleLists.get(key) ?? [], from = list.length;
    collect(mesh, list);
    for (let i = from; i < list.length; i += 3) { const at = new Vector3(list[i], list[i + 1], list[i + 2]); low.min(at); high.max(at); }
    triangleLists.set(key, list);
  }
  const o = { ...DEFAULTS, ...options }, ground = options.ground ?? Math.abs(low.y) < 0.02, wall = options.wall ?? Math.abs(low.z) < 0.01;
  const trees = new Map([...triangleLists].map(([key, list]) => [key, buildBvh(Float64Array.from(list))])), samplers = new Map<Object3D, Sampler>();
  for (const mesh of meshes) {
    const { key, alone } = groupOf(mesh, root, moving), instanced = (mesh as InstancedMesh).isInstancedMesh;
    if (instanced) { mesh.geometry = paintAO(mesh.geometry.clone(), { ...options, detail: 0, ground: false, wall: false }); continue; }
    let sample = samplers.get(key);
    if (!sample) samplers.set(key, (sample = sampler([...new Set(alone || key === root ? [key] : [key, root])].flatMap((k) => trees.get(k) ?? []), { distance: o.distance, rays: o.rays, ground: ground && !alone, wall: wall && !alone })));
    const data = { ...mesh.geometry.userData };
    mesh.geometry = bake(mesh.geometry.clone(), mesh.matrixWorld, sample, o, isBuilding(high.x - low.x, high.y - low.y, high.z - low.z));
    mesh.geometry.userData = data;
  }
}

/** Verdeckung einer einzelnen Geometrie gegen sich selbst. Beim Export kommt die des ganzen Assets von selbst dazu. */
export function paintAO(g: BufferGeometry, options: AoOptions = {}): BufferGeometry {
  const { points, index } = toSoup(g), list = index.flatMap((i) => [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]]);
  const o = { ...DEFAULTS, ...options };
  return bake(g, new Matrix4(), sampler([buildBvh(Float64Array.from(list))], { distance: o.distance, rays: o.rays, ground: options.ground ?? false, wall: options.wall ?? false }), o);
}
