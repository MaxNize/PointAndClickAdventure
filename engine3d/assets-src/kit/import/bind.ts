// Netze an das Skelett der Quelle binden und die Anker des Spiels setzen. Teilen sich Vita und alle importierten Figuren.
import { Group, SkinnedMesh, Skeleton, Vector3, type Bone, type BufferGeometry, type Object3D } from "three";
import type { MaterialName } from "../../../src/materials/names.ts";
import type { Kit } from "../types.ts";
import type { V3 } from "../solid.ts";
import type { Source } from "./read.ts";

export type NetLook = { name: string; material: MaterialName; dark: string; glow?: number; darkGlow?: number; color?: string; own?: boolean; castShadow?: boolean; darkOnly?: boolean };

/** Was das Spiel über das Netz wissen muss (`extras`). */
function extrasOf({ dark, glow, darkGlow, color, own, castShadow }: NetLook): Record<string, unknown> {
  return { dark, ...(glow === undefined ? {} : { glow }), ...(castShadow === false ? { castShadow: false } : {}), ...(darkGlow === undefined ? {} : { darkGlow }), ...(color ? { color } : {}), ...(own ? { own: true } : {}) };
}

export function bindFigure(kit: Kit, source: Pick<Source, "bones" | "inverses">, nets: readonly { net: NetLook; geometry: BufferGeometry }[]): Group {
  const figure = new Group(), skeleton = new Skeleton(source.bones, source.inverses);
  figure.add(source.bones[0]);
  for (const { net, geometry } of nets) {
    const mesh = new SkinnedMesh(geometry, kit.mesh(geometry, net.material).material);
    mesh.name = net.name;
    mesh.userData = extrasOf(net);
    figure.updateMatrixWorld(true);
    mesh.bind(skeleton, mesh.matrixWorld);
    figure.add(net.darkOnly ? kit.part("nur-dunkel", mesh) : mesh);
  }
  return figure;
}

/** Eigener Anker an einem Gelenk, Ort in dessen Maßen. Im Spiel heißt er `anchor:<name>`. */
export type OwnAnchor = { name: string; bone: string; at: V3 };

/** Handflächen, Augenhöhe, Sprechblase, in der Ruhehaltung der Datei. */
export function addAnchors(kit: Kit, bones: readonly Bone[], /** Höhe der Sprechblase in Metern */ bubble: number, own: readonly OwnAnchor[] = []): void {
  const bone = (name: string): Object3D => bones.find((b) => b.name === name)!, at = (name: string) => bone(name).getWorldPosition(new Vector3());
  const hang = (name: string, marker: string, world: Vector3) => { const o = kit.marker("anchor", marker, bone(name).worldToLocal(world.clone()).toArray() as V3); bone(name).add(o); };
  for (const s of ["l", "r"] as const) hang(`hand_${s}`, `griff-${s}`, at(`hand_${s}`).lerp(at(`middle_${s}_0`), 0.8));
  hang("head", "blick", at("eye_l").lerp(at("eye_r"), 0.5).add(new Vector3(0, 0, 0.02)));
  hang("head", "sprechblase", new Vector3(0, bubble, 0));
  for (const a of own) bone(a.bone).add(kit.marker("anchor", a.name, a.at));
}
