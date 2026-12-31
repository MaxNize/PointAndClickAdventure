// Figur im Schatten (FA-E-96), Griff am Körper: welche ihrer Netze die Tusche tragen, und der Ruß um sie. Wie weit sie deckt, sagt das
// Feature (features/figureShade). Ohne `prepare` entsteht nichts, die Figur behält ihre gewöhnlichen Materialien.
import { Matrix4, Mesh, SkinnedMesh, Vector3, type Material, type NodeMaterial, type Object3D } from "three/webgpu";
import type { Library } from "../materials/library.ts";
import type { MaterialName } from "../materials/names.ts";
import { isShaded, isSooty, sootMaterial } from "../materials/shade.ts";
import { coveredBy, createShade, type Shade, type ShadeLevels } from "../materials/shadeState.ts";
import { isExtra, nameOf, SHADE_SOOT, SHADE_TWIN } from "./figureNames.ts";

/** Was ein Netz unter der Tusche trägt und ob es sonst Schatten wirft */
const beneath = new WeakMap<Mesh, { plain: Material; casts: boolean }>();
/** Gibt einem Netz ein anderes Material. Trägt es gerade Tusche, bleibt sie darüber, und es kommt danach zum Vorschein. */
export function dress(mesh: Mesh, material: Material): void { const under = beneath.get(mesh); if (under) under.plain = material; else mesh.material = material; }
/** Wirft es Schatten, wenn es nicht verborgen ist? */
export const castsOf = (mesh: Mesh): boolean => beneath.get(mesh)?.casts ?? mesh.castShadow;
/** Ihr Glas kommt nach Tusche (0) und Ruß (1), sonst übermalten sie es: Es schreibt keine Tiefe. Hier steht seine Reihenfolge sonst. */
const GLASS_LAST = 2, glassBefore = new WeakMap<Mesh, number>();
/** Wann es gezeichnet wird, wenn sie nicht verborgen ist */
export const orderOf = (mesh: Mesh): number => glassBefore.get(mesh) ?? mesh.renderOrder;

export type FigureShade = {
  /** Vor dem Aufwärmen des Raums: ausgeblendete Zwillinge mit der Fassung und der Ruß, einmal je Körper. Sonst übersetzte die Grafik beim ersten Mal, und das Bild stockte. */
  prepare(): void;
  /** Ab jetzt trägt sie die Fassung, so weit gedeckt */
  show(levels: ShadeLevels): void;
  /** Wieder die gewöhnlichen Materialien und ihr Schattenwurf */
  rest(): void;
  /** So weit ist die Tusche aus Angst zerbrochen, 0 bis 1. Ohne dieses Ende immer 0. */
  readonly crumble: number;
  /** Netze, die sie tragen, leer vor `prepare`. Von dort fallen die Splitter (features/effects/shards.ts). */
  readonly skin: readonly Mesh[];
  /** Löst sie sich gerade auf (dissolveActor.ts)? Dann zeichnet niemand ihre eigenen Netze, und Tusche und Ruß enden. */
  readonly dissolving: boolean;
};
type Part = { mesh: Mesh; hidden: Material; soot: Mesh | undefined };

/** Gelenk in Bindehaltung: Von dort laufen die Fronten, egal wie die Figur gerade steht. */
function jointIn(meshes: readonly Mesh[], name: string): Vector3 | undefined {
  for (const { skeleton } of meshes as readonly SkinnedMesh[]) {
    const i = skeleton?.bones.findIndex((b) => b.name === name) ?? -1;
    if (i >= 0) return new Vector3().setFromMatrixPosition(new Matrix4().copy(skeleton.boneInverses[i]!).invert());
  }
  return undefined;
}
/** Höhe und weitester Weg von den Händen, über alle Netze mit Skelett. Sonst bliebe ein Fuß frei. */
function extentOf(meshes: readonly Mesh[], hands: readonly Vector3[]): { height: number; reach: number } | undefined {
  const p = new Vector3();
  let height = 0, far = 0;
  for (const { geometry } of meshes.filter((m) => (m as SkinnedMesh).isSkinnedMesh)) {
    const at = geometry.attributes.position!, stride = at.count > 4096 ? 16 : 1;
    for (let i = 0; i < at.count; i += stride) { p.fromBufferAttribute(at, i); height = Math.max(height, p.y); far = Math.max(far, Math.min(...hands.map((h) => h.distanceTo(p)))); }
  }
  return height > 0 ? { height, reach: far / height } : undefined;
}
/** Maße der Figur für den Shader. Wer kein solches Gelenk hat, behält die Vorgabe. */
function measure(meshes: readonly Mesh[]): Shade {
  const shade = createShade(), [left, right] = shade.hands, head = jointIn(meshes, "head");
  left.copy(jointIn(meshes, "hand_l") ?? left); right.copy(jointIn(meshes, "hand_r") ?? right);
  const [l, r] = [jointIn(meshes, "eye_l"), jointIn(meshes, "eye_r")];
  if (l && r) shade.eyes.copy(l).add(r).multiplyScalar(0.5); else if (head) shade.eyes.copy(head).add(new Vector3(0, 0.08, 0.09));
  return Object.assign(shade, extentOf(meshes, shade.hands));
}

