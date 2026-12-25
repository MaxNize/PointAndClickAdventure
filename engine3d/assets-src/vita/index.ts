// Vita, spielbar und als Gast. Skelett, Maße, Gesicht und Bewegungen stammen aus der Vorlage (quelle/HERKUNFT.md). Neu sind Haar,
// Hände, Rock, Falten und Nähte, je Stofffamilie ein Netz und die Zusatzdaten für den Stoff. Wie fein sie gebaut wird, steht in
// detail.ts. Die feine Fassung ist ein eigenes Asset (../vita-fein/index.ts). Anleitung: docs/figuren-neuer-stil.md.
import type { AnimationClip } from "three";
import { defineAsset } from "../kit/index.ts";
import { addData, clearGlass } from "../kit/figur/data.ts";
import { fineOf, type Detail } from "../kit/figur/limits.ts";
import { assemble } from "../kit/import/assemble.ts";
import { addAnchors, bindFigure } from "../kit/import/bind.ts";
import { occlusion } from "../kit/import/occlusion.ts";
import { allClips } from "./clips.ts";
import { UNSHADED } from "./parts.ts";
import { readSource } from "./source.ts";
import { DENSITY } from "./detail.ts";
import { shapeVita } from "./shape.ts";
import { addBelt } from "./belt.ts";
import { FLASK_BEND, splitGlass } from "./glass.ts";
import { smileClips, withSmile } from "../kit/figur/smile.ts";
import { wearOf } from "../kit/figur/seams.ts";

/** Stofffamilie je Netz (world3d/figurenlook/stoffe.json) */
const FABRICS: Readonly<Record<string, string>> = { gesicht: "haut", haut: "haut", haar: "haar", "stoff-dunkel": "tuch", strumpf: "strumpf", "stoff-hell": "bluse", "leder-dunkel": "leder", "leder-hell": "leder", schleppe: "schleier", metall: "metall", stein: "stein" };

/** In diesen Clips lächelt sie mit den Augen */
const SMILES = ["winken", "jubeln", "klatschen"];

let clips: AnimationClip[] = [];
export const vita = (detail: Detail) => defineAsset({
  id: detail === "fein" ? fineOf("vita") : "vita",
  budget: { triangles: DENSITY[detail].triangles, size: [0.52, 1.616, 0.43] },
  async build(kit) {
    kit.ambient(false);
    const original = withSmile(await readSource()), { source, nets } = await shapeVita(original, detail), shade = occlusion(source, UNSHADED);
    const made = nets.flatMap((n) => splitGlass(n, original.bones)).map(({ net, slims }) => {
      const geometry = assemble(net, slims, shade);
      const worn = /^(leder|metall|stoff-dunkel)/.test(net.name);
      addData(geometry, slims, worn ? (part, at) => wearOf(part, at / 8) : undefined);
      if (net.material === "glas") clearGlass(geometry);
      return { net, geometry };
    });
    clips = smileClips(allClips(original), original, SMILES);
    const figure = bindFigure(kit, original, made);
    figure.traverse((o) => { const stoff = FABRICS[o.name]; if (stoff) o.userData.stoff = stoff; if (o.name === "glas") o.userData.refract = FLASK_BEND; });
    addAnchors(kit, original.bones, 1.7);
    addBelt(kit, original.bones);
    return figure;
  },
  clips: () => clips,
});
export default vita("normal");
