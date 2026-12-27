// Vom Objektbaum zur GLB: Unbewegtes je Material zusammenfassen, Verdeckung rechnen, Vertragsregeln anwenden, schreiben.
import type { AnimationClip, InstancedMesh, Object3D, SkinnedMesh } from "three";
import { Box3, Group, Matrix4, Mesh, PropertyBinding, Vector3, type Material } from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { paintAOTree } from "./ao.ts";
import { createKit } from "./index.ts";
import { colorOf, merge, place, triangles } from "./solid.ts";
import type { AssetDef } from "./types.ts";

/** GLTFExporter liest Blobs über FileReader. Node kennt den nicht. Texturen kommen nicht vor, mehr braucht es nicht. */
class FileReaderShim {
  result: ArrayBuffer | null = null;
  onloadend: (() => void) | null = null;
  readAsArrayBuffer(blob: Blob): void { void blob.arrayBuffer().then((data) => { this.result = data; this.onloadend?.(); }); }
}
(globalThis as { FileReader?: unknown }).FileReader ??= FileReaderShim;

export type AssetReport = {
  id: string; triangles: number; vertices: number; drawCalls: number; bytes: number;
  size: [number, number, number]; min: [number, number, number]; max: [number, number, number];
  budget: AssetDef["budget"];
  materials: Record<string, number>;
  nodes: string[];
  /** Gemalte Fassungen je Teil, "" ohne Teil darüber. Fehlt, wenn es keine gibt. */
  palettes?: Record<string, string[]>;
  clips: { name: string; duration: number }[];
};

const isHotspot = (o: Object3D) => o.name.startsWith("hotspot:");
const plain = (o: Object3D): o is Mesh => (o as Mesh).isMesh && !(o as InstancedMesh).isInstancedMesh && !(o as SkinnedMesh).isSkinnedMesh && !o.name;

/** Fasst je benanntem Knoten alles Namenlose mit gleichem Material zusammen. Benannte Knoten bleiben, sie bewegen oder schalten. */
export function mergeStatic(root: Object3D): void {
  root.updateMatrixWorld(true);
  const containers: Object3D[] = [];
  root.traverse((o) => { if (o === root || o.name) containers.push(o); });
  for (const container of containers) {
    const inverse = container.matrixWorld.clone().invert(), sets = new Map<string, Mesh[]>();
    const visit = (o: Object3D) => { for (const child of o.children) { if (child.name) continue; if (plain(child)) { const key = `${(child.material as Material).name}|${JSON.stringify(child.userData)}`; sets.set(key, [...(sets.get(key) ?? []), child]); } visit(child); } };
    visit(container);
    for (const meshes of sets.values()) {
      const [first] = meshes, geometry = merge(meshes.map((m) => place(m.geometry, new Matrix4().multiplyMatrices(inverse, m.matrixWorld))));
      const mesh = new Mesh(geometry, first.material);
      mesh.userData = { ...first.userData };
      for (const m of meshes) { m.removeFromParent(); for (const child of [...m.children]) container.attach(child); }
      container.add(mesh);
    }
  }
  // Namenlose Gruppen auflösen: Was übrig ist, hängt direkt am nächsten benannten Knoten.
  for (const container of containers) for (const child of [...container.children]) dissolve(child, container);
  root.updateMatrixWorld(true);
}

function dissolve(o: Object3D, container: Object3D): void {
  if (o.name || (o as Mesh).isMesh || (o as { isBone?: boolean }).isBone) return;
  for (const child of [...o.children]) { container.attach(child); dissolve(child, container); }
  o.removeFromParent();
}

const PALETTE = "palette:";
const partOf = (o: Object3D): string => { let at = o.parent; while (at && !at.name.startsWith("part:")) at = at.parent; return at?.name ?? ""; };
function versionsOf(root: Object3D): Record<string, string[]> {
  const found: Record<string, string[]> = {};
  root.traverse((o) => { if (o.name.startsWith(PALETTE)) (found[partOf(o)] ??= []).push(o.name.slice(PALETTE.length)); });
  return Object.fromEntries(Object.entries(found).sort().map(([part, names]) => [part, names.sort()]));
}

