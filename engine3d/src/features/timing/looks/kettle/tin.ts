// Der falsche Löffel (FA-E-64): hell, aus Zinn und mit Zierringen. Platzhalter im Code, bis es ein Asset gibt.
import { LatheGeometry, Mesh, SphereGeometry, Vector2 } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Library } from "../../../../materials/library.ts";

/** Halbmesser über die Höhe (m): schmaler Hals, zwei Zierringe, breiter Griff */
const STEM = [[0, 0.1], [0.011, 0.11], [0.012, 0.3], [0.013, 0.36], [0.022, 0.372], [0.022, 0.384], [0.013, 0.396], [0.014, 0.52], [0.014, 0.6], [0.024, 0.612], [0.024, 0.626], [0.015, 0.64], [0.019, 0.88], [0, 0.89]] as const;
/** So viel leuchtet er selbst: Ohne wäre blankes Zinn im dunklen Saal schwarz. */
const GLOW = 0.4;

export function createTin(library: Library): Mesh {
  const bowl = new SphereGeometry(1, 28, 18).scale(0.056, 0.078, 0.02).translate(0, 0.078, 0), geometry = mergeGeometries([new LatheGeometry(STEM.map(([r, y]) => new Vector2(r, y)), 20), bowl]);
  const mesh = new Mesh(geometry, library.get("leuchten-eisen"));
  mesh.userData.glow = GLOW;
  mesh.castShadow = false; mesh.receiveShadow = true;
  return mesh;
}
