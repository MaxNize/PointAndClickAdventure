// Die Luke der Bibliothek: ein Fenster im Schacht über der Decke, Eisenkreuz, darauf ein Herbstblatt. Beide liegen als Schatten neben
// dem Buch. Der Schacht selbst gehört zur Hülle. Ort und Ziel der Lampe stehen in lights.json.
import { HATCH, ROOM } from "../bibliothek-huelle/measures.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2 } from "../kit/solid.ts";

const { half: H } = HATCH, X = HATCH.x + HATCH.lean[0], Z = HATCH.z + HATCH.lean[1], Y = ROOM.h + HATCH.high - 0.02;
/** Umriss eines Ahornblatts mit Stiel, rund 13 cm */
const LEAF: V2[] = [[0.004, -0.07], [0.006, -0.028], [0.034, -0.036], [0.03, -0.018], [0.062, -0.004], [0.046, 0.008], [0.052, 0.034], [0.026, 0.024], [0.02, 0.04], [0, 0.074], [-0.02, 0.04], [-0.026, 0.024], [-0.052, 0.034], [-0.046, 0.008], [-0.062, -0.004], [-0.03, -0.018], [-0.034, -0.036], [-0.006, -0.028], [-0.004, -0.07]];

export default defineAsset({
  id: "bibliothek-oberlicht",
  budget: { triangles: 1000, size: [0.76, 0.12, 0.76], tolerance: 0.3 },
  build(kit) {
    const pane = kit.mesh(kit.place(kit.bevelBox(2 * H + 0.04, 0.01, 2 * H + 0.04, { bevel: 0, rim: 0 }), { at: [X, Y + 0.03, Z] }), "leuchten-eis", { castShadow: false });
    pane.userData.glow = 2.2;
    const bar = (w: number, d: number, x: number, z: number) => kit.place(kit.bevelBox(w, 0.05, d, { bevel: 0.004, rim: 0 }), { at: [X + x, Y, Z + z] });
    const frame = kit.merge(...[-1, 1].flatMap((s) => [bar(0.06, 0.76, s * 0.34, 0), bar(0.76, 0.06, 0, s * 0.34)]), bar(0.03, 0.64, 0, 0), bar(0.64, 0.03, 0, 0));
    const leaf = kit.place(kit.extrude(LEAF, { depth: 0.002, bevel: 0, rim: 0 }), { at: [X + 0.17, Y + 0.02, Z + 0.15], rotate: [90, 0, 34], scale: 1.25 });
    return kit.group(pane, kit.mesh(frame, "gusseisen"), kit.mesh(leaf, "leder"));
  },
});
