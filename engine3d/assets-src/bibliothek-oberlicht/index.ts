// Das einzige Oberlicht der Bibliothek: eine kleine Luke in der Decke, aus der der Strahl auf Fabulas Pult fällt. `emit:staub` sitzt
// mitten im Strahl. Ort und Ziel der Lampe stehen in lights.json.
import { defineAsset } from "../kit/index.ts";

/** Mitte der Luke und Deckenhöhe in Metern */
const X = 3.1, Y = 4.98, Z = 1.1, HALF = 0.32;

export default defineAsset({
  id: "bibliothek-oberlicht",
  budget: { triangles: 400, size: [0.8, 0.12, 0.8], tolerance: 0.3 },
  build(kit) {
    const pane = kit.mesh(kit.place(kit.bevelBox(2 * HALF, 0.02, 2 * HALF, { bevel: 0, rim: 0 }), { at: [X, Y, Z] }), "leuchten-gold", { castShadow: false });
    pane.userData.glow = 1.8;
    const bar = (w: number, d: number, x: number, z: number) => kit.place(kit.bevelBox(w, 0.1, d, { bevel: 0, rim: 0 }), { at: [X + x, Y - 0.05, Z + z] });
    const frame = kit.merge(...[-1, 1].flatMap((s) => [bar(0.07, 0.78, s * 0.355, 0), bar(0.78, 0.07, 0, s * 0.355)]), bar(0.025, 0.64, 0, 0), bar(0.64, 0.025, 0, 0));
    return kit.group(pane, kit.mesh(frame, "gusseisen", { castShadow: false }), kit.marker("emit", "staub", [3.95, 2.7, 2.1]));
  },
});
