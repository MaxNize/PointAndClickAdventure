// Reihenfolge der undurchsichtigen Netze im Hauptpass. three sortiert nach dem Ursprung des Netzes, der bei Hüllen und
// zusammengefassten Möbeln irgendwo liegt. Wer zuerst da ist, verdeckt den Rest, und verdeckte Bildpunkte kosten kein Licht.
// Hier zählt der FERNSTE Punkt des Kastens: Kleines im Vordergrund kommt zuerst, Boden und Wände, die sich durch den ganzen
// Raum ziehen, zuletzt. Gemessen (Bildpunkte je sichtbarem Bildpunkt): Werkstatt 1,53 → 1,30, Rotunde 1,41 → 1,15,
// Maschinenraum 1,38 → 1,19. Nach dem nächsten Punkt sortiert wird es schlechter (bis 2,46), weil die Hülle die Kamera umschließt.
import { Vector3, type Camera, type InstancedMesh, type Material, type Mesh, type SkinnedMesh, type WebGPURenderer } from "three/webgpu";

type Item = { id: number | null; object: unknown; groupOrder: number | null; renderOrder: number | null; z: number | null; material: Material | null };

const eye = new Vector3(), ahead = new Vector3(), middle = new Vector3(), half = new Vector3();

/** Weitester Abstand des Kastens entlang der Blickrichtung, in Metern. Ohne festen Kasten (Figuren) der Ursprung. */
export function farthest(mesh: Mesh): number {
  const { geometry, matrixWorld } = mesh, many = mesh as unknown as InstancedMesh;
  if ((mesh as SkinnedMesh).isSkinnedMesh || !geometry?.attributes.position) return middle.setFromMatrixPosition(matrixWorld).sub(eye).dot(ahead);
  if (many.isInstancedMesh ? !many.boundingBox : !geometry.boundingBox) (many.isInstancedMesh ? many : geometry).computeBoundingBox();
  const box = (many.isInstancedMesh ? many.boundingBox : geometry.boundingBox)!, e = matrixWorld.elements;
  if (box.isEmpty()) return 0;
  box.getCenter(middle).applyMatrix4(matrixWorld);
  box.getSize(half).multiplyScalar(0.5);
  const along = (i: number) => Math.abs(e[i]! * ahead.x + e[i + 1]! * ahead.y + e[i + 2]! * ahead.z);
  return middle.sub(eye).dot(ahead) + along(0) * half.x + along(4) * half.y + along(8) * half.z;
}

/** Hängt die Reihenfolge an den Renderer. `begin` vor jedem Bild aufrufen. */
export function sortOpaque(renderer: Pick<WebGPURenderer, "setOpaqueSort">, camera: Camera): { begin(): void; compare(a: Item, b: Item): number } {
  const known = new Map<unknown, number>();
  const reach = (item: Item) => {
    let far = known.get(item.object);
    if (far === undefined) known.set(item.object, (far = farthest(item.object as Mesh)));
    return far;
  };
  const compare = (a: Item, b: Item) => (a.groupOrder ?? 0) - (b.groupOrder ?? 0) || (a.renderOrder ?? 0) - (b.renderOrder ?? 0) || reach(a) - reach(b) || (a.id ?? 0) - (b.id ?? 0);
  renderer.setOpaqueSort(compare as never);
  return {
    compare,
    begin() {
      known.clear();
      eye.setFromMatrixPosition(camera.matrixWorld);
      ahead.set(0, 0, -1).transformDirection(camera.matrixWorld);
    },
  };
}
