// Stehlampe im Labor: Öllampe auf einem eisernen Dreibein, dahinter ein gebogener Blechschirm. Er wirft alles Licht nach hinten in den Raum und
// zeigt der Kamera seine dunkle Rückseite. Nur `part:licht-flamme` hängt am Licht, die Lampe selbst steht immer da.
// Ursprung: Mitte des Fußes auf dem Boden. Die Flamme sitzt bei FLAME, dort hängen die Lampen in lights.json.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const FLAME = 1.25;
/** Dorthin öffnet sich der Schirm, von −z aus nach links gedreht (Grad) */
const TURN = 36;
const BASE = FLAME - 0.145;
/** Tank, Brenner und Glas von der Standfläche aus */
const TANK: V2[] = [[0, 0], [0.05, 0], [0.054, 0.006], [0.058, 0.03], [0.05, 0.055], [0.03, 0.068], [0.021, 0.074], [0.021, 0.092], [0.027, 0.095], [0.027, 0.104], [0.012, 0.112], [0, 0.112]];
const GLASS: V2[] = [[0.021, 0.104], [0.036, 0.138], [0.037, 0.158], [0.026, 0.2], [0.021, 0.232], [0.021, 0.3], [0.0195, 0.3], [0.0195, 0.232], [0.0245, 0.2], [0.0355, 0.158], [0.0345, 0.138], [0.0195, 0.104]];

function stand(kit: Kit): BufferGeometry[] {
  const pole = kit.tube([[0, 0.3, 0], [0, BASE - 0.012, 0]], 0.0125, { radial: 10 }), at = (deg: number, r: number, y: number): V3 => [Math.cos((deg * Math.PI) / 180) * r, y, Math.sin((deg * Math.PI) / 180) * r];
  const legs = [30, 150, 270].map((deg) => kit.tube([at(deg, 0.0, 0.46), at(deg, 0.045, 0.4), at(deg, 0.1, 0.16), at(deg, 0.165, 0.012), at(deg, 0.2, 0.012)], 0.0085, { bend: 0.05, bendSegments: 4, radial: 8 }));
  const ring = (y: number, r: number, h: number) => kit.place(kit.lathe([[0.012, -h], [r, -h * 0.7], [r, h * 0.7], [0.012, h]], { segments: 14, bevel: 0, crease: 34 }), { at: [0, y, 0] });
  return [pole, ...legs, ring(0.46, 0.024, 0.02), ring(0.78, 0.019, 0.012), kit.place(kit.lathe([[0, -0.012], [0.05, -0.012], [0.084, -0.004], [0.09, 0.006], [0.084, 0.004], [0.05, 0], [0, 0]], { segments: 26, bevel: 0, crease: 34 }), { at: [0, BASE, 0] })];
}
/** Schirm: Zylinderstück hinter der Flamme, oben und unten umgebördelt, an zwei Streben am Teller */
function shade(kit: Kit): { tin: BufferGeometry; iron: BufferGeometry[] } {
  const R = 0.135, half = 1.75, n = 18, arc = (r: number): V2[] => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI / 2 - half + (2 * half * i) / n; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const bent = kit.place(kit.extrude([...arc(R + 0.002), ...arc(R).reverse()], { depth: 0.27, bevel: 0, rim: 0 }), { at: [0, BASE + 0.27 + 0.03, 0], rotate: [90, 0, 0] });
  const hem = [0.032, 0.298].map((y) => kit.tube(arc(R + 0.001).map(([x, z]): V3 => [x, BASE + y, z]), 0.0042, { radial: 6 })), strut = [-0.7, 0.7].map((a) => kit.tube([[Math.sin(a) * 0.07, BASE, Math.cos(a) * 0.07], [Math.sin(a) * (R + 0.006), BASE + 0.012, Math.cos(a) * (R + 0.006)], [Math.sin(a) * (R + 0.006), BASE + 0.2, Math.cos(a) * (R + 0.006)]], 0.0035, { bend: 0.015, bendSegments: 3, radial: 6 }));
  return { tin: kit.paint(bent, { tone: -0.1, dirt: 0.4, wear: 0.2 }), iron: [...hem, ...strut] };
}

export default defineAsset({
  id: "kellerraum-lampe",
  budget: { triangles: 4500, size: [0.36, 1.4, 0.35], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.05, ground: true, wall: false });
    const { tin, iron } = shade(kit), up = (g: BufferGeometry) => kit.place(g, { at: [0, BASE, 0] }), light = { castShadow: false }, turn = (g: BufferGeometry) => kit.place(g, { rotate: [0, TURN, 0] });
    const flame = kit.mesh(up(kit.deform(kit.lathe([[0, 0.114], [0.008, 0.119], [0.0115, 0.13], [0.0105, 0.145], [0.0055, 0.162], [0, 0.178]], { segments: 14, bevel: 0, crease: 80 }), (p) => { p.z *= 0.6; })), "leuchten-flamme", light);
    flame.userData.glow = 1.15;
    return kit.group(
      kit.part("licht", kit.mesh(kit.merge(...stand(kit).map((g) => cast(g, { wear: 0.4, tone: -0.2, dirt: 0.35 })), ...iron.map((g) => cast(turn(g), { wear: 0.4, tone: -0.2, dirt: 0.35 }))), "gusseisen"), kit.mesh(turn(tin), "eisen-matt", light), kit.mesh(up(kit.paint(kit.lathe(TANK, { segments: 26, bevel: 0, crease: 40 }), { dirt: 0.4, wear: 0.3 })), "eisen-matt", light), kit.mesh(up(kit.lathe(GLASS, { segments: 20, bevel: 0 })), "glas", light)),
      kit.part("licht-flamme", flame),
      kit.hotspot("hotspot-lampe", kit.place(kit.bevelBox(0.36, 1.46, 0.36, { bevel: 0 }), { at: [0, 0.73, 0] })),
    );
  },
});