/** Dieselbe Form am selben Skelett. `under`: Kind seines Netzes, damit es dessen Wechsel zwischen farbig und dunkel mitmacht */
function copyOf(mesh: Mesh, material: Material, suffix: string, userData: object): Mesh {
  const skin = mesh as SkinnedMesh, copy = skin.isSkinnedMesh ? new SkinnedMesh(mesh.geometry, material) : new Mesh(mesh.geometry, material);
  if (skin.isSkinnedMesh) (copy as SkinnedMesh).bind(skin.skeleton, skin.bindMatrix);
  if (mesh.morphTargetInfluences) Object.assign(copy, { morphTargetInfluences: mesh.morphTargetInfluences, morphTargetDictionary: mesh.morphTargetDictionary });
  mesh.add(Object.assign(copy, { name: `${mesh.name}${suffix}`, userData, visible: false, castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow, frustumCulled: mesh.frustumCulled }));
  return copy;
}

/** Nach `stage.prepare` aufrufen: Erst dann tragen die Netze ihre Oberflächen. `library` ist dieselbe wie dort. */
export function createFigureShade(root: Object3D, library: Library): FigureShade {
  const parts: Part[] = [], glass: Mesh[] = [];
  let shade: Shade | undefined, soot: NodeMaterial | undefined, on = false;
  const add = (mesh: Mesh) => {
    const name = nameOf(mesh), hidden = library.shaded(name as MaterialName);
    copyOf(mesh, hidden, SHADE_TWIN, mesh.userData);
    const cloud = isSooty(name) && (mesh as SkinnedMesh).isSkinnedMesh ? copyOf(mesh, (soot ??= sootMaterial()), SHADE_SOOT, { shade }) : undefined;
    if (cloud) Object.assign(cloud, { castShadow: false, receiveShadow: false, frustumCulled: false, renderOrder: 1 });
    parts.push({ mesh, hidden, soot: cloud });
  };
  const handle: FigureShade = {
    get crumble() { return on ? shade!.crumble : 0; },
    get skin() { return parts.map(({ mesh }) => mesh); },
    get dissolving() { return parts.some(({ mesh }) => mesh.layers.mask === 0); },
    prepare() {
      if (shade) return;
      const meshes: Mesh[] = [];
      root.traverse((o) => { const m = o as Mesh; if (m.isMesh && !Array.isArray(m.material) && /^glas/.test(m.material.name)) glass.push(m); });
      root.traverse((o) => { const m = o as Mesh; if (m.isMesh && !isExtra(m) && !Array.isArray(m.material) && m.userData.target === undefined && m.userData.liquid === undefined && isShaded(nameOf(m))) meshes.push(m); });
      shade = measure(meshes);
      meshes.forEach(add);
    },
    show(levels) {
      handle.prepare();
      Object.assign(shade!, levels);
      const seen = coveredBy(levels) < 0.5; // Im Dunkeln fiele der Wechsel nicht auf, im Lampenlicht läuft er unter dem Übergang mit.
      for (const { mesh, hidden, soot: cloud } of parts) {
        const casts = castsOf(mesh);
        if (mesh.material !== hidden) { beneath.set(mesh, { plain: mesh.material as Material, casts }); mesh.material = hidden; }
        mesh.userData.shade = shade; mesh.castShadow = casts && seen;
        if (cloud) cloud.visible = true;
      }
      if (!on) for (const mesh of glass) { glassBefore.set(mesh, mesh.renderOrder); mesh.renderOrder = GLASS_LAST; }
      on = true;
    },
    rest() {
      if (!on) return;
      on = false;
      for (const mesh of glass) { mesh.renderOrder = orderOf(mesh); glassBefore.delete(mesh); }
      for (const { mesh, hidden, soot: cloud } of parts) {
        const { plain, casts } = beneath.get(mesh)!;
        beneath.delete(mesh);
        if (mesh.material === hidden) mesh.material = plain;
        delete mesh.userData.shade; mesh.castShadow = casts;
        if (cloud) cloud.visible = false;
      }
    },
  };
  return handle;
}
