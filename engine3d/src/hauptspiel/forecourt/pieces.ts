// Zeichnet von der Kulisse nur, was man sehen kann, ohne am Bild etwas zu ändern: Dreiecke, die jeder Kamera den Rücken zeigen oder
// im Boden stecken, fallen beim Laden weg. Der Rest liegt in Keilen rund um den Platz, gezeichnet werden die im Bild.
import { BufferAttribute, BufferGeometry, Frustum, Matrix4, Mesh, Vector3, type Material, type PerspectiveCamera } from "three/webgpu";
import type { V3 } from "./plan.ts";

/** Kasten um alles, wo die Kamera im Spiel steht: Fahrt, Platz, Abschied. `pieces.test.ts` rechnet es nach. */
export const EYES = { low: [-49, -2.2, 3], high: [9, 4, 201] } as const;
/** Mitte der Keile, Öffnung eines Keils, Zahl der Keile nach vorn. Näher als `CORE` (m) liegt der Platz selbst, in Streifen quer zum Blick. */
const APEX = [0, 10] as const, WEDGE = Math.PI / 20, WEDGES = 20, CORE = 24, STRIP = 8, STRIPS = 6;

export type Box = { readonly low: V3; readonly high: V3 };
/** Steht die Ecke des Kastens, die am weitesten vor der Fläche liegt, davor? Nur dann sieht irgendeine Kamera darin die Vorderseite. */
export function faces(p: ArrayLike<number>, a: number, b: number, c: number, { low, high }: Box): boolean {
  const x = p[a]!, y = p[a + 1]!, z = p[a + 2]!, ux = p[b]! - x, uy = p[b + 1]! - y, uz = p[b + 2]! - z, vx = p[c]! - x, vy = p[c + 1]! - y, vz = p[c + 2]! - z;
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  return nx * ((nx > 0 ? high : low)[0] - x) + ny * ((ny > 0 ? high : low)[1] - y) + nz * ((nz > 0 ? high : low)[2] - z) > 0;
}

/** Höhe des gezeichneten Bodens. Zwischen den Linien seines Netzes weicht er von `heightAt` ab. */
export function surface(ground: BufferGeometry): (x: number, z: number) => number {
  const p = ground.attributes.position!.array, count = p.length / 3;
  let w = 1;
  while (p[w * 3 + 2] === p[2]) w++;
  const xs = Float64Array.from({ length: w }, (_, i) => p[i * 3]!), zs = Float64Array.from({ length: count / w }, (_, j) => p[j * w * 3 + 2]!);
  const cell = (line: Float64Array, v: number) => { let from = 0, to = line.length - 1; while (to - from > 1) { const half = (from + to) >> 1; if (line[half]! > v) to = half; else from = half; } return from; };
  return (x, z) => {
    const i = cell(xs, x), j = cell(zs, z), u = (x - xs[i]!) / (xs[i + 1]! - xs[i]!), v = (z - zs[j]!) / (zs[j + 1]! - zs[j]!), at = (j * w + i) * 3 + 1, b = p[at + 3]!, c = p[at + w * 3]!;
    if (u + v < 1) { const a = p[at]!; return a + (b - a) * u + (c - a) * v; }
    const d = p[at + w * 3 + 3]!;
    return d + (c - d) * (1 - u) + (b - d) * (1 - v);
  };
}
/** Tiefer (m) unter dem Boden sieht niemand mehr etwas. */
const SUNK = 0.001;
const above = (p: ArrayLike<number>, height: (x: number, z: number) => number) => (at: number) => p[at + 1]! > height(p[at]!, p[at + 2]!) - SUNK;

/** Fester Teil der Kulisse. `soil`: Boden, in dem er steckt */
export type Source = { geometry: BufferGeometry; soil?: BufferGeometry };
const cornersOf = (g: BufferGeometry): ArrayLike<number> => g.index?.array ?? Uint32Array.from({ length: g.attributes.position!.count }, (_, i) => i);
/** Ecken (je drei ein Dreieck), die übrig bleiben */
export function visible({ geometry, soil }: Source): Uint32Array {
  const p = geometry.attributes.position!.array, all = cornersOf(geometry), kept = new Uint32Array(all.length), out = soil ? above(p, surface(soil)) : () => true;
  let n = 0;
  for (let i = 0; i < all.length; i += 3) {
    const a = all[i]!, b = all[i + 1]!, c = all[i + 2]!;
    if (!faces(p, a * 3, b * 3, c * 3, EYES) || !(out(a * 3) || out(b * 3) || out(c * 3))) continue;
    kept[n] = a; kept[n + 1] = b; kept[n + 2] = c; n += 3;
  }
  return kept.subarray(0, n);
}

