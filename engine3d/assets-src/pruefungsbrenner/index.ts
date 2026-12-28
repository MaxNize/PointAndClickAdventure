// Brenner der Semesterprüfung (K1-R05): eine kleine Öllampe aus Messing. Ihre Tülle zeigt nach −X unter den Rand der Eisenschale
// (pruefungsaufgaben), die Flamme leckt an deren Unterseite. Der Ursprung liegt unter der Mitte der Lampe auf der Tischplatte.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { LEAN, MOUTH } from "./masse.ts";

function lamp(kit: Kit): Object3D[] {
  // Gerade Büchse mit zwei Wülsten und Schraubdeckel: ein Laborgerät, keine Wunderlampe
  const body = kit.lathe([[0, 0], [0.041, 0], [0.043, 0.002], [0.0425, 0.0055], [0.0375, 0.0085], [0.0375, 0.0125], [0.0395, 0.014], [0.0395, 0.0165], [0.0375, 0.018], [0.0375, 0.0435], [0.0395, 0.045], [0.0395, 0.0475], [0.0365, 0.0505], [0.022, 0.0575], [0.0165, 0.0595], [0.0165, 0.064], [0, 0.0642]], { segments: 48, bevel: 0, crease: 38 });
  const lid = kit.lathe([[0, 0.063], [0.0195, 0.063], [0.0205, 0.0645], [0.0205, 0.0725], [0.0188, 0.0745], [0.008, 0.0752], [0.0062, 0.0775], [0.0062, 0.081], [0.0045, 0.0825], [0, 0.083]], { segments: 28, bevel: 0, crease: 30 });
  // Riffeln, damit man den Deckel greifen kann
  const grip = Array.from({ length: 18 }, (_, i) => kit.place(kit.bevelBox(0.0024, 0.0066, 0.0022, { bevel: 0.0006, segments: 1, rim: 0 }), { at: [Math.cos(i * 0.349) * 0.0206, 0.0685, Math.sin(i * 0.349) * 0.0206], rotate: [0, -i * 20, 0] }));
  // Tülle: aus dem Bauch heraus, zur Mündung hin eng
  const spout = kit.tube([[-0.03, 0.0265, 0], [-0.054, 0.0265, 0], [-0.078, 0.03, 0], MOUTH], 0.0128, { radial: 16, bend: 0.02, taper: (t) => 1.12 - 0.5 * t });
  const collar = kit.place(kit.lathe([[0.0062, -0.0045], [0.0088, -0.004], [0.0096, 0], [0.0084, 0.0018], [0.0062, 0.001]], { segments: 24, bevel: 0, crease: 40 }), { at: MOUTH, rotate: [0, 0, 48] });
  const loop = kit.tube([[0.036, 0.0405, 0], [0.057, 0.0425, 0], [0.069, 0.0385, 0], [0.069, 0.0265, 0], [0.057, 0.0215, 0], [0.036, 0.0225, 0]], 0.0036, { radial: 9, bend: 0.012 });
  const sooty = ([x, y, z]: V3) => Math.max(0, 1 - Math.hypot(x - MOUTH[0], y - MOUTH[1], z) / 0.03);
  const brass = [body, lid, ...grip, spout, collar, loop].map((g): BufferGeometry => kit.paint(kit.paintWear(kit.paint(g, { dirt: 0.22, tone: 0.1 }), { amount: 0.75, radius: 0.003, dirt: 0.45 }), { dirt: 0.8, tone: -0.75, where: (p) => 1.2 * sooty(p) }));
  const wick = kit.place(kit.tube([[0, -0.006, 0], [0, 0.002, 0], [0.0008, 0.0068, 0]], 0.0043, { radial: 9, bend: 0.003, taper: (t) => 1 - 0.3 * t }), { at: MOUTH, rotate: [0, 0, 40] });
  return [kit.mesh(kit.merge(...brass), "messing"), kit.mesh(wick, "schnitt", { castShadow: false })];
}

/** Eine Zunge aus dem Docht, zur Schale geneigt, damit sie unter deren Rand bleibt: gelb, am Fuß blau */
function flame(kit: Kit): Object3D[] {
  const tongue = (line: V2[]) => kit.place(kit.deform(kit.lathe(kit.curve(line, 7), { segments: 28, bevel: 0, crease: 80 }), (p) => { const t = p.y / 0.056; p.x += 0.003 * t * t; p.z += 0.0022 * Math.sin(t * 5); }), { rotate: [0, 0, LEAN] });
  const core = tongue([[0, 0.004], [0.0048, 0.0075], [0.0088, 0.017], [0.0082, 0.028], [0.005, 0.04], [0.0018, 0.05], [0, 0.0545]]);
  const root = tongue([[0, 0], [0.0042, 0.001], [0.0056, 0.0045], [0.005, 0.0085], [0, 0.0095]]);
  return [kit.mesh(core, "leuchten-flamme", { castShadow: false }), kit.mesh(root, "leuchten-wasser", { castShadow: false })];
}

export default defineAsset({
  id: "pruefungsbrenner",
  budget: { triangles: 12000, size: [0.222, 0.083, 0.086], tolerance: 0.01 },
  build(kit) {
    kit.ambient({ distance: 0.05, dirt: 0.25, wall: false, growth: 0.05 });
    const shade = kit.mesh(kit.lathe([[0, 0.0008], [0.04, 0.0008], [0.042, 0], [0, 0]], { segments: 32, bevel: 0 }), "schnitt", { castShadow: false });
    return kit.group(kit.part("brenner", ...lamp(kit), shade, kit.pivot("brenner-flamme", MOUTH, ...flame(kit))), kit.hotspot("hotspot-brenner", kit.place(kit.bevelBox(0.18, 0.13, 0.13, { bevel: 0 }), { at: [-0.012, 0.065, 0] })));
  },
});
