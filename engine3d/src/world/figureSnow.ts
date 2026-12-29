// Schnee auf einer Figur: welche ihrer Netze ihn tragen und wie viel. Wer keinen hat, behält sein gewöhnliches Material.
import { Matrix4, Vector2, Vector3, type Bone, type Material, type Mesh, type Object3D, type SkinnedMesh } from "three/webgpu";
import type { Library } from "../materials/library.ts";
import { addSnowBed } from "../materials/snowBed.ts";
import { isSnowy, type SnowData, type SnowyName } from "../materials/settled.ts";

export type FigureSnow = { readonly amount: number; /** 0 keiner bis 1 überall, wo er liegen kann. Ab dem ersten Mal über 0 bleibt das Programm mit Schnee, bis `clear`. */ set(amount: number): void; /** Zurück auf das gewöhnliche Material, etwa beim Wechsel in einen Raum ohne Schnee */ clear(): void };

/** Gestalt, die bei Fremden an der Stelle von Leuchtendem steht (acquaintance.ts). Dort liegt nie Schnee. */
const VEIL = /-fremd$/;

/** Von der Mitte des Oberarms aufwärts, in Bindehaltung: Von Unterarmen, Händen und Rock fällt er beim Bewegen ab. */
function fromOf(mesh: Mesh): Vector2 | undefined {
  const { skeleton } = mesh as SkinnedMesh, joint = (name: string) => { const i = skeleton?.bones.findIndex((b: Bone) => b.name === name) ?? -1; return i < 0 ? undefined : new Vector3().setFromMatrixPosition(new Matrix4().copy(skeleton.boneInverses[i]!).invert()).y; };
  const elbow = joint("forearm_l"), arm = joint("upperarm_l");
  return elbow === undefined || arm === undefined ? undefined : new Vector2(elbow + (arm - elbow) * 0.4, elbow + (arm - elbow) * 0.75);
}

/** Nach `stage.prepare` aufrufen, erst dann tragen die Netze ihre Oberflächen. `library` ist dieselbe wie dort. */
export function createFigureSnow(root: Object3D, library: Library): FigureSnow {
  const worn: { mesh: Mesh; name: SnowyName; plain: Material; from: Vector2 | undefined }[] = [];
  root.traverse((o) => {
    const mesh = o as Mesh, material = mesh.material as Material | undefined;
    if (mesh.isMesh && material && isSnowy(material.name) && !VEIL.test(mesh.name)) worn.push({ mesh, name: material.name, plain: material, from: fromOf(mesh) });
  });
  let amount = 0;
  return {
    get amount() { return amount; },
    set(next) {
      amount = Math.min(1, Math.max(0, next));
      for (const { mesh, name, from } of worn) { Object.assign(mesh.userData, { snow: amount, ...(from ? { snowFrom: from } : {}) } satisfies SnowData); if (amount > 0) { if (name !== "figur-haar") addSnowBed(mesh.geometry); mesh.material = library.settled(name); } }
    },
    clear() {
      amount = 0;
      for (const { mesh, plain } of worn) { delete mesh.userData.snow; delete mesh.userData.snowFrom; mesh.material = plain; }
    },
  };
}