const cap = (v: number, most: number) => Math.min(most, Math.max(0, Math.floor(v)));
const CELLS = WEDGES + STRIPS + 9;
/** Nummer des Stücks: Keile nach vorn, Streifen auf dem Platz, neun große Felder hinter der Kamera */
function cellAt(x: number, z: number): number {
  const dx = x - APEX[0], dz = APEX[1] - z;
  if (dz < 0) return WEDGES + STRIPS + (z < 40 ? 0 : z < 230 ? 3 : 6) + (x < -30 ? 0 : x < 10 ? 1 : 2);
  return dx * dx + dz * dz < CORE * CORE ? WEDGES + cap(dx / STRIP + STRIPS / 2, STRIPS - 1) : cap(Math.atan2(dx, dz) / WEDGE + WEDGES / 2, WEDGES - 1);
}

/** Acht Ecken einer Hülle: seitlich zwei Winkel ab der Mitte, vorn und hinten zwei Ebenen quer dazu. `middle`: Richtung des Keils, sonst ein gerader Kasten */
function hullOf(points: ArrayLike<number>, used: ArrayLike<number>, middle?: number): Vector3[] {
  const s = Math.sin(middle ?? 0), c = Math.cos(middle ?? 0), low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < used.length; i++) {
    const at = used[i]! * 3, dx = points[at]! - APEX[0], dz = APEX[1] - points[at + 2]!, far = dx * s + dz * c, side = dx * c - dz * s, v = [middle === undefined ? side : side / far, points[at + 1]!, far];
    for (let k = 0; k < 3; k++) { if (v[k]! < low[k]!) low[k] = v[k]!; if (v[k]! > high[k]!) high[k] = v[k]!; }
  }
  return [low, high].flatMap(([, , far]) => [low, high].flatMap(([k]) => [low, high].map(([, y]) => { const side = middle === undefined ? k! : k! * far!; return new Vector3(APEX[0] + far! * s + side * c, y, APEX[1] - far! * c + side * s); })));
}

/** Stück der Kulisse mit einer Hülle darum */
export type Piece = { geometry: BufferGeometry; hull: readonly Vector3[] };
/** Verteilt die Dreiecke auf die Stücke. Ihre Reihenfolge bleibt in jedem Stück erhalten. */
function sorted(p: ArrayLike<number>, kept: Uint32Array): number[][] {
  const cells = Array.from({ length: CELLS }, (): number[] => []);
  for (let i = 0; i < kept.length; i += 3) { const a = kept[i]!, b = kept[i + 1]!, c = kept[i + 2]!; cells[cellAt((p[a * 3]! + p[b * 3]! + p[c * 3]!) / 3, (p[a * 3 + 2]! + p[b * 3 + 2]! + p[c * 3 + 2]!) / 3)]!.push(a, b, c); }
  return cells;
}
function cut(g: BufferGeometry, used: readonly number[]): BufferGeometry {
  const out = new BufferGeometry();
  // Netze mit Index teilen sich die Ecken, die übrigen bekommen eigene.
  if (g.index) { for (const name of Object.keys(g.attributes)) out.setAttribute(name, g.attributes[name]!); return out.setIndex(new BufferAttribute(Uint32Array.from(used), 1)); }
  for (const [name, { array, itemSize }] of Object.entries(g.attributes) as [string, BufferAttribute][]) {
    const own = new Float32Array(used.length * itemSize);
    for (let i = 0, n = 0; i < used.length; i++) for (let k = 0, from = used[i]! * itemSize; k < itemSize; k++) own[n++] = array[from + k]!;
    out.setAttribute(name, new BufferAttribute(own, itemSize));
  }
  return out;
}
export function pieces(source: Source): Piece[] {
  const { geometry } = source, p = geometry.attributes.position!.array;
  return sorted(p, visible(source)).flatMap((used, cell) => (used.length ? [{ geometry: cut(geometry, used), hull: hullOf(p, used, cell < WEDGES ? (cell + 0.5 - WEDGES / 2) * WEDGE : undefined) }] : []));
}

/** Alle Stücke als Netze. `look` blendet aus, was ganz außerhalb des Bildes liegt. */
export function createPieces(sources: readonly Source[], material: Material) {
  const all = sources.flatMap(pieces).map(({ geometry, hull }) => { const mesh = new Mesh(geometry, material); mesh.name = "kulisse"; mesh.frustumCulled = false; return { mesh, hull }; });
  const frustum = new Frustum(), matrix = new Matrix4();
  return {
    meshes: all.map(({ mesh }) => mesh),
    look(camera: PerspectiveCamera) {
      const { planes } = frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
      for (const { mesh, hull } of all) mesh.visible = !planes.some((plane) => hull.every((at) => plane.distanceToPoint(at) < 0));
    },
  };
}
