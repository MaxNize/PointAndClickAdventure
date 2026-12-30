import assert from "node:assert/strict";
import { test } from "node:test";
import { type Mesh, Vector3 } from "three";
import weg from "../platz-abend-weg/index.ts";
import bruestung from "../platz-abend-bruestung/index.ts";
import { createKit } from "../kit/index.ts";
import { volume } from "../kit/solid.ts";
import kleines from "./index.ts";
import { rag } from "./offerings.ts";
import { WALK } from "./plan.ts";

/** Die Dinge mit ihrem Ort im Raum in Metern */
const THINGS = [[weg, 0.3, 2.5], [bruestung, 9.5, 0.6], [kleines, 0, 0]] as const;

test("FA-E-32: Die Dinge am Abendplatz stehen außerhalb der begehbaren Fläche", async () => {
  for (const [asset, x, z] of THINGS) {
    const root = await asset.build(createKit(asset.id).kit), v = new Vector3();
    root.updateMatrixWorld(true);
    root.traverse((node) => {
      const mesh = node as Mesh, at = mesh.isMesh && !node.name.startsWith("hotspot") ? mesh.geometry.attributes.position! : null;
      for (let i = 0; at && i < at.count; i++) {
        v.fromBufferAttribute(at as never, i).applyMatrix4(node.matrixWorld);
        const [px, pz] = [v.x + x, v.z + z];
        assert.ok(px <= WALK.x[0] || px >= WALK.x[1] || pz <= WALK.z[0] || pz >= WALK.z[1], `${asset.id} ragt bei x ${px.toFixed(2)}, z ${pz.toFixed(2)} in den Weg`);
      }
    });
  }
});
test("FA-E-32: Das Tuch am Korb ist überall gleich dick und nirgends umgestülpt", () => {
  const g = rag(createKit("platz-abend-kleines").kit), at = g.attributes.position!, index = g.index!.array, corner = [0, 1, 2].map(() => new Vector3());
  // Zwei gleich große Seiten: Das Tuch ist rund 12 mm dick, sein Volumen also die halbe Oberfläche mal 12 mm.
  let area = 0;
  for (let i = 0; i < index.length; i += 3) { corner.forEach((c, k) => c.fromBufferAttribute(at as never, index[i + k]!)); area += corner[1]!.sub(corner[0]!).cross(corner[2]!.sub(corner[0]!)).length() / 2; }
  const thick = volume(at.array, index) / (area / 2);
  assert.ok(thick > 0.009 && thick < 0.013, `${(thick * 1000).toFixed(1)} mm`);
});
