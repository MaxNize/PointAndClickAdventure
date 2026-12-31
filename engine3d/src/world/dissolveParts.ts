// Netze einer Figur oder eines Modells für das Auflösen (materials/dissolveState.ts). Arme und Rumpf gehen verschiedene Wege: Der Arm
// von seinem Ende zur Schulter, der Rumpf von oben. Am Ort allein sind sie nicht zu trennen, ein Mantel liegt am hängenden Arm an.
// Deshalb zählt, woran ein Dreieck hängt: Sein Netz wird nach Knochen geteilt, beide Teile benutzen dieselben Ecken und dasselbe
// Skelett. Geteilt wird erst, wer sich wirklich auflösen soll, `undo` macht es rückgängig.
import { BufferAttribute, BufferGeometry, Matrix4, Vector3, Vector4, type InterleavedBufferAttribute, type Mesh, type Object3D, type SkinnedMesh } from "three";
import type { Limb } from "../materials/dissolveState.ts";

export type DissolvePart = { readonly mesh: Mesh; /** Vom Netz in die Achsen der Ruhelage */ readonly toRest: Matrix4; /** Hängt an einem Arm */ readonly arm: boolean };
type Read = BufferAttribute | InterleavedBufferAttribute;
const ARMS = ["upperarm_l", "upperarm_r"] as const, isMesh = (o: Object3D): o is Mesh => (o as Mesh).isMesh === true;

/** Diese Knochen und alles, was an ihnen hängt */
function below(root: Object3D, bones: readonly string[]): Set<Object3D> {
  const found = new Set<Object3D>();
  for (const bone of bones) root.getObjectByName(bone)?.traverse((o) => found.add(o));
  return found;
}
/** Ruheplatz eines Knochens in Bindehaltung */
export function restOf(root: Object3D, name: string): Vector3 {
  let at: Vector3 | undefined;
  root.traverse((o) => { const { skeleton } = o as SkinnedMesh, i = skeleton?.bones.findIndex((b) => b.name === name) ?? -1; if (i >= 0) at ??= new Vector3().setFromMatrixPosition(new Matrix4().copy(skeleton.boneInverses[i]!).invert()); });
  if (!at) throw new Error(`Kein Knochen „${name}“ in der Figur`);
  return at;
}
/** Welcher Anteil einer Ecke an diesen Knochen hängt. Ohne Gewichte: keiner. */
export function heldBy(mesh: Mesh, hung: ReadonlySet<Object3D>): (vertex: number) => number {
  const { skeleton } = mesh as SkinnedMesh, { skinIndex, skinWeight } = mesh.geometry.attributes as Record<string, Read | undefined>;
  if (!skeleton || !skinIndex || !skinWeight) return () => 0;
  const own = skeleton.bones.map((b) => hung.has(b));
  return (i) => [0, 1, 2, 3].reduce((sum, c) => sum + (own[skinIndex.getComponent(i, c)] ? skinWeight.getComponent(i, c) : 0), 0);
}
/** Ecken, die dieses Netz wirklich zeichnet. Nach dem Teilen führt jeder Teil noch alle. */
function drawn({ geometry }: Mesh): Iterable<number> {
  return geometry.index ? new Set(geometry.index.array) : Array.from({ length: geometry.attributes.position!.count }, (_, i) => i);
}
/** Jede gezeichnete Ecke in Ruhe. Der Vektor gilt nur während des Aufrufs. */
export function eachCorner({ mesh, toRest }: DissolvePart, visit: (at: Vector3, vertex: number) => void): void {
  const at = new Vector3(), position = mesh.geometry.attributes.position!;
  for (const i of drawn(mesh)) visit(at.fromBufferAttribute(position, i).applyMatrix4(toRest), i);
}
/** Alle Ecken in Ruhe, die an diesem Knochen oder an einem unter ihm hängen. Was nur daneben liegt, gehört nicht dazu. */
export function hangingOn(root: Object3D, bone: string, parts: readonly DissolvePart[]): Vector3[] {
  const hung = below(root, [bone]), found: Vector3[] = [];
  for (const part of parts) { const share = heldBy(part.mesh, hung); eachCorner(part, (at, i) => { if (share(i) > 0.6) found.push(at.clone()); }); }
  if (!found.length) throw new Error(`Am Knochen „${bone}“ hängt nichts`);
  return found;
}
/** Weg der Arme in Ruhe, gilt gespiegelt für beide. Der Weg von oben beginnt so viel später, dass beide sich an der Schulter treffen. `high`: Scheitel (m) */
export function limbOf(root: Object3D, high: number, parts: readonly DissolvePart[]): Limb {
  const wrist = restOf(root, "hand_l"), shoulder = restOf(root, "upperarm_l"), up = shoulder.clone().sub(wrist).normalize();
  const tip = wrist.clone().addScaledVector(up, hangingOn(root, "upperarm_l", parts).reduce((least, p) => Math.min(least, p.sub(wrist).dot(up)), 0)), late = Math.max(0, tip.distanceTo(shoulder) - (high - shoulder.y));
  return { tip: new Vector3(Math.abs(tip.x), tip.y, tip.z), up: new Vector4(Math.abs(up.x) * Math.sign(shoulder.x * up.x), up.y, up.z, late) };
}

