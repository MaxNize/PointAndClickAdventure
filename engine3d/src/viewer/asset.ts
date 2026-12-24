// Lädt eine GLB für den Betrachter: Materialien einsetzen, Knoten über ihren vollen Namen finden, Lage merken und stellen.
import type { Mesh} from "three/webgpu";
import { AnimationMixer, BackSide, Box3, LineBasicMaterial, LineSegments, MeshBasicNodeMaterial, Vector3, WireframeGeometry, type AnimationClip, type InstancedMesh, type Object3D, type SkinnedMesh, type NodeMaterial } from "three/webgpu";
import { attribute, normalWorld, vec3 } from "three/tsl";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { shareSkeletons } from "../world/assets.ts";
import { createFigurePoser } from "./figure.ts";
import type { Library } from "../materials/library.ts";
import { createFigureLook, type FigureLook } from "../world/figureLook.ts";
import type { Channel, ViewerOptions } from "./options.ts";

export type ViewerAsset = {
  id: string; root: Object3D; clips: AnimationClip[];
  /** Voller Name, z. B. `pivot:handrad`. Unbekannt ist ein Fehler. */
  node(name: string): Object3D;
  names: string[];
  /** Nur bei einer Figur mit zwei Aussehen */ look: FigureLook | undefined;
  box(of?: Object3D): Box3;
};

export const fullName = (o: Object3D): string => (o.userData.name as string | undefined) ?? o.name;

export async function loadAsset(id: string, library: Library): Promise<ViewerAsset> {
  const { scene, animations } = await new GLTFLoader().loadAsync(`/${id}.glb`), index = new Map<string, Object3D>();
  scene.traverse((o) => { const name = fullName(o); if (name) index.set(name, o); });
  shareSkeletons(scene);
  const look = createFigureLook(scene, library);
  library.apply(scene);
  const hotspot = new MeshBasicNodeMaterial({ color: 0x5ac8ff, transparent: true, opacity: 0.18, side: BackSide, depthWrite: false });
  scene.traverse((o) => { if (fullName(o).startsWith("hotspot:")) { (o as Mesh).material = hotspot; o.visible = false; o.castShadow = o.receiveShadow = false; } });
  const node = (name: string) => {
    const found = index.get(name);
    if (!found) throw new Error(`Kein Knoten „${name}“. Es gibt: ${[...index.keys()].filter((n) => n.includes(":") || animations.length).join(", ")}`);
    return found;
  };
  return {
    id, root: scene, clips: animations, look, node, names: [...index.keys()],
    box(of = scene) {
      const box = new Box3(), part = new Box3();
      of.updateWorldMatrix(true, true);
      of.traverse((o) => {
        const mesh = o as Mesh;
        if (!mesh.isMesh || (of === scene && fullName(o).startsWith("hotspot:"))) return;
        if ((mesh as InstancedMesh).isInstancedMesh) { (mesh as InstancedMesh).computeBoundingBox(); part.copy((mesh as InstancedMesh).boundingBox!); }
        else if ((mesh as SkinnedMesh).isSkinnedMesh) { (mesh as SkinnedMesh).computeBoundingBox(); part.copy((mesh as SkinnedMesh).boundingBox!); } else { mesh.geometry.computeBoundingBox(); part.copy(mesh.geometry.boundingBox!); }
        box.union(part.applyMatrix4(mesh.matrixWorld));
      });
      if (box.isEmpty()) box.setFromCenterAndSize(of.getWorldPosition(new Vector3()), new Vector3(0.1, 0.1, 0.1));
      return box;
    },
  };
}

/** Zustände aus anderer Quelle, z. B. den Fragmenten in world3d. Eine Datei in `sources/` anlegen, die `source` exportiert. */
export type StateSource = {
  /** Zustände zum Auswählen. `nodes`: Knotennamen des Assets. */
  states(asset: string, nodes: readonly string[]): Promise<string[]>;
  /** Kennt die Quelle diese Schreibweise? Wirft, wenn nicht, mit den Möglichkeiten. Ohne `accepts` gilt die Liste. */
  accepts?(asset: string, state: string): boolean;
  apply(state: string, asset: ViewerAsset, seconds: number): void;
};
const sources = Object.values(import.meta.glob<{ source: StateSource }>("./sources/*.ts", { eager: true })).map((m) => m.source);

