// Laterne rechts am Tor, die einzige warme Stelle im Hof. Bauform wie im Lehrgang, größer und am Wandarm. Unten in den Scheiben wachsen
// Eisblumen: Brennt sie, leuchten sie von innen, ist sie aus, bleiben sie grau. Ursprung: an der Mauer auf Bodenhöhe unter der Laterne.
import type { BufferGeometry, Group } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { LANTERN, lantern } from "../lehrgang-leuchten/lantern.ts";
import { bracket, icicles } from "./bracket.ts";

const SIZE = 1.28, FOOT = 2.285, Z = 0.42, TOP = FOOT + LANTERN.h * SIZE, ARM = 2.79;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Eisblumen auf einer Scheibe: gezackter Rand, in den Ecken hoch, in der Mitte fast frei. `out` rückt sie vor das Glas. */
function flowers(kit: Kit, out: number, grow: number): BufferGeometry[] {
  const { low, top } = LANTERN, lean = (Math.atan2(top - low, 0.21) * 180) / Math.PI;
  return [0, 90, 180, 270].map((turn, k) => {
    const n = 26, half = low - 0.006, edge = Array.from({ length: n + 1 }, (_, i): V2 => { const x = -half + (2 * half * i) / n, u = Math.abs(x) / half; return [x, -0.1 + grow * (0.018 + 0.085 * u ** 2.2 + (i % 2 ? 0.022 : 0) * (0.3 + kit.noise(i * 0.9, k * 7, 3)))]; });
    const g = kit.extrude([[-half, -0.102], [half, -0.102], ...edge.reverse()], { depth: 0.0012, bevel: 0, rim: 0 });
    return kit.place(kit.place(g, { rotate: [lean, 0, 0], at: [0, 0.126, (low + top) / 2 + out] }), { rotate: [0, turn, 0] });
  });
}

export default defineAsset({
  id: "tore-laterne",
  budget: { triangles: 8000, size: [0.33, 0.7, 0.62], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.12, ground: false, wall: false });
    const { body, flame } = lantern(kit, [0, 0, 0]), at: V3 = [0, FOOT, Z], sized = (g: Group): Group => { g.position.set(...at); g.scale.setScalar(SIZE); g.rotation.y = 0.14; return g; };
    const glow = kit.mesh(kit.merge(...flowers(kit, -0.003, 0.9)), "leuchten-orange", { castShadow: false });
    glow.userData.glow = 0.16;
    // Vorn traf der gebackene Schein die Eisblumen. Seit `winter` sie schaltet, fehlt er ihnen, deshalb liegt er hier als eigenes Netz davor.
    const front = kit.mesh(flowers(kit, 0.0055, 1.1)[0]!, "leuchten-gold", { castShadow: false });
    front.userData.glow = 1.8;
    flame.userData.glow = 2.4;
    const hook = cast(kit.tube([[0, ARM + 0.01, Z], [0, ARM - 0.02, Z], [0.016, ARM - 0.032, Z], [0, ARM - 0.05, Z], [-0.012, ARM - 0.036, Z]], 0.0055, { radial: 6, bend: 0.01 }), { wear: 0.6 }), link = kit.chain({ path: [[0, ARM - 0.036, Z], [0, TOP - 0.004, Z]], length: 0.036 });
    const ice = icicles(kit, [[[-0.13, FOOT + 0.302, Z + 0.12], 0.07, 0.007], [[-0.06, FOOT + 0.302, Z + 0.135], 0.045, 0.006], [[0.1, FOOT + 0.302, Z + 0.13], 0.085, 0.008], [[0.004, ARM, 0.24], 0.1, 0.008], [[-0.004, ARM, 0.3], 0.055, 0.006], [[0.15, FOOT + 0.302, Z - 0.02], 0.06, 0.006]], "zapfen");
    return kit.group(
      sized(kit.group(...body)), kit.part("eisblumen", sized(kit.group(kit.mesh(own(kit.paint(kit.merge(...flowers(kit, 0.003, 1.1)), { tone: 0.8 })), "eisen-matt", { castShadow: false })))),
      kit.mesh(bracket(kit, ARM, 0.46, 0.27), "gusseisen"), kit.mesh(kit.merge(hook, link), "gusseisen"), kit.part("laternen-eis", kit.mesh(ice, "glas", { castShadow: false })),
      kit.part("laterne-an", sized(kit.group(flame, kit.part("eisblumen-schein", glow, front)))),
      kit.hotspot("hotspot-laterne", kit.place(kit.bevelBox(0.26, 0.36, 0.26, { bevel: 0 }), { at: [0, 2.5, Z] })),
    );
  },
});