/** Dieselben Ecken, nur diese Dreiecke */
function only(whole: BufferGeometry, corners: readonly number[]): BufferGeometry {
  const part = new BufferGeometry(), Kind = whole.index?.array.constructor as Uint16ArrayConstructor | undefined;
  part.attributes = { ...whole.attributes }; part.morphAttributes = whole.morphAttributes; part.morphTargetsRelative = whole.morphTargetsRelative;
  part.boundingBox = whole.boundingBox; part.boundingSphere = whole.boundingSphere;
  return part.setIndex(new BufferAttribute(new (Kind ?? Uint32Array)(corners), 1));
}
/** Gibt nur den eigenen Index frei, die Ecken gehören weiter dem ganzen Netz */
function release(part: BufferGeometry): void { part.attributes = {}; part.dispose(); }

type Divided = { trunk: number[]; arm: number[] };
function divide(mesh: Mesh, hung: ReadonlySet<Object3D>): Divided {
  const { index, attributes: { position } } = mesh.geometry, share = heldBy(mesh, hung), cache = new Map<number, number>(), out: Divided = { trunk: [], arm: [] };
  const held = (i: number) => { let s = cache.get(i); if (s === undefined) cache.set(i, s = share(i)); return s; };
  for (let i = 0, n = index?.count ?? position!.count; i + 2 < n; i += 3) {
    const corners = [i, i + 1, i + 2].map((c) => index?.getX(c) ?? c);
    out[corners.reduce((sum, c) => sum + held(c), 0) > 1.5 ? "arm" : "trunk"].push(...corners);
  }
  return out;
}
/** Stellt den Arm als eigenes Netz unter das alte: So folgt er ihm in Lage und Sichtbarkeit. */
function split(mesh: Mesh, { trunk, arm }: Divided): { limb: Mesh; undo(): void } {
  const whole = mesh.geometry, limb = mesh.clone(false);
  mesh.geometry = only(whole, trunk); limb.geometry = only(whole, arm);
  limb.name = `${mesh.name}-arm`; limb.userData = { ...mesh.userData }; limb.visible = true;
  limb.position.set(0, 0, 0); limb.quaternion.identity(); limb.scale.set(1, 1, 1); limb.matrix.identity();
  // Dieselbe Liste, damit eine Miene auf beiden Teilen gleich steht
  if (mesh.morphTargetInfluences) limb.morphTargetInfluences = mesh.morphTargetInfluences;
  mesh.add(limb); limb.updateMatrixWorld(true);
  return { limb, undo() { for (const g of [mesh.geometry, limb.geometry]) release(g); mesh.geometry = whole; limb.removeFromParent(); } };
}

/**
 * Alle sichtbaren Netze unter `root` mit ihrem Weg in die Ruhelage. Aufrufen, solange `root` noch in seiner Ruhelage steht.
 * `of`: nur diese Netze, auch unsichtbare. `arms`: Netze, an denen Arm und Rumpf hängen, werden geteilt. Das kostet je Netz einen Zeichenaufruf mehr, bis `undo` läuft.
 */
export function dissolveParts(root: Object3D, { arms = false, of }: { arms?: boolean; of?: readonly Mesh[] } = {}): { parts: DissolvePart[]; undo(): void } {
  const meshes: Mesh[] = [...(of ?? [])], parts: DissolvePart[] = [], undos: (() => void)[] = [], hung = arms ? below(root, ARMS) : new Set<Object3D>(), back = root.matrixWorld.clone().invert();
  if (!of) root.traverseVisible((o) => { if (isMesh(o) && !Array.isArray(o.material)) meshes.push(o); });
  for (const mesh of meshes) {
    if (!(mesh as unknown as SkinnedMesh).isSkinnedMesh) { parts.push({ mesh, toRest: back.clone().multiply(mesh.matrixWorld), arm: hung.has(mesh) }); continue; }
    const divided = divide(mesh, hung), toRest = new Matrix4();
    if (!divided.arm.length || !divided.trunk.length) { parts.push({ mesh, toRest, arm: divided.arm.length > 0 }); continue; }
    const { limb, undo } = split(mesh, divided);
    parts.push({ mesh, toRest, arm: false }, { mesh: limb, toRest, arm: true }); undos.push(undo);
  }
  return { parts, undo() { for (const undo of undos.splice(0)) undo(); } };
}
