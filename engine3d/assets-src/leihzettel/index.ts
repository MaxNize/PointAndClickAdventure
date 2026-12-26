// Der Leihzettel von Memoria (K1-R04): kleines Formular mit Kopfzeile, Linien und Stempel. Liegt flach, Ursprung unten in der Mitte.
import { defineAsset } from "../kit/index.ts";
import { text7 } from "../kit/text7.ts";

export default defineAsset({
  id: "leihzettel",
  budget: { triangles: 6000, size: [0.12, 0.004, 0.16], tolerance: 0.25 },
  build(kit) {
    const flat = { rotate: [-90, 0, 0] as [number, number, number] }, line = (z: number, w: number) => kit.place(kit.bevelBox(w, 0.0006, 0.0016, { bevel: 0 }), { at: [(w - 0.096) / 2, 0.0026, z] });
    const paper = kit.place(kit.bevelBox(0.12, 0.0024, 0.16, { bevel: 0.0006, segments: 1, rim: 0 }), { at: [0, 0.0012, 0] });
    const head = kit.place(text7("LEIHZETTEL", { height: 0.0085, depth: 0.0006, weight: 0.16 }), { at: [0, 0.0024, -0.056], ...flat });
    const lines = [line(-0.05, 0.096), line(-0.026, 0.08), line(-0.01, 0.09), line(0.006, 0.05), line(0.054, 0.045)];
    const stamp = kit.place(kit.lathe([[0.0128, 0], [0.0152, 0], [0.0152, 0.0006], [0.0128, 0.0006], [0.0128, 0]], { segments: 28, bevel: 0 }), { at: [0.034, 0.0024, 0.046] });
    return kit.group(kit.mesh(kit.paint(paper, { tone: 0.5 }), "papier"), kit.mesh(kit.merge([head, ...lines]), "gusseisen", { castShadow: false }), kit.mesh(stamp, "samt", { castShadow: false }));
  },
});
