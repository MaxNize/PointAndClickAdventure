// Der erste Splitter (FA-E-33): ein Stück des Meteors, das Professor Gutta nach der Prüfung überreicht. Umriss nach dem
// Storyboard: Spitze oben, breiteste Stelle im oberen Drittel, nach unten schmaler, schräg abgebrochen in einem Rest Kruste.
import { Vector3 } from "three";
import { defineAsset } from "../kit/index.ts";
import { cracks, crust } from "./kruste.ts";
import { facet, polish, type Facet } from "./schliff.ts";

const mm = (x: number, y: number, z: number) => [x / 1000, y / 1000, z / 1000] as const;
/** Oben sechs Flächen, die sich nicht in einem Punkt treffen, unten sieben, dazu Bruch und gekappte Spitze. */
export const FACETS: readonly Facet[] = [
  facet(28, 21, mm(2, 118, 3)), facet(92, 25, mm(5, 116, -2)), facet(158, 19, mm(2, 120, -5)), facet(214, 26, mm(-2, 117, -4)), facet(274, 24, mm(-5, 119, 0)), facet(328, 28, mm(-3, 121, 4)),
  facet(8, -8, mm(3, 24, 33)), facet(57, -6, mm(32, 30, 18)), facet(112, -9, mm(36, 26, -12)), facet(169, -7, mm(4, 18, -33)), facet(236, -8, mm(-29, 24, -20)), facet(301, -7, mm(-35, 20, 16)),
  facet(292, 9, mm(-38, 26, 6)), facet(40, 50, mm(3, 107, 3)), facet(20, -78, mm(0, -108, 0)),
];

export default defineAsset({
  id: "splitter",
  budget: { triangles: 60000, size: [0.085, 0.24, 0.07], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.03, dirt: 0, wall: false, ground: false });
    const noise = (p: { x: number; y: number; z: number }) => kit.noise(p.x * 420, p.y * 420, p.z * 420) * 0.6 + kit.noise(p.x * 130, p.y * 130, p.z * 130, 3) * 0.4;
    const shell = kit.paint(polish(FACETS, { bevel: 0.0011, step: 0.0018, noise }), { dirt: 0 });
    // Riefen des Wachstums quer über zwei seitliche Flächen, an den Enden auslaufend
    kit.paint(shell, { wear: 1, where: ([, y], n) => (y < 0.03 && [7, 10].some((i) => FACETS[i]!.n.dot(new Vector3(...n)) > 0.999) ? 0.4 + 0.6 * kit.noise(y * 60, 0, 0) : 0) });
    shell.userData.painted = true;
    const gem = kit.mesh(shell, "glas-splitter");
    gem.userData.glow = 1;
    const light = kit.mesh(cracks(kit), "leuchten-gruen");
    light.userData.glow = 0.8;
    return kit.group(kit.part("splitter", gem, light, kit.mesh(kit.paintWear(kit.paint(crust(kit), { tone: -0.5 }), { amount: 0.22, radius: 0.002, dirt: 0.3 }), "gusseisen")), kit.marker("anchor", "griff", [0, -0.1, 0]));
  },
});