export const listStates = async (asset: ViewerAsset): Promise<string[]> => (await Promise.all(sources.map((s) => s.states(asset.id, asset.names)))).flat();

export async function findState(asset: string, state: string): Promise<StateSource> {
  const known: string[] = [];
  for (const source of sources) {
    if (source.accepts?.(asset, state)) return source;
    const names = await source.states(asset, []);
    if (names.includes(state)) return source;
    known.push(...names);
  }
  throw new Error(`Kein Zustand „${state}“ für ${asset}. ${known.length ? `Es gibt: ${known.join(", ")}` : "Noch liefert niemand Zustände (src/viewer/sources), bis dahin hide, rot, move, spin, glow, clip benutzen."}`);
}

/** Stellt Teile nach der Adresse. Rechnet immer von der Ruhelage aus, deshalb beliebig oft aufrufbar. */
export function createPoser(asset: ViewerAsset, library: Library) {
  const rest = new Map<Object3D, { position: Vector3; rotation: [number, number, number]; visible: boolean; glow: unknown }>();
  asset.root.traverse((o) => rest.set(o, { position: o.position.clone(), rotation: [o.rotation.x, o.rotation.y, o.rotation.z], visible: o.visible, glow: o.userData.glow }));
  const mixer = new AnimationMixer(asset.root), figure = createFigurePoser(asset, library);
  return (o: ViewerOptions, seconds: number, state?: StateSource) => {
    mixer.stopAllAction();
    for (const [object, r] of rest) { object.position.copy(r.position); object.rotation.set(...r.rotation); object.visible = r.visible; if (r.glow === undefined) delete object.userData.glow; else object.userData.glow = r.glow; }
    if (o.hotspots) for (const name of asset.names) if (name.startsWith("hotspot:")) asset.node(name).visible = true;
    if (o.clip && o.rig && figure) figure(o, seconds);
    else if (o.clip) {
      const clip = asset.clips.find((c) => c.name === o.clip);
      if (!clip) throw new Error(`Kein Clip „${o.clip}“. Es gibt: ${asset.clips.map((c) => c.name).join(", ") || "keine"}`);
      mixer.clipAction(clip).play();
      mixer.setTime(seconds % clip.duration);
    }
    if (state && o.state) state.apply(o.state, asset, seconds);
    for (const name of o.hide) asset.node(name).visible = false;
    for (const name of o.show) asset.node(name).visible = true;
    for (const { node, axis, degrees } of o.rotate) asset.node(node).rotation[axis] += (degrees * Math.PI) / 180;
    for (const { node, axis, meters } of o.move) asset.node(node).position[axis] += meters;
    for (const { node, rpm } of o.spin) asset.node(node).rotation.z += (seconds * rpm * Math.PI) / 30;
    for (const { node, value } of o.glow) asset.node(node).traverse((n) => { n.userData.glow = value; });
  };
}

/** Prüfansichten: Drahtgitter oder ein Kanal der Vertexfarbe. Gibt eine Funktion zurück, die alles zurücksetzt. */
export function inspect(asset: ViewerAsset, wire: boolean, channel?: Channel): () => void {
  if (!wire && !channel) return () => {};
  const old = new Map<Mesh, Mesh["material"]>(), lines: LineSegments[] = [];
  const color = attribute<"vec4">("color", "vec4"), flat = new MeshBasicNodeMaterial();
  if (channel === "normal") flat.colorNode = normalWorld.mul(0.5).add(0.5);
  else if (channel) flat.colorNode = vec3({ ao: color.x, wear: color.y, dirt: color.z, tone: color.w }[channel]).pow(2.2);
  else flat.color.set(0x2a2226);
  flat.polygonOffset = true; flat.polygonOffsetFactor = 1; flat.polygonOffsetUnits = 1;
  asset.root.traverse((o) => { const mesh = o as Mesh; if (mesh.isMesh && !fullName(o).startsWith("hotspot:")) old.set(mesh, mesh.material); });
  for (const mesh of old.keys()) {
    mesh.material = flat as NodeMaterial;
    if (!wire || (mesh as InstancedMesh).isInstancedMesh) continue;
    const line = new LineSegments(new WireframeGeometry(mesh.geometry), new LineBasicMaterial({ color: 0xffcf6b }));
    lines.push(line);
    mesh.add(line);
  }
  return () => { for (const [mesh, material] of old) mesh.material = material; for (const l of lines) { l.removeFromParent(); l.geometry.dispose(); } };
}
