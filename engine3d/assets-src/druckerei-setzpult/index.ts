// Setzpult: Schubschrank mit schräger Platte, darauf der offene Setzkasten voller Bleilettern und ein Winkelhaken mit angefangener Zeile.
// Ursprung: Mitte am Boden. Gebaut mit der Vorderseite nach +Z, gedreht schaut es nach −X in den Raum, die rechte Seite zur Kamera.
import { defineAsset } from "../kit/index.ts";
import { put, shelve, stack } from "../kit/stores.ts";
import { stick, typeCase } from "./kasten.ts";
import { onSlope, pult, top } from "./pult.ts";

export default defineAsset({
  id: "druckerei-setzpult",
  budget: { triangles: 21000, size: [0.65, 1.07, 1.32] },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.06, ground: true, wall: false });
    const all = stack(pult(kit), top(kit), onSlope(kit, typeCase(kit), [0, 0.026, 0.058]), onSlope(kit, stick(kit), [0.3, 0.074, 0.13], 9));
    return kit.group(...shelve(kit, put(kit, all, { rotate: [0, -90, 0] })));
  },
});
