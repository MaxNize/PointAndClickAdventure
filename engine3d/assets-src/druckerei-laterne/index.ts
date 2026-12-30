// Laterne an der rechten Wand, das einzige Licht im Versteck: Sie steht auf einem Wandarm, ihre Blechklappe ist zur Kamera hin aufgeschlagen.
// Deshalb fällt das Licht nach links in den Raum, und vorn bleibt es dunkel. Ursprung: Mitte der Unterkante, die Wand liegt bei x = +0,35.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset, type Kit, type V3 } from "../kit/index.ts";
import { LANTERN, lantern } from "../lehrgang-leuchten/lantern.ts";
import { bracket } from "../tore-laterne/bracket.ts";

const SIZE = 1.1, WALL = 0.35;
const SIDE = (LANTERN.top + 0.012) * SIZE, HIGH = 0.262 * SIZE;

/** Blech mit umgeschlagenem Rand und Sicken, gebaut mit dem Scharnier bei x = 0 und Blick nach +Z */
function plate(kit: Kit, wide: number, grip: boolean): BufferGeometry[] {
  const edge = (at: V3, w: number, h: number) => kit.place(kit.bevelBox(w, h, 0.01, { bevel: 0.002, segments: 1, rim: 0 }), { at });
  const flat = kit.place(kit.refine(kit.bevelBox(wide, HIGH, 0.004, { bevel: 0.001, segments: 1, rim: 0 }), 0.05), { at: [wide / 2, HIGH / 2, 0] });
  const rims = [edge([wide / 2, 0.006, 0], wide, 0.012), edge([wide / 2, HIGH - 0.006, 0], wide, 0.012), edge([wide - 0.006, HIGH / 2, 0], 0.012, HIGH)];
  const slats = [0.3, 0.5, 0.7].map((t) => kit.tube([[wide * 0.2, HIGH * t, 0.003], [wide * 0.8, HIGH * t, 0.003]], 0.004, { radial: 6 }));
  if (!grip) return [flat, ...rims];
  const knob = kit.place(kit.lathe([[0, 0], [0.006, 0], [0.006, 0.014], [0.013, 0.02], [0.011, 0.028], [0, 0.03]], { segments: 10, bevel: 0 }), { at: [wide - 0.03, HIGH / 2, -0.002], rotate: [-90, 0, 0] });
  return [flat, ...rims, ...slats, knob];
}
/** Zwei Ösen am Scharnier */
const hinge = (kit: Kit): BufferGeometry[] => [0.2, 0.8].map((t) => kit.place(kit.lathe([[0, -0.022], [0.008, -0.022], [0.008, 0.022], [0, 0.022]], { segments: 10, bevel: 0.001 }), { at: [0, HIGH * t, 0] }));

export default defineAsset({
  id: "druckerei-laterne",
  budget: { triangles: 7500, size: [0.46, 0.82, 0.34], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.12, ground: false, wall: false });
    const { body, flame } = lantern(kit, [0, 0, 0]), sized = kit.group(...body), burning = kit.group(flame);
    for (const g of [sized, burning]) g.scale.setScalar(SIZE);
    flame.userData.glow = 2.6;
    // Rückseite zur Wand fest aus Blech. Die Klappe sitzt an der Kante links vorn und steht 20 Grad vor der Vorderseite.
    const back = plate(kit, SIDE * 1.8, false).map((g) => kit.place(g, { rotate: [0, 90, 0], at: [SIDE, 0, SIDE * 0.9] }));
    const flap = [...plate(kit, SIDE * 1.95, true), ...hinge(kit)].map((g) => kit.place(g, { rotate: [0, -20, 0], at: [-SIDE, 0, SIDE + 0.008] }));
    const tray = kit.place(kit.bevelBox(0.23, 0.014, 0.23, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0, -0.008, 0] });
    const arm = kit.place(bracket(kit, -0.049, WALL + 0.02, 0.26), { rotate: [0, -90, 0], at: [WALL, 0, 0] });
    return kit.group(
      sized, kit.part("flamme", burning), kit.mesh(cast(kit.merge([...back, ...flap]), { wear: 0.7, dirt: 0.45 }), "eisen-matt"), kit.mesh(kit.merge(cast(tray, { wear: 0.6 }), arm), "gusseisen"),
      kit.hotspot("hotspot-laterne", kit.place(kit.bevelBox(0.24, 0.4, 0.24, { bevel: 0 }), { at: [0, 0.2, 0] })),
    );
  },
});
