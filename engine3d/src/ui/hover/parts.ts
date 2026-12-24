// Welche sichtbaren Teile gehören zu einem Klickkörper? Er ist unsichtbar und vom Modell getrennt: Der Hebel im Pult hat
// einen eigenen Körper, das Pult ist womöglich ein einziges Mesh. Deshalb zählt, was räumlich im Körper liegt, und der
// Rest wird beim Zeichnen am Kasten abgeschnitten (render/highlight.ts, `clip`).
import { Box3, type Mesh, type Object3D } from "three";
import type { HighlightTarget } from "../../render/highlight.ts";

/** Sichtbare Meshes unter `root`, ohne Klickkörper und Beschriftung des Graukastens */
export function visibleMeshes(root: Object3D): Mesh[] {
  const out: Mesh[] = [];
  root.traverse((o) => { if ((o as Mesh).isMesh && o.userData.target === undefined && o.name !== "beschriftung") out.push(o as Mesh); });
  return out;
}

const firstMesh = (o: Object3D) => { let found: Mesh | undefined; o.traverse((c) => { if (!found && (c as Mesh).isMesh) found = c as Mesh; }); return found; };

/** `asset`: das Modell, in dem der Klickkörper steckt. Liegt davon nichts im Körper, gilt `room`, der ganze Raum. */
export function hotspotParts(body: Object3D, asset: Object3D, room: Object3D): HighlightTarget {
  const clip = firstMesh(body);
  if (!clip) return { meshes: visibleMeshes(asset) };
  body.updateWorldMatrix(true, true);
  const area = new Box3().setFromObject(clip), box = new Box3();
  const touching = (root: Object3D) => visibleMeshes(root).filter((m) => { m.updateWorldMatrix(true, false); return box.setFromObject(m).intersectsBox(area); });
  const own = touching(asset);
  return { meshes: own.length ? own : touching(room), clip };
}
