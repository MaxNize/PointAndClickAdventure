// Wie viele Dreiecke liegen im Blickfeld? Zählt nach denselben Regeln, nach denen der Renderer im Hauptpass zeichnet, ohne
// Grafikkarte und ohne etwas zu ändern. Schatten und Spiegelungen zählen nicht. Den Browserschritt dazu beschreibt docs/vertrag/leistung.md.
import { Frustum, Matrix4, type Camera, type InstancedBufferGeometry, type InstancedMesh, type Material, type Mesh, type Object3D } from "three/webgpu";

export type Item = { name: string; triangles: number };
export type SceneCount = { total: number; /** Anteil der Figuren samt allem, was sie tragen */ figures: number; /** Posten, die größten zuerst */ items: Item[] };

/** Ein Netz ohne eigenes `count` wird einmal gezeichnet. */
function copiesOf(mesh: Mesh): number {
  const { isInstancedBufferGeometry, instanceCount } = mesh.geometry as InstancedBufferGeometry;
  return isInstancedBufferGeometry && !(mesh as InstancedMesh).isInstancedMesh ? instanceCount : ((mesh as Partial<InstancedMesh>).count ?? 1);
}

/** Dreiecke eines Netzes, so oft es gezeichnet wird. Sein `drawRange` zählt mit, unsichtbare Materialien zählen nicht. */
export function trianglesIn(mesh: Mesh): number {
  const { geometry: g, material } = mesh, all = (g.index ?? g.attributes.position)?.count ?? 0, start = g.drawRange.start, end = Math.min(all, start + g.drawRange.count);
  const span = (from: number, to: number, m: Material | undefined) => (m?.visible ? Math.max(0, Math.min(end, to) - Math.max(start, from)) : 0);
  const corners = Array.isArray(material) ? g.groups.reduce((n, { start: s, count, materialIndex = 0 }) => n + span(s, s + count, material[materialIndex]), 0) : span(0, all, material);
  return (corners / 3) * copiesOf(mesh);
}

/** Der Knoten, unter dem ein Skelett hängt, ist eine Figur. */
const isFigure = (o: Object3D) => o.children.some((c) => (c as { isBone?: boolean }).isBone);
/** Ein Posten heißt wie sein Asset (world/assets.ts), sonst wie der oberste Knoten mit Namen. Das innerste Asset gilt: Wer im Gefährt sitzt, ist nicht das Gefährt. */
const nameOf = (o: Object3D, above: string): string => (o.userData.asset as string | undefined) ?? (above || (o.userData.name as string | undefined) || o.name);

/** Die Weltmatrizen müssen stimmen, also nach einem Bild aufrufen. */
export function countVisible(scene: Object3D, camera: Camera): SceneCount {
  const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
  const items = new Map<string, number>();
  let total = 0, figures = 0;
  const drawn = (mesh: Mesh) => mesh.isMesh && mesh.layers.test(camera.layers) && (!mesh.frustumCulled || frustum.intersectsObject(mesh));
  const visit = (o: Object3D, path: string, within: boolean) => {
    if (!o.visible) return;
    const figure = within || isFigure(o), own = nameOf(o, path), n = drawn(o as Mesh) ? trianglesIn(o as Mesh) : 0;
    if (n) { total += n; if (figure) figures += n; const name = own || "ohne Namen"; items.set(name, (items.get(name) ?? 0) + n); }
    for (const child of o.children) visit(child, own, figure);
  };
  visit(scene, "", false);
  return { total, figures, items: [...items].map(([name, triangles]) => ({ name, triangles })).sort((a, b) => b.triangles - a.triangles) };
}
