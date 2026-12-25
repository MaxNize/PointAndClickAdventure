// Klärwasser auf dem Prüfungstisch (P-R01): runde, offene Flasche mit grünem Inhalt. Der Korken liegt daneben auf dem Tisch.
import type { V2, V3 } from "../kit/index.ts";
import { defineAsset } from "../kit/index.ts";
import { flask } from "./gefaess.ts";

const LINE: V2[] = [[0.05, 0], [0.062, 0.004], [0.081, 0.026], [0.0935, 0.062], [0.095, 0.098], [0.086, 0.136], [0.066, 0.168], [0.041, 0.191], [0.028, 0.21], [0.0245, 0.235], [0.024, 0.29], [0.0245, 0.33]];

export default defineAsset({
  id: "klaerwasser",
  budget: { triangles: 21000, size: [0.2, 0.36, 0.2], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.05, dirt: 0, wall: false });
    // Messingband am Halsansatz, daran an einem Ring ein Schildchen mit dem Zeichen für Wasser (Dreieck, Spitze unten)
    const band = kit.lathe([[0.0265, 0.214], [0.0305, 0.214], [0.0315, 0.217], [0.0295, 0.224], [0.0315, 0.231], [0.0305, 0.234], [0.0262, 0.234]], { segments: 40, bevel: 0, crease: 40 });
    const loop = kit.tube(kit.circle(0.006, 16).map(([a, b]): V3 => [a, 0.2175 + b, 0.0335]), 0.0011, { radial: 6, closed: true });
    const tag = kit.place(kit.lathe([[0, -0.001], [0.0125, -0.001], [0.0135, 0], [0.0125, 0.001], [0, 0.001]], { segments: 30, bevel: 0 }), { rotate: [90, 0, 0] });
    const wave = kit.tube([[-0.007, 0.0045, 0.0012], [0.007, 0.0045, 0.0012], [0, -0.0075, 0.0012]] as V3[], 0.0008, { radial: 6, closed: true });
    const plate = kit.place(kit.merge(tag, wave), { at: [0, 0.2, 0.0445], rotate: [-38, 0, 4] });
    const brass = [band, loop, plate].map((g) => kit.mesh(kit.paintWear(kit.paint(g, { dirt: 0.45, tone: -0.1 }), { amount: 0.7, radius: 0.003, dirt: 0.5 }), "messing"));
    return flask(kit, "klaerwasser", { line: LINE, neck: 0.0245, top: 0.345, brim: 0.3, inside: "leuchten-gruen", extras: brass });
  },
});
