// Riegel am Mittelpfosten des Fensters vor der Zimmertür (Kapitel 3): eine Stange in drei Führungen, die ein Griff in die Querhölzer schiebt.
// Ursprung wie `fenster-hoch-4`: Mitte der Fensterunterkante, der Pfosten steht bei PLANE in der Laibung. `pivot:riegel-griff` dreht beim Öffnen.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { GRID } from "../fenster-hoch-1/panes.ts";
import { PLANE } from "../korridor-huelle/measures.ts";

/** Vorderseite des Pfostens und Höhe des Griffs über der Unterkante */
export const FACE = PLANE + 0.036, GRIP = 0.86;
const worn = (kit: Kit, g: BufferGeometry, wear = 0.6) => kit.paint(kit.paintWear(g, { amount: wear }), { tone: 0.1, dirt: 0.2 });

/** Führung: ein Bügel über der Stange, links und rechts angeschraubt */
const guide = (kit: Kit, y: number): BufferGeometry[] => [
  kit.place(kit.bevelBox(0.05, 0.03, 0.004, { bevel: 0.001, segments: 1, rim: 0 }), { at: [0, y, FACE + 0.002] }), kit.place(kit.bevelBox(0.024, 0.022, 0.02, { bevel: 0.003, segments: 1, rim: 0 }), { at: [0, y, FACE + 0.013] }),
  kit.rivets([-1, 1].map((s): V3 => [s * 0.0185, y, FACE + 0.004]), { radius: 0.0038, segments: 8 }),
];

export default defineAsset({
  id: "korridor-riegel",
  budget: { triangles: 4000, size: [0.05, 0.83, 0.053], tolerance: 0.01 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.03, ground: false, wall: false });
    const [low, high] = [GRID.wing[0] - 0.01, GRID.wing[1] + 0.03], rod = kit.tube([[0, low, FACE + 0.013], [0, (low + high) / 2, FACE + 0.013], [0, high, FACE + 0.013]], 0.0062, { radial: 10, bend: 0 });
    const plate = kit.place(kit.extrude([[-0.021, -0.07], [0, -0.092], [0.021, -0.07], [0.021, 0.07], [0, 0.092], [-0.021, 0.07]], { depth: 0.006, bevel: 0.0016, segments: 1, rim: 0 }), { at: [0, GRIP, FACE] });
    const hub = kit.place(kit.lathe([[0, 0], [0.019, 0], [0.019, 0.008], [0.013, 0.014], [0.012, 0.03], [0, 0.032]], { segments: 18 }), { rotate: [90, 0, 0] });
    // Der Griff zeigt nach unten und ist unten blank von vielen Händen
    const lever = kit.tube([[0, 0.002, 0.024], [0.002, -0.03, 0.03], [0.004, -0.075, 0.031], [0.002, -0.104, 0.034]], 0.0072, { bend: 0.02, radial: 9 }), ball = kit.place(kit.lathe([[0, -0.013], [0.009, -0.009], [0.0125, 0], [0.009, 0.009], [0, 0.013]], { segments: 14 }), { at: [0.002, -0.112, 0.034] });
    return kit.group(
      kit.part("korridor-riegel",
        kit.mesh(worn(kit, plate, 0.4), "messing"), kit.mesh(kit.merge(...[low + 0.05, GRIP - 0.19, GRIP + 0.2, high - 0.05].flatMap((y) => guide(kit, y)), kit.rivets([[0, GRIP - 0.066, FACE + 0.006], [0, GRIP + 0.066, FACE + 0.006]], { radius: 0.0042, segments: 8, style: "slot" })), "messing"),
        kit.mesh(kit.paint(rod, { wear: 0.4 }), "eisen-matt"), kit.pivot("riegel-griff", [0, GRIP, FACE + 0.006], kit.mesh(worn(kit, kit.merge(hub, lever, ball), 0.8), "messing"))),
      kit.hotspot("hotspot-fenster", kit.place(kit.bevelBox(0.96, 0.98, 0.08, { bevel: 0 }), { at: [0, 0.9, PLANE + 0.1] })),
    );
  },
});
