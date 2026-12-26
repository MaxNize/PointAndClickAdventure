// Feinere Muster für kleine Gegenstände, die man groß vor die Kamera holt: Narben im Leder und Fasern im Papier haben überall dieselbe
// Größe in Metern, auf einem Buch in der Hand wirken sie wie Beulen. Kein Eintrag im Kit, sondern zum Importieren.
import type { Group, Mesh } from "three";
import type { Kit } from "./types.ts";

/** Knoten `pivot:<name>`, in dem die Muster um `by` kleiner sind. Das Netz ist um `by` größer gespeichert, der Knoten macht es wieder klein, Maße bleiben gleich. */
export function finer(kit: Kit, name: string, by: number, ...meshes: Mesh[]): Group {
  for (const { geometry } of meshes) geometry.scale(by, by, by);
  const node = kit.pivot(name, [0, 0, 0], ...meshes);
  node.scale.setScalar(1 / by);
  return node;
}
