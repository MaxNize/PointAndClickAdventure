// Reginas Lampe, nachdem sie wieder ganz ist (Kapitel 2): dieselbe Form wie die Lampe zwischen den Betten, aber alles Metall und der Schirm sind
// Gold. Nur der Zylinder ist noch Glas, durch die alten Bruchstellen läuft Gold. Der Docht ist schwarz und kalt. Ursprung: Mitte der Standfläche.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { arms, CHIMNEY, chimney, foot, neck, shade, tank, wire } from "../tischlampe/form.ts";

/** Außenradius des Zylinders in der Höhe y */
function radius(y: number): number {
  const i = CHIMNEY.findIndex((p, k) => k > 0 && p[1] >= y), [r1, y1] = CHIMNEY[Math.max(1, i)]!, [r0, y0] = CHIMNEY[Math.max(0, i - 1)]!;
  return r0 + (r1 - r0) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0 || 1)));
}
/** Naht aus Gold, wo zwei Scherben wieder zusammenstehen: Winkel in Grad und Höhe je Ecke */
const seam = (kit: Kit, points: readonly (readonly [number, number])[]): BufferGeometry => {
  const path = points.slice(1).flatMap(([a, y], i): V3[] => Array.from({ length: 5 }, (_, k): V3 => {
    const [b, z] = points[i]!, t = k / 5, turn = ((b + (a - b) * t) * Math.PI) / 180, high = z + (y - z) * t, r = radius(high) + 0.0002;
    return [Math.sin(turn) * r, high, Math.cos(turn) * r];
  }));
  return kit.tube(path, 0.0006, { radial: 5, bend: 0 });
};
const SEAMS = [
  [[-70, 0.322], [-34, 0.303], [-52, 0.286], [-12, 0.266], [-30, 0.23]], [[-34, 0.303], [14, 0.309], [38, 0.292], [22, 0.27], [44, 0.24]],
  [[52, 0.322], [38, 0.292], [84, 0.283], [120, 0.3], [150, 0.322]], [[-120, 0.322], [-140, 0.296], [-100, 0.281], [-52, 0.286]], [[20, 0.2], [48, 0.178], [10, 0.162], [-26, 0.176], [-60, 0.158]],
] as const;

/** Die Lampe als Raumteil `part:<name>`. Auch der Knoten des Schirms trägt den Namen, damit zwei Räume sie verschieden schalten können. */
export function goldenLamp(kit: Kit, name: string, shadeName: string, ...inside: Object3D[]): Object3D {
  const light = { castShadow: false }, polish = (g: BufferGeometry, tone: number) => { const out = kit.paint(kit.paintWear(g, { amount: 0.35, dirt: 0.5 }), { tone }); out.userData.painted = true; return out; };
  // Stumpf, sonst sieht der Schirm neben der Nachttischlampe aus, als brenne er selbst.
  const dull = (g: BufferGeometry) => { const out = kit.paint(g, { dirt: 0.85 }); out.userData.painted = true; return out; };
  const wick = kit.place(kit.bevelBox(0.011, 0.012, 0.0032, { bevel: 0.0008, segments: 1, rim: 0 }), { at: [0, 0.1435, 0] });
  return kit.part(name,
    kit.mesh(kit.merge(polish(foot(kit), -0.35), polish(tank(kit), 0)), "gold"),
    kit.mesh(kit.merge(...neck(kit), ...arms(kit), wire(kit, 0), wire(kit, 1), ...SEAMS.map((s) => seam(kit, s))), "gold", light),
    kit.pivot(shadeName, [0, 0, 0], kit.mesh(dull(kit.merge(shade(false), shade(true))), "gold")),
    kit.mesh(chimney(kit), "glas", light), kit.mesh(wick, "gummi", light), ...inside);
}

export default defineAsset({
  id: "lampe-golden",
  budget: { triangles: 16000, size: [0.2, 0.34, 0.2], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.02, ground: true, wall: false });
    return kit.group(goldenLamp(kit, "lampe-golden", "goldschirm"), kit.hotspot("hotspot-lampe-gold", kit.place(kit.bevelBox(0.26, 0.44, 0.26, { bevel: 0 }), { at: [0, 0.17, 0] })));
  },
});
