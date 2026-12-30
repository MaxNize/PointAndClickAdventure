// Gläser auf dem untersten Boden des Regals, die Schilder zur Wand gedreht. Zwei stehen schräg, dort sieht man den Rand der Zeilen.
// Ursprung: auf dem Boden vor der Mitte des Regals (z = 0,425 m), Höhen aus `kellerraum-regal/shelf.ts`.
import { defineAsset } from "../kit/index.ts";
import { label, put, stack } from "../kit/stores.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";
import { type Shape, vessel } from "../laborregal-links/glass.ts";
import { LEVELS } from "../kellerraum-regal/shelf.ts";
import type { MaterialName } from "../../src/materials/names.ts";

/** Größter Radius je Form auf Höhe des Schilds, Anteil der Höhe */
const WIDE = { bauch: 0.387, flasche: 0.2155 } as const;
/** Ort, Form, Höhe, Drehung (180: Schild zur Wand), Inhalt */
export const ROW: readonly (readonly [x: number, z: number, shape: Extract<Shape, "bauch" | "flasche">, h: number, turn: number, fill: number, inside?: MaterialName])[] = [
  [-0.6, -0.045, "bauch", 0.255, 172, 0.34, "gummi"], [-0.4, -0.06, "bauch", 0.24, 186, 0.22, "gummi"], [-0.235, -0.02, "flasche", 0.285, 178, 0], [-0.07, -0.055, "bauch", 0.25, 70, 0.4, "gummi"],
  [0.13, -0.05, "bauch", 0.235, 190, 0.16, "gummi"], [0.295, -0.03, "flasche", 0.27, 175, 0.42, "gummi"], [0.45, -0.055, "bauch", 0.255, 181, 0], [0.645, -0.05, "bauch", 0.23, 286, 0.28, "gummi"],
];

/** Von hinten ist ein Schild leer. Zeilen bekommen nur die beiden, deren Schrift man von der Seite sieht. */
const slanted = (turn: number): boolean => Math.cos((turn * Math.PI) / 180) > -0.5;

export default defineAsset({
  id: "kellerraum-glaeser",
  budget: { triangles: 14000, size: [1.42, 0.3, 0.2], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.1, growth: 0.03, ground: false, wall: false });
    const goods = ROW.map(([x, z, shape, h, turn, fill, inside]) => put(kit, stack(vessel(kit, { shape, h, fill, inside, dust: 0.35 }), label(kit, { y: h * 0.33, w: h * WIDE[shape] * 1.15, h: h * 0.2, rows: slanted(turn) ? 4 : 0, tone: 0.1 }, h * WIDE[shape] + 0.0008)), { at: [x, LEVELS[0] - 0.003, z], rotate: [0, turn, 0] }));
    return kit.group(...laid(kit, stack(...goods)), kit.hotspot("hotspot-glaeser", kit.place(kit.bevelBox(1.44, 0.32, 0.16, { bevel: 0 }), { at: [0, 0.41, 0.03] })));
  },
});
