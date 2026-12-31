// Fassung eines Materials zum Ausblenden (src/features/director/fade.ts): lässt einen Teil ihrer Bildpunkte weg. Gerastert statt
// durchsichtig, so bleibt es ein Programm je Material. Wie viel bleibt, steht am Netz: `mesh.userData.shown`, 1 = alles.
import type { Material, NodeMaterial, Object3D } from "three/webgpu";
import { float, fract, screenCoordinate, uniform, vec2 } from "three/tsl";
import { readsMesh } from "./meshValue.ts";

/** Kopie, das Original bleibt unberührt. */
export function screened(material: Material): NodeMaterial {
  const copy = material.clone() as NodeMaterial, shown = readsMesh(uniform(1).onObjectUpdate(({ object }: { object: Object3D | null }) => (object?.userData.shown as number | undefined) ?? 1), "shown");
  const noise = fract(float(52.9829189).mul(fract(screenCoordinate.xy.dot(vec2(0.06711056, 0.00583715)))));
  copy.maskNode = noise.lessThan(shown as never) as never;
  return copy;
}
