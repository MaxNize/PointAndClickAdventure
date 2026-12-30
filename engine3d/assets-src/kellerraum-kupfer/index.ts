// Verschluss aus Kupfer: Kreuzgriff, spiegelblank gerieben. Gehäuse und Rohr sind dagegen dunkel und voll Patina.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { own } from "../krankenfluegel-schreibtisch/things.ts";
import { cross } from "../kellerraum-verschluesse/handles.ts";
import { drain, handle, inlet, onStem, rosette, target } from "../kellerraum-verschluesse/valve.ts";

const R = 0.021;
export default defineAsset({
  id: "kellerraum-kupfer",
  budget: { triangles: 6000, size: [0.22, 0.47, 0.2], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.1, growth: 0.05, ground: true, wall: false });
    const body = onStem(kit, [[0, -0.038], [0.028, -0.036], [0.036, -0.022], [0.037, 0.008], [0.03, 0.028], [0.024, 0.032], [0.028, 0.036], [0.028, 0.05], [0.016, 0.056], [0.0095, 0.066], [0.0095, 0.112], [0, 0.112]], 24);
    const old = own(kit.paint(kit.paint(kit.merge(body, inlet(kit, R), ...drain(kit, R), ...rosette(kit, R, 0.05)), { tone: -0.45, dirt: 0.5, wear: 0 }), { dirt: 0.8, where: ([, y], n) => (y < 0.12 ? 0.7 : 0.25 + 0.5 * Math.max(0, n[1])) }));
    const { arms, hub } = cross(kit), blank = (g: BufferGeometry) => own(kit.paint(g, { tone: 0.55, wear: 1, dirt: 0 }));
    // Nur in der Nabe, wo keine Hand hinkommt, sitzt noch Dunkles
    kit.paint(hub, { tone: -0.3, dirt: 0.45, wear: 0.3 });
    return kit.group(kit.mesh(old, "kupfer"), handle(kit, "kupfer", kit.mesh(kit.merge(...arms.map(blank), own(hub)), "kupfer")), target(kit, "kupfer"));
  },
});