/** Jeder Name nur einmal, eine Fassung `palette:` nur einmal je Teil */
function checkNames(root: Object3D): string[] {
  const names: string[] = [];
  root.traverse((o) => { if (o !== root && o.name) names.push(o.name.startsWith(PALETTE) ? `${partOf(o)} ${o.name}`.trim() : o.name); });
  const twice = names.filter((n, i) => names.indexOf(n) !== i);
  if (twice.length) throw new Error(`Knotennamen doppelt: ${[...new Set(twice)].join(", ")}`);
  return names;
}

/** Spuren auf Knoten, die es nicht gibt oder deren Name der Exporter verwirft, wären sonst still weg. */
function checkClips(root: Object3D, clips: AnimationClip[]): Set<string> {
  const moving = new Set<string>();
  for (const clip of clips) for (const track of clip.tracks) {
    const { nodeName } = PropertyBinding.parseTrackName(track.name), node = PropertyBinding.findNode(root, nodeName) as Object3D | null;
    if (!node || /[:./[\]]/.test(node.name)) throw new Error(`Clip ${clip.name}: Spur ${track.name} trifft keinen Knoten ohne Präfix. Teile mit „:“ bewegt world3d.`);
    moving.add(node.name);
  }
  return moving;
}

export function measure(def: Pick<AssetDef, "id" | "budget">, root: Object3D, clips: readonly AnimationClip[], bytes = 0): AssetReport {
  const box = new Box3(), materials: Record<string, number> = {}, round = (v: number) => Math.round(v * 1e4) / 1e4;
  let count = 0, vertices = 0, drawCalls = 0;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || isHotspot(o)) return;
    const times = (mesh as InstancedMesh).isInstancedMesh ? (mesh as InstancedMesh).count : 1, n = triangles(mesh.geometry) * times, name = (mesh.material as Material).name.replace("mat:", "");
    if (times > 1 || (mesh as InstancedMesh).isInstancedMesh) (mesh as InstancedMesh).computeBoundingBox();
    box.expandByObject(mesh, (mesh as InstancedMesh).isInstancedMesh ? false : true);
    count += n; vertices += mesh.geometry.attributes.position.count; drawCalls++;
    materials[name] = (materials[name] ?? 0) + n;
  });
  const names: string[] = [], array = (v: Vector3) => v.toArray().map(round) as [number, number, number];
  root.traverse((o) => { if (o !== root && o.name) names.push(o.name); });
  const palettes = versionsOf(root);
  return {
    id: def.id, triangles: count, vertices, drawCalls, bytes, size: array(box.getSize(new Vector3())), min: array(box.min), max: array(box.max), budget: def.budget,
    materials: Object.fromEntries(Object.entries(materials).sort()), nodes: names.sort(), ...(Object.keys(palettes).length && { palettes }), clips: clips.map((c) => ({ name: c.name, duration: round(c.duration) })),
  };
}

/** Baut ein Asset und gibt GLB und Bericht zurück. Gleiche Quelle ergibt gleiche Bytes. */
export async function buildAsset(def: AssetDef): Promise<{ glb: Uint8Array; report: AssetReport }> {
  const { kit, ambient } = createKit(def.id), built = await def.build(kit), root = new Group().add(built);
  root.name = def.id;
  checkNames(root);
  const clips = def.clips?.(root, kit) ?? [], moving = checkClips(root, clips);
  mergeStatic(root);
  const ao = ambient();
  if (ao) paintAOTree(root, ao, moving);
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    if (!isHotspot(o)) colorOf(mesh.geometry);
    mesh.geometry.userData = {}; // Arbeitsnotizen des Kits gehören nicht in die Datei
  });
  const data = await new GLTFExporter().parseAsync(root, { binary: true, trs: true, onlyVisible: false, animations: clips }) as ArrayBuffer;
  const glb = new Uint8Array(data);
  return { glb, report: measure(def, root, clips, glb.byteLength) };
}
