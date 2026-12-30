// Gründerbüste an der Rückwand der Halle: schlanker Sockel mit Schild, darauf der Kopf „so groß wie ein Brot“. Er sieht genau zur Kellertür
// (`part:halle-bueste-gerade`) oder, wenn jemand ihn verrückt hat, zur Treppe (`part:halle-bueste-schief`). Ursprung: Mitte der Standfläche.
import type { Group } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { plinth } from "../kit/statue.ts";
import type { Kit } from "../kit/types.ts";
import { BUST, founder } from "./kopf.ts";

export const PLINTH = { w: 0.42, h: 1.5, d: 0.42 } as const;
/** Wohin er schaut, in Grad um die Hochachse, 0 = zur Kamera. Verrückt steht er auch nicht mehr in der Mitte. */
export const LOOKS = { gerade: { to: -79, at: [0, PLINTH.h, 0] }, schief: { to: 32, at: [0.026, PLINTH.h, 0.022] } } as const satisfies Record<string, { to: number; at: V3 }>;

const box = (kit: Kit, w: number, h: number, d: number, y: number) => kit.place(kit.bevelBox(w, h, d, { bevel: 0 }), { at: [0, y, 0] });

export default defineAsset({
  id: "halle-bueste",
  budget: { triangles: 21000, size: [0.42, 1.895, 0.42], tolerance: 0.04 },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.16, dirt: 0.12, wall: false });
    // Heller als der Sockel, damit er vor der Wand steht
    const stone = kit.merge(...founder(kit).map((g) => kit.paint(kit.paintWear(g, { amount: 0.4 }), { tone: 0.3, dirt: 0.95 })));
    const stand = (name: keyof typeof LOOKS): Group => kit.part(`halle-bueste-${name}`, kit.mesh(kit.place(stone, { at: LOOKS[name].at, rotate: [0, LOOKS[name].to - BUST.turn, 0] }), "stein"));
    return kit.group(
      ...plinth(kit, { size: [PLINTH.w, PLINTH.h, PLINTH.d], label: ["GRÜNDER"], letter: 0.032, plate: "stahl-blank", lime: 0.85 }),
      stand("gerade"), stand("schief"),
      kit.hotspot("hotspot-bueste", kit.merge(box(kit, 0.6, 1.5, 0.6, 0.75), box(kit, 0.32, 0.4, 0.32, 1.7))),
    );
  },
});
