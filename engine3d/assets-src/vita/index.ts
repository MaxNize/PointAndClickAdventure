// Vita, spielbar und als Gast. Form, Gesicht, Hände, Gewichte und Bewegungen stammen aus der Vorlage (quelle/HERKUNFT.md), hier
// nur vereinfacht und in unseren Vertrag übersetzt. Anleitung: docs/figuren-bauen.md, „Figur aus einer fertigen GLB“.
import { Group, SkinnedMesh, Skeleton, Vector3, type AnimationClip, type Bone } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { demoClips } from "./clips.ts";
import { buildModel } from "./model.ts";
import { BUDGET } from "./parts.ts";
import { readSource } from "./source.ts";

let clips: AnimationClip[] = [];

export default defineAsset({
  id: "vita",
  budget: { triangles: BUDGET, size: [0.52, 1.616, 0.43] },
  async build(kit) {
    kit.ambient(false); // steht schon in A, gerechnet gegen das volle Modell
    const source = await readSource(), { nets } = await buildModel(source), figure = new Group(), skeleton = new Skeleton(source.bones, source.inverses), bone = (name: string): Bone => source.bones.find((b) => b.name === name)!;
    clips = demoClips(source);
    figure.add(source.bones[0]);
    for (const { net, geometry } of nets) {
      const mesh = new SkinnedMesh(geometry, kit.mesh(geometry, net.material).material);
      mesh.name = net.name;
      mesh.userData = { dark: net.dark, ...(net.glow === undefined ? {} : { glow: net.glow }), ...(net.castShadow === false ? { castShadow: false } : {}) };
      figure.updateMatrixWorld(true);
      mesh.bind(skeleton, mesh.matrixWorld);
      figure.add(net.darkOnly ? kit.part("nur-dunkel", mesh) : mesh);
    }
    // Anker wie bei Lio: Handfläche, Augenhöhe, Sprechblase. Lage aus den Gelenken der Vorlage, in der Haltung der Datei.
    const at = (name: string) => bone(name).getWorldPosition(new Vector3());
    const hang = (name: string, marker: string, world: Vector3) => { const o = kit.marker("anchor", marker, bone(name).worldToLocal(world.clone()).toArray() as V3); bone(name).add(o); };
    for (const s of ["l", "r"] as const) hang(`hand_${s}`, `griff-${s}`, at(`hand_${s}`).lerp(at(`middle_${s}_0`), 0.8));
    hang("head", "blick", at("eye_l").lerp(at("eye_r"), 0.5).add(new Vector3(0, 0, 0.02)));
    hang("head", "sprechblase", new Vector3(0, 1.7, 0));
    return figure;
  },
  clips: () => clips,
});
