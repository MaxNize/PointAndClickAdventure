// Klickkörper der Lampe, solange Sanare sie trägt. Die Lampe selbst hält sie in der Hand (`gives` in szenen.json), hier steht nur der
// Schemel, auf dem sie sie zwischen den Betten abstellt.
import { defineAsset } from "../kit/index.ts";

export default defineAsset({
  id: "krankenfluegel-lampe-runde",
  budget: { triangles: 900, size: [0.34, 0.47, 0.34], tolerance: 0.1 },
  build(kit) {
    const legs = [0, 120, 240].map((deg) => { const a = (deg * Math.PI) / 180; return kit.tube([[Math.cos(a) * 0.09, 0.44, Math.sin(a) * 0.09], [Math.cos(a) * 0.15, 0.005, Math.sin(a) * 0.15]], 0.014, { radial: 7 }); });
    const seat = kit.place(kit.lathe([[0, 0], [0.155, 0], [0.165, 0.012], [0.155, 0.028], [0, 0.028]], { segments: 28 }), { at: [0, 0.435, 0] });
    return kit.group(kit.part("lampe-runde", kit.mesh(kit.merge([seat, ...legs]), "holz"), kit.hotspot("hotspot-lampe-runde", kit.place(kit.bevelBox(0.4, 1.1, 0.4, { bevel: 0 }), { at: [0, 0.55, 0] }))));
  },
});
