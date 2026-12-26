// Deckenbalken im Magazin mit eisernen Haken, an denen einmal Bücherkisten hingen. Vitas Stein wirft sie groß an die Decke, mit jedem
// Schritt wandern sie mit. Maße in Metern, Ursprung ist die Ecke des Raums.
import { defineAsset } from "../kit/index.ts";

const WIDTH = 12, TOP = 4.2, ROWS = [0.7, 2.4, 4.3, 6.1], HOOKS = [1.9, 4, 8, 10.1];

export default defineAsset({
  id: "magazin-balken",
  budget: { triangles: 1200, size: [12, 0.85, 5.62], tolerance: 0.1 },
  build(kit) {
    const beam = (z: number) => kit.place(kit.bevelBox(WIDTH, 0.22, 0.2, { bevel: 0, rim: 0 }), { at: [WIDTH / 2, TOP - 0.11, z] });
    const hook = (x: number, z: number) => kit.tube([[x, TOP - 0.2, z], [x, TOP - 0.62, z], [x + 0.05, TOP - 0.78, z], [x + 0.13, TOP - 0.76, z], [x + 0.15, TOP - 0.66, z]], 0.014, { radial: 5 });
    return kit.group(kit.mesh(kit.merge(...ROWS.map(beam)), "holz-dunkel"), kit.mesh(kit.merge(...HOOKS.map((x) => hook(x, ROWS[2]!))), "gusseisen"));
  },
});
