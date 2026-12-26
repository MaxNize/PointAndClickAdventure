// Hülle der Tore, noch ein Platzhalter: Hof mit Mauern, die Torwand mit der runden Öffnung und dem Steinkranz, davor die gemalte Ferne.
import type { V2 } from "../kit/index.ts";
import { defineAsset } from "../kit/index.ts";
import { distance, terrace } from "./far.ts";
import { AXIS, GATE, YARD } from "./plan.ts";

const { w: W, d: D, h: H } = YARD, SUNK = 0.5;
const around = (r: number, from: number, to: number, n: number): V2[] => Array.from({ length: n + 1 }, (_, i) => { const t = from + ((to - from) * i) / n; return [AXIS + r * Math.cos(t), GATE.y + r * Math.sin(t)]; });

export default defineAsset({
  id: "tore-huelle",
  budget: { triangles: 90000, size: [101, 56, 42], tolerance: 14 },
  build(kit) {
    kit.ambient(false);
    const far = { castShadow: false }, roll = kit.rng("pflaster"), box = (x: V2, y: V2, z: V2, bevel = 0.02) => kit.place(kit.bevelBox(x[1] - x[0], y[1] - y[0], z[1] - z[0], { bevel, segments: 1, rim: 0 }), { at: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2] });
    const wall = kit.place(kit.extrude({ outline: [[-1, -SUNK], [W + 1, -SUNK], [W + 1, H], [-1, H]], holes: [around(GATE.r, 0, 2 * Math.PI, 96).slice(0, -1).reverse()] }, { depth: GATE.deep, bevel: 0, rim: 0 }), { at: [0, 0, -GATE.deep] });
    // Kranz aus Keilsteinen um die Öffnung, jeder zweite steht etwas weiter vor
    const N = 26, wedge = (i: number) => { const [a, b] = [((i + 0.02) * 2 * Math.PI) / N, ((i + 0.98) * 2 * Math.PI) / N]; return kit.extrude([...around(GATE.r + (i % 2 ? 0.52 : 0.62), a, b, 4), ...around(GATE.r, b, a, 4)], { depth: i % 2 ? 0.13 : 0.18, bevel: 0.014, segments: 1, rim: 0 }); };
    const wreath = Array.from({ length: N }, (_, i) => wedge(i));
    const piers = [[1.15, 2.05], [W - 2.05, W - 1.15]].flatMap(([a, b]) => [box([a!, b!], [-SUNK, 5.7], [0, 0.5]), box([a! - 0.1, b! + 0.1], [5.7, 5.95], [0, 0.6]), box([a! - 0.12, b! + 0.12], [-SUNK, 0.4], [0, 0.64])]);
    const sides = [[-1, 0], [W, W + 1]].map(([a, b]) => box([a!, b!], [-SUNK, H], [0, D + 1], 0)), ledge = box([0, W], [5.95, 6.12], [0, 0.2]);
    // Pflaster: Platten in Reihen, mit Fugen
    const plates = [];
    for (let row = 0, z = -GATE.deep; z < D + 1; row++, z += 0.86) for (let x = -(row % 2) * 0.6; x < W; ) { const wide = 1.05 + 0.5 * roll(); plates.push(box([x + 0.012, x + wide - 0.012], [-0.16, -0.004 - 0.006 * roll()], [z + 0.012, z + 0.848], 0.012)); x += wide; }
    const stone = (...parts: Parameters<typeof kit.merge>) => kit.mesh(kit.uv(kit.merge(...parts), "wall"), "stein");
    return kit.group(
      stone(wall, ...sides), stone(...wreath, ...piers, ledge), stone(...plates, box([-1, W + 1], [-0.4, -0.1], [-GATE.deep, D + 1], 0)),
      kit.mesh(distance(kit), "bild", far), kit.mesh(terrace(kit), "bild", far),
    );
  },
});
