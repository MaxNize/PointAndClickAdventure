// Das hohe Fenster hinter der Bühne im Festsaal, noch ein Platzhalter: ein Spitzbogen aus kühlem Abendlicht mit dunklen Sprossen.
// Die warmen Lampen laufen darauf zu. Ursprung an der Wand auf dem Boden, unter der Mitte des Fensters.
import type { V2 } from "../kit/index.ts";
import { defineAsset } from "../kit/index.ts";

const HALF = 1.35, LOW = 1.5, SPRING = 3.7, TOP = 5.7;
/** Rechte Hälfte des Bogens von unten bis zur Spitze */
const side: V2[] = [[HALF, LOW], [HALF, SPRING], ...Array.from({ length: 9 }, (_, i): V2 => { const t = (i + 1) / 9; return [HALF * (1 - t ** 1.9), SPRING + (TOP - SPRING) * Math.sin((t * Math.PI) / 2)]; })];

export default defineAsset({
  id: "festsaal-fenster",
  budget: { triangles: 2000, size: [2.94, 4.37, 0.12], tolerance: 0.05 },
  build(kit) {
    const ring: V2[] = [...side, ...side.slice(0, -1).reverse().map(([x, y]): V2 => [-x, y])];
    const pane = kit.mesh(kit.extrude(ring, { depth: 0.02, bevel: 0 }), "leuchten-eis", { castShadow: false });
    pane.userData.glow = 0.11;
    pane.position.z = 0.02;
    const bar = (w: number, h: number, x: number, y: number) => kit.place(kit.bevelBox(w, h, 0.07, { bevel: 0, rim: 0 }), { at: [x, y, 0.07] });
    const edge = kit.tube([...ring, ring[0]!].map(([x, y]): [number, number, number] => [x, y, 0.06]), 0.07, { radial: 6 });
    const bars = [-0.45, 0.45].map((x) => bar(0.06, SPRING + 1.86 - LOW, x, (SPRING + 1.86 + LOW) / 2)), rows = [2.2, 2.95, SPRING].map((y) => bar(2 * HALF, 0.05, 0, y));
    return kit.group(pane, kit.mesh(kit.merge(edge, ...bars, ...rows, bar(2 * HALF + 0.24, 0.12, 0, LOW - 0.04)), "gusseisen", { castShadow: false }));
  },
});
