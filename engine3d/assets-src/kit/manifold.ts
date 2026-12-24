// Lädt manifold-3d (WASM) einmal. Es rechnet Vereinigung und Abzug so, dass das Ergebnis immer geschlossen ist, und
// zerlegt Umrisse in Dreiecke, ohne Punkte auszulassen.
import Module, { type Manifold as ManifoldBody } from "manifold-3d";
import type { BufferGeometry } from "three";
import { finish, toSoup, weld, type FinishOptions, type V2, type V3 } from "./solid.ts";

const wasm = await Module();
wasm.setup();

export const { CrossSection, Manifold } = wasm;
export const triangulate = (rings: V2[][]): V3[] => wasm.triangulate(rings as [number, number][][]);

export function toManifold(g: BufferGeometry, name = "Form"): ManifoldBody {
  const { points, index } = toSoup(g), { ids, count } = weld(points, 1e6);
  const vertProperties = new Float32Array(count * 3), triVerts: number[] = [];
  for (let i = 0; i < ids.length; i++) for (let k = 0; k < 3; k++) vertProperties[ids[i] * 3 + k] = points[i * 3 + k];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [ids[index[i]], ids[index[i + 1]], ids[index[i + 2]]];
    if (a !== b && b !== c && a !== c) triVerts.push(a, b, c);
  }
  try {
    return new Manifold(new wasm.Mesh({ numProp: 3, vertProperties, triVerts: new Uint32Array(triVerts) }));
  } catch (e) {
    throw new Error(`csg: ${name} ist nicht geschlossen (${(e as { code?: string }).code ?? (e as Error).message}). Nur Kit-Formen, keine zusammengefassten oder offenen Flächen.`);
  }
}

export function fromManifold(body: ManifoldBody, options?: FinishOptions): BufferGeometry {
  if (body.isEmpty()) throw new Error("csg: Das Ergebnis ist leer");
  const clean = body.simplify(2e-5), mesh = clean.getMesh(), points: number[] = [];
  for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) points.push(mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]);
  const g = finish({ points, index: Array.from(mesh.triVerts) }, options);
  clean.delete();
  return g;
}

type Op = (parts: ManifoldBody[]) => ManifoldBody;
const run = (op: Op) => (parts: BufferGeometry[], options?: FinishOptions): BufferGeometry => {
  const bodies = parts.map((g, i) => toManifold(g, `Teil ${i + 1}`));
  const result = op(bodies);
  const g = fromManifold(result, options);
  for (const b of [...bodies, result]) b.delete();
  return g;
};

/**
 * Körper verrechnen. `cut(a, [b, c])` zieht b und c von a ab. Farbe geht dabei verloren: erst rechnen, dann malen.
 * UV werden neu projiziert, die Faserrichtung gibt `along` an.
 */
export const csg = {
  union: run((p) => Manifold.union(p)),
  cut: (from: BufferGeometry, tools: BufferGeometry | BufferGeometry[], options?: FinishOptions) => run((p) => Manifold.difference(p))([from, ...[tools].flat()], options),
  common: run((p) => Manifold.intersection(p)),
  hull: run((p) => Manifold.hull(p)),
};
