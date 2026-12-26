// Der Prüfungspreis (K1-R05): silberne Medaille, Rückseite mit dem Namen der Siegerin nach oben. Liegt flach, Ursprung unten in der Mitte.
// Der Name steht aufrecht für den, der Vita gegenübersteht: So liest ihn die Kamera.
import { defineAsset } from "../kit/index.ts";
import { text7 } from "../kit/text7.ts";

export default defineAsset({
  id: "pruefungspreis",
  budget: { triangles: 6000, size: [0.09, 0.012, 0.106], tolerance: 0.25 },
  build(kit) {
    const disc = kit.lathe([[0, 0], [0.042, 0], [0.045, 0.002], [0.045, 0.007], [0.043, 0.009], [0.039, 0.009], [0.037, 0.0065], [0, 0.0065]], { segments: 48, bevel: 0.0004 });
    const eye = kit.place(kit.lathe([[0.005, 0], [0.008, 0], [0.008, 0.003], [0.005, 0.003], [0.005, 0]], { segments: 20, bevel: 0 }), { at: [0, 0.003, 0.051] });
    const name = kit.place(text7("Vita", { height: 0.021, depth: 0.0016, weight: 0.17 }), { at: [0, 0.0062, -0.0105], rotate: [-90, 0, 180] });
    return kit.group(kit.mesh(kit.paint(kit.merge([disc, eye]), { tone: 0.6, wear: 0.5 }), "eisen-matt"), kit.mesh(name, "gusseisen", { castShadow: false }));
  },
});
