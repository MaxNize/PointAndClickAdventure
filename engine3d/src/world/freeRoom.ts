// Gibt her, was ein Raum auf der Grafikkarte belegt. three räumt nur auf, was ein `dispose` meldet: Netze, Geometrien,
// Skelette und Materialien, je für sich. Materialien des Platzes (`isKept`) bleiben stehen, sie gehören dem nächsten Raum.
import type { BufferGeometry, Material, Mesh, Object3D, SkinnedMesh, Texture } from "three";
import { isKept } from "../materials/kept.ts";

/** Kopien eines Assets (`copyAsset`) teilen sich die Geometrie. Hier steht, in wie vielen Räumen sie gerade steht. */
const users = new WeakMap<BufferGeometry, number>();
const count = (g: BufferGeometry, by: number) => { const n = (users.get(g) ?? 0) + by; users.set(g, n); return n; };

const meshesOf = (root: Object3D): Mesh[] => { const out: Mesh[] = []; root.traverse((o) => { if ((o as Mesh).isMesh) out.push(o as Mesh); }); return out; };

/** Meldet die Geometrien eines Assets an, sobald es in einem Raum steht. Das Ergebnis gehört in `freeTree`. */
export function holdGeometry(root: Object3D): BufferGeometry[] {
  const held = [...new Set(meshesOf(root).map((m) => m.geometry))];
  for (const g of held) count(g, 1);
  return held;
}

/** Samt Bildern, etwa den Beschriftungen des Graukastens. Was über Knoten hereinkommt, gehört dem Paket, das es gebaut hat. */
function freeMaterial(m: Material): void {
  for (const value of Object.values(m)) if ((value as Partial<Texture> | null)?.isTexture) (value as Texture).dispose();
  m.dispose();
}

/** Gibt alles unter `root` frei. `held`: angemeldete Geometrien. Eine, die noch in einem anderen Raum steht, bleibt. */
export function freeTree(root: Object3D, held: readonly BufferGeometry[] = []): void {
  const meshes = meshesOf(root), geometries = new Set([...held, ...meshes.map((m) => m.geometry)]), materials = new Set<Material>(meshes.flatMap((m) => m.material));
  root.removeFromParent();
  for (const g of held) count(g, -1);
  // Geometrien vor den Netzen: Nur dabei gibt three auch die Lagen vervielfachter Netze (InstancedMesh) her. Geteilte Assets
  // haben keine, denn ihre Geometrie bleibt stehen und die Lagen blieben mit.
  for (const g of geometries) if (!users.get(g)) g.dispose();
  for (const mesh of meshes) {
    (mesh as unknown as { dispatchEvent(e: { type: string }): void }).dispatchEvent({ type: "dispose" });
    (mesh as Partial<SkinnedMesh>).skeleton?.dispose();
  }
  for (const m of materials) if (!isKept(m)) freeMaterial(m);
}
