// Gegenstand „Schattentinktur“ (Rezept aus K2-R01): gedrungene Flasche, innen schwarz von Lampenruß. Harz hält den Korken und lief außen herunter,
// am Hals hängt ein verkohlter Docht. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { bottle, cork, type Vessel } from "../kit/bottle.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const LINE: V2[] = [[0.03, 0], [0.037, 0.0015], [0.0395, 0.006], [0.039, 0.03], [0.0355, 0.046], [0.0215, 0.0585], [0.0145, 0.066], [0.0135, 0.074], [0.0135, 0.084]], NECK = 0.0135, TOP = 0.09;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Harz: Kragen um den Korken und zähe Nasen bis auf den Bauch */
function resin(kit: Kit, { outer }: Vessel): BufferGeometry {
  const collar = kit.deform(kit.lathe([[0.0098, TOP - 0.002], [0.0188, TOP - 0.004], [0.0202, TOP], [0.0165, TOP + 0.0036], [0.0098, TOP + 0.0052]], { segments: 40, bevel: 0.0005, crease: 70 }), (p) => { const a = Math.atan2(p.z, p.x), k = 1 + 0.05 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 7); p.x *= k; p.z *= k; p.y -= 0.0014 * Math.max(0, Math.sin(a * 5 + 2)); });
  const runs = [[1.35, 0.05], [2.3, 0.026], [0.55, 0.033], [4.1, 0.044], [5.2, 0.022]].map(([a, long], k) => kit.tube(Array.from({ length: 15 }, (_, i): V3 => {
    const t = i / 14, y = TOP - long! * t, on = (y > 0.082 ? NECK + 0.0048 : outer(y) + 0.0006), turn = a! + 0.07 * Math.sin(t * 4 + k);
    return [Math.cos(turn) * on, y, Math.sin(turn) * on];
  }), 0.0025, { radial: 9, bend: 0, taper: (t) => 1.1 - 0.5 * Math.sin(Math.PI * t * 0.8) + 0.7 * Math.exp(-(((t - 0.94) / 0.07) ** 2)) }));
  return own(kit.paint(kit.merge(collar, ...runs), { tone: -0.55, dirt: 0.35 }));
}
/** Ruß außen am Glas: matte Fingerflecken, die sich vom Boden her ausbreiten */
const sooty = (kit: Kit, glass: BufferGeometry) => own(kit.paint(glass, { dirt: 0.9, tone: -0.6, where: ([x, y, z]) => 0.75 * Math.max(0, kit.noise(x * 70, y * 55, z * 70) - 0.42) * 2 * (1 - y / 0.1) }));

export default defineAsset({
  id: "schattentinktur",
  budget: { triangles: 22000, size: [0.082, 0.108, 0.082], tolerance: 0.014 },
  build(kit) {
    kit.ambient({ distance: 0.025, dirt: 0, ground: false, wall: false });
    const flask = bottle(kit, { line: LINE, neck: NECK, top: TOP, level: 0.05 }), drink = kit.mesh(own(kit.paint(flask.drink, { tone: -0.9 })), "gummi");
    const loop = kit.tube(Array.from({ length: 50 }, (_, i): V3 => { const a = i * 0.27; return [Math.cos(a) * 0.0152, 0.0745 + i * 0.00008, Math.sin(a) * 0.0152]; }), 0.0009, { radial: 6, bend: 0 });
    // Der Docht der ausgeblasenen Lampe: geflochten, unten verkohlt
    const wick = kit.tube([[0.004, 0.075, 0.0156], [0.0125, 0.066, 0.0215], [0.0165, 0.052, 0.0345], [0.0175, 0.036, 0.041], [0.0168, 0.025, 0.0412]] as V3[], 0.0026, { radial: 10, bend: 0.012, taper: (t) => 1 + 0.09 * Math.sin(t * 88) - (t > 0.93 ? 0.35 : 0) });
    kit.paint(wick, { tone: 0.6 });
    kit.paint(wick, { tone: -1, dirt: 1, where: ([x, y, z]) => Math.max(0, Math.min(1, (0.043 - y) / 0.008 + 0.5 * (kit.noise(x * 300, y * 300, z * 300) - 0.5))) });
    const amber = kit.mesh(resin(kit, flask), "leuchten-erde");
    amber.userData.glow = 0.09;
    return kit.group(
      kit.mesh(sooty(kit, flask.glass), "glas"), drink, kit.mesh(cork(kit, { r: 0.0108, y: TOP - 0.001, high: 0.0165, sunk: 0.01, seed: "tinktur", tilt: 4 }), "papier"),
      amber, kit.mesh(own(kit.merge(loop, wick)), "papier"),
    );
  },
});
