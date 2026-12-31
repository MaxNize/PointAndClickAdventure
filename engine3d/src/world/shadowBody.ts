// Schattenkörper einer Figur: Ihre Hautnetze in einem, nur für die Schattenkarte. Im Bild trennt sie das Material, im Schatten zählt
// nur die Form. So kostet eine Figur dort einen Aufruf statt bis zu 14. Wann er einspringt, sagt render/casterCovers.ts.
import { BufferAttribute, BufferGeometry, MeshBasicNodeMaterial, SkinnedMesh, type Object3D, type Side } from "three/webgpu";
import { castSide, registerCover, type CoverPiece } from "../render/casterCovers.ts";

/** `normal` braucht der Schatten nicht, aber mit denselben Angaben entsteht dasselbe Programm und damit dieselbe Rundung. */
const NAMES = ["position", "normal", "skinIndex", "skinWeight"] as const;
export type ShadowBody = { readonly meshes: readonly SkinnedMesh[]; /** Vor den Netzen der Figur aufrufen. Die Form gibt `freeTree` frei. */ free(): void };

type Shape = Omit<CoverPiece, "end"> & { side: Side; /** Wirft in jedem Aussehen der Figur Schatten */ always: boolean };
type Joined = { from: readonly BufferGeometry[]; geometry: BufferGeometry; ends: readonly number[] };
/** Figuren gibt es mehrfach, ihre Form nur einmal. Schlüssel ist das erste Stück. */
const joined = new WeakMap<BufferGeometry, Joined[]>();

/** Gleiche Zahlen ohne Umrechnen: Nur dann rechnet die Grafikkarte dieselben Punkte aus. */
function fits(g: BufferGeometry, like: BufferGeometry): boolean {
  if (g.attributes.tangent || Object.keys(g.morphAttributes).length || g.drawRange.start > 0 || Number.isFinite(g.drawRange.count)) return false;
  return NAMES.every((name) => {
    const a = g.attributes[name], b = like.attributes[name];
    return a instanceof BufferAttribute && b instanceof BufferAttribute && a.itemSize === b.itemSize && a.normalized === b.normalized && a.array.constructor === b.array.constructor;
  });
}

function join(from: readonly BufferGeometry[]): Joined {
  const geometry = new BufferGeometry(), ends: number[] = [], corners = from.map((g) => g.attributes.position!.count), total = corners.reduce((a, b) => a + b, 0);
  for (const name of NAMES) {
    const { itemSize, normalized, array } = from[0]!.attributes[name] as BufferAttribute, all = new (array.constructor as new (n: number) => Float32Array)(total * itemSize);
    let at = 0;
    for (const g of from) { const part = g.attributes[name]!.array; all.set(part, at); at += part.length; }
    geometry.setAttribute(name, new BufferAttribute(all, itemSize, normalized));
  }
  const index = new Uint32Array(from.reduce((n, g, i) => n + (g.index?.count ?? corners[i]!), 3)); // drei Ecken bleiben 0, siehe `Cover`
  let at = 0, first = 0;
  from.forEach((g, i) => {
    const count = g.index?.count ?? corners[i]!;
    for (let k = 0; k < count; k++) index[at++] = first + (g.index ? g.index.array[k]! : k);
    first += corners[i]!;
    ends.push(at);
  });
  return { from, geometry: geometry.setIndex(new BufferAttribute(index, 1)), ends };
}
function joinedOf(from: readonly BufferGeometry[]): Joined {
  const known = joined.get(from[0]!) ?? [], same = known.find((j) => j.from.length === from.length && j.from.every((g, i) => g === from[i]));
  if (same) return same;
  const made = join(from);
  joined.set(from[0]!, [...known, made]);
  return made;
}

/** Was sich je Form am Schatten beteiligt. Zwei Netze derselben Form sind zwei Aussehen (figureLook.ts), nie zwei Teile. */
function shapesIn(root: Object3D): Shape[] {
  const users = new Map<BufferGeometry, SkinnedMesh[]>();
  root.traverse((o) => { const m = o as SkinnedMesh; if (m.isSkinnedMesh) users.set(m.geometry, [...(users.get(m.geometry) ?? []), m]); });
  return [...users].flatMap(([geometry, all]) => {
    const meshes = all.filter((m) => m.castShadow), side = meshes[0] && castSide(meshes[0].material);
    return side === undefined ? [] : [{ geometry, meshes, side, always: meshes.length === all.length && all.every((m) => m.userData.dark !== "") }];
  });
}

const materials = new Map<Side, MeshBasicNodeMaterial>();
function materialOf(side: Side): MeshBasicNodeMaterial {
  let m = materials.get(side);
  if (!m) { m = new MeshBasicNodeMaterial({ name: "schattenkoerper" }); m.shadowSide = side; materials.set(side, m); }
  return m;
}

/**
 * Nach `stage.prepare` aufrufen: Erst dann tragen die Netze ihre Oberflächen. Die Körper kommen nach `into`, in die Szene, aber nicht unter `root`:
 * Dort hielte sie jeder für einen Teil der Figur (Auflösen, Schnee, Bekanntschaft). `undefined`: Es gibt nichts zu verbinden.
 */
export function createShadowBody(root: Object3D, into: Object3D): ShadowBody | undefined {
  const shapes = shapesIn(root), meshes: SkinnedMesh[] = [];
  for (const side of new Set(shapes.map((s) => s.side))) {
    const lead = shapes.find((s) => s.side === side)!, { skeleton, bindMatrix, bindMode } = lead.meshes[0]!;
    const alike = shapes.filter((s) => s.side === side && fits(s.geometry, lead.geometry) && s.meshes.every((m) => m.skeleton === skeleton && m.bindMode === bindMode && m.bindMatrix.equals(bindMatrix)));
    if (alike.length < 2) continue;
    const pieces = [...alike.filter((s) => s.always), ...alike.filter((s) => !s.always)], { geometry, ends } = joinedOf(pieces.map((p) => p.geometry)), body = new SkinnedMesh(geometry, materialOf(side));
    body.name = "schattenkoerper";
    body.bindMode = bindMode;
    body.bind(skeleton, bindMatrix);
    registerCover({ body, side, pieces: pieces.map(({ geometry: g, meshes: m }, i) => ({ geometry: g, meshes: m, end: ends[i]! })) });
    meshes.push(body);
  }
  if (!meshes.length) return undefined;
  into.add(...meshes);
  return { meshes, free() { for (const m of meshes) { m.removeFromParent(); (m as unknown as { dispatchEvent(e: { type: string }): void }).dispatchEvent({ type: "dispose" }); } } };
}
