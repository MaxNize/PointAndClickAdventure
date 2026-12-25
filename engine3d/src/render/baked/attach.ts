// Hängt eine Lichtdatei an die Möbel und die Hülle eines Raums. Wiedererkannt wird jedes Netz an Asset, Knoten und Teilnetz
// (`userData.source`, siehe world/assets.ts). Was nicht passt oder sich bewegt, nimmt die Messpunkte (probes.ts).
import { BufferAttribute, BufferGeometry, type InterleavedBufferAttribute, type Material, type Mesh, type Object3D } from "three/webgpu";
import { isRoomMaterial } from "../../materials/roomMaterial.ts";
import type { MeshSource } from "../../world/assets.ts";
import type { LightEntry, LightFile } from "./lightFile.ts";
import { slotOf, type BakedLight } from "./sample.ts";

export type BakedRoom = { group: Object3D; world: { assets: readonly { id: string }[] }; asset(id: string): { root: Object3D } | undefined };
export type AttachedBake = {
  /** Assets, deren GLB neuer ist als das Licht */ stale: string[];
  /** Zahl der gebackenen Netze */ meshes: number;
  /**
   * Schaltet das gebackene Licht ganz ab, auch in den Materialien des Platzes. Nicht beim Verlassen eines Raums rufen: Der nächste
   * auf dem Platz müsste alles neu übersetzen. Dort genügt `mixer.dispose()` (mixer.ts), den Raum selbst gibt `stage.remove` frei.
   */
  dispose(): void;
};

const key = (asset: string, { node, prim }: MeshSource) => `${asset}/${node}/${prim}`;

/** `stale`: Assets, deren Prüfsumme nicht mehr stimmt (virtual:built-assets) */
export function attachBaked(room: BakedRoom, file: LightFile, light: BakedLight, stale: readonly string[] = []): AttachedBake {
  const entries = new Map(file.entries.map((e) => [key(e.asset, e), e] as const)), old = new Set(stale), found: [Mesh, LightEntry, string][] = [], undo: (() => void)[] = [];
  let meshes = 0;
  // Türen stehen zwischen zwei Räumen und nicht in der Gruppe des Raums: Sie nehmen die Messpunkte.
  const inside = (o: Object3D) => { let at: Object3D | null = o; while (at && at !== room.group) at = at.parent; return at !== null; };
  for (const { id } of room.world.assets) room.asset(id)?.root.traverse((o) => {
    if (!inside(o)) return;
    const mesh = o as Mesh, source = o.userData.source as MeshSource | undefined;
    if (!mesh.isMesh || !source || Array.isArray(mesh.material) || !isRoomMaterial(mesh.material)) return;
    const entry = entries.get(key(id, source));
    if (!entry) return;
    if (!fits(mesh, entry)) old.add(id);
    found.push([mesh, entry, id]);
  });
  // Ein halb passendes Asset sähe fleckig aus: ganz oder gar nicht.
  for (const [mesh, entry, id] of found) {
    if (old.has(id)) continue;
    const { geometry } = mesh;
    if (entry.map) mesh.geometry = remap(geometry, entry.map, file.words32);
    mesh.userData.baked = slotOf(entry);
    meshes++;
    undo.push(() => { delete mesh.userData.baked; if (mesh.geometry !== geometry) { mesh.geometry.dispose(); mesh.geometry = geometry; } });
  }
  undo.push(switchBaked(room.group, light, true));
  if (old.size) console.warn(`bake.stale: ${file.room} hat für ${[...old].join(", ")} altes Licht, sie nehmen die Messpunkte im Raum. Neu rechnen mit: npm run licht`);
  return { stale: [...old], meshes, dispose() { for (const f of undo) f(); } };
}

/** Schaltet gebackenes Licht in allen Materialien unter `root` ein, mit `null` aus. Baut Programme neu, also nur beim Laden, aber nie für ein Material, das schon richtig steht. Ergebnis: Rückweg */
export function switchBaked(root: Object3D, light: BakedLight | null, all: boolean): () => void {
  const materials = new Set<Material>();
  root.traverse((o) => { const { material } = o as Mesh; for (const m of material ? [material].flat() : []) if (isRoomMaterial(m)) materials.add(m); });
  const set = (value: BakedLight | null) => { for (const m of materials) if (isRoomMaterial(m) && (m.bakedNode !== value || m.allBaked !== (all && value !== null))) { m.bakedNode = value; m.allBaked = all && value !== null; m.needsUpdate = true; } };
  set(light);
  return () => set(null);
}

/** Netz mit Karte: dieselben Ecken neu verbunden, an den Nähten der Karte doppelt. */
function remap(from: BufferGeometry, { source, index }: NonNullable<LightEntry["map"]>, words: Uint32Array): BufferGeometry {
  const out = new BufferGeometry(), pick = words.subarray(source[0], source[0] + source[1]);
  out.name = from.name;
  for (const [name, a] of Object.entries(from.attributes) as [string, BufferAttribute | InterleavedBufferAttribute][]) {
    const size = a.itemSize, Type = a.array.constructor as new (n: number) => Float32Array, data = new Type(pick.length * size), wide = "data" in a ? a.data.stride : size, first = "offset" in a ? a.offset : 0;
    pick.forEach((v, i) => { for (let k = 0; k < size; k++) data[i * size + k] = a.array[v * wide + first + k]!; });
    out.setAttribute(name, new BufferAttribute(data, size, a.normalized));
  }
  out.setIndex(new BufferAttribute(words.slice(index[0], index[0] + index[1]), 1));
  out.boundingBox = from.boundingBox; out.boundingSphere = from.boundingSphere;
  return out;
}

// Mit Karte müssen auch die Dreiecke stimmen: features/director/fade.ts schneidet Netze in Stücke.
const fits = (mesh: Mesh, e: LightEntry) => mesh.geometry.getAttribute("position").count === e.vertices && ((mesh as Mesh & { count?: number }).count ?? 1) === e.instances && (e.map === undefined || mesh.geometry.index?.count === e.map.index[1]);
