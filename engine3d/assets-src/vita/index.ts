// Vita, spielbar und als Gast. Form, Gesicht, Hände, Gewichte und Bewegungen stammen aus der Vorlage (quelle/HERKUNFT.md), hier
// nur vereinfacht und in unseren Vertrag übersetzt. Anleitung: docs/figuren-bauen.md, „Vita“.
import type { AnimationClip } from "three";
import { defineAsset } from "../kit/index.ts";
import { addAnchors, bindFigure } from "../kit/import/bind.ts";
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
    const source = await readSource(), { nets } = await buildModel(source);
    clips = demoClips(source); // vor dem Binden, solange das Skelett noch an seiner Datei hängt
    const figure = bindFigure(kit, source, nets);
    addAnchors(kit, source.bones, 1.7);
    return figure;
  },
  clips: () => clips,
});
