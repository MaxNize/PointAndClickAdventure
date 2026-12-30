// Fallrohr aus Eisen mit Absperrventil an der rechten Wand. Das Handrad steht zum Raum hin frei: Kreis mit Speichen, daran erkennt man es.
import type { BufferGeometry } from "three";
import { iron, wet } from "../kellerfluegel-einbau-links/chains.ts";
import type { V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

const AXIS = [8.7, 2.62] as const, R = 0.066, VALVE = 1.18;
const around = (kit: Kit, profile: [number, number][], y: number, segments = 26): BufferGeometry => kit.place(kit.lathe(profile, { segments, bevel: 0.003, bevelSegments: 1 }), { at: [AXIS[0], y, AXIS[1]] });
/** Zwei Scheiben mit sechs Schrauben */
function joint(kit: Kit, y: number): BufferGeometry[] {
  const disc = around(kit, [[R - 0.01, -0.024], [R * 1.75, -0.024], [R * 1.75, -0.002], [R * 1.66, 0], [R * 1.75, 0.002], [R * 1.75, 0.024], [R - 0.01, 0.024]], y);
  const heads = kit.rivets(Array.from({ length: 6 }, (_, i): V3 => { const a = (i * Math.PI) / 3 + 0.3; return [AXIS[0] + Math.cos(a) * R * 1.42, y + 0.024, AXIS[1] + Math.sin(a) * R * 1.42]; }), { radius: 0.013, style: "hex", up: [0, 1, 0] });
  return [disc, heads];
}
/** Handrad um Z, Mitte im Ursprung: Kranz, fünf geschwungene Speichen, Nabe mit Mutter */
function wheel(kit: Kit, r: number): BufferGeometry {
  const rim = kit.tube(Array.from({ length: 40 }, (_, i): V3 => { const a = (i / 40) * 2 * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), 0.0135, { closed: true, radial: 10 });
  const spokes = Array.from({ length: 5 }, (_, i) => kit.place(kit.tube([[0.02, 0, -0.012], [r * 0.5, 0.012, -0.016], [r, 0, 0]], 0.0085, { bend: 0.03, radial: 8 }), { rotate: [0, 0, i * 72 + 12] }));
  return kit.merge(rim, ...spokes, kit.place(kit.lathe([[0, -0.03], [0.032, -0.03], [0.034, 0.008], [0.018, 0.014], [0.018, 0.026], [0, 0.026]], { segments: 18, bevel: 0.002, bevelSegments: 1 }), { rotate: [90, 0, 0] }));
}
export function downpipe(kit: Kit): Goods {
  const [x, z] = AXIS, trunk = kit.tube([[9.04, 2.5, z], [x, 2.5, z], [x, -0.03, z]], R, { bend: 0.15, bendSegments: 8, radial: 26 });
  const side = kit.tube([[x, 0.62, z], [x, 0.62, 2.12], [9.04, 0.62, 2.12]], 0.034, { bend: 0.08, bendSegments: 6, radial: 18 }), thin = kit.tube([[9.04, 1.72, 3.2], [8.88, 1.72, 3.2], [8.88, -0.02, 3.2]], 0.024, { bend: 0.06, bendSegments: 6, radial: 16 });
  const body = around(kit, [[0, -0.15], [R * 1.1, -0.15], [R * 1.75, -0.06], [R * 1.85, 0], [R * 1.75, 0.06], [R * 1.1, 0.15], [0, 0.15]], VALVE, 36), stub = around(kit, [[0, -0.07], [0.05, -0.07], [0.05, 0.07], [0, 0.07]], 0.62, 24);
  // Haube und Spindel zeigen zum Raum und ein wenig zur Mitte
  const turn = -24, outward = (g: BufferGeometry, d: number) => kit.place(kit.place(g, { at: [0, 0, d] }), { at: [x, VALVE, z], rotate: [0, turn, 0] });
  const bonnet = outward(kit.place(kit.lathe([[0, 0], [0.085, 0], [0.085, 0.022], [0.05, 0.03], [0.042, 0.085], [0.058, 0.09], [0.058, 0.11], [0, 0.11]], { segments: 28, bevel: 0.003, bevelSegments: 1 }), { rotate: [90, 0, 0] }), 0.1);
  const stem = outward(kit.place(kit.lathe([[0, 0], [0.013, 0], [0.013, 0.17], [0, 0.17]], { segments: 14, bevel: 0.002, bevelSegments: 1 }), { rotate: [90, 0, 0] }), 0.2);
  const clamps = [2.12, 0.98].flatMap((y) => [around(kit, [[R - 0.004, -0.022], [R + 0.009, -0.022], [R + 0.009, 0.022], [R - 0.004, 0.022]], y), kit.place(kit.bevelBox(0.26, 0.04, 0.03, { bevel: 0.004, segments: 1, rim: 0 }), { at: [8.88, y, z + 0.045] }), kit.place(kit.bevelBox(0.014, 0.12, 0.16, { bevel: 0.003, segments: 1, rim: 0 }), { at: [8.994, y, z + 0.03] })]);
  const collars = [0.1, 1.5].map((y) => kit.place(kit.lathe([[0.02, -0.016], [0.034, -0.016], [0.034, 0.016], [0.02, 0.016]], { segments: 18, bevel: 0.002, bevelSegments: 1 }), { at: [8.88, y, 3.2] }));
  return {
    // Rostflecken und Tropfspuren in `iron` halten das helle Eisen vom Kalk der Wand getrennt
    nietenstahl: [side, thin].map((g) => iron(kit, g, { tone: 0.5, dirt: 0.45, wear: 0.6 })),
    gusseisen: [body, stub, bonnet, ...clamps, ...collars, ...[1.9, 1.38, 0.98 - 0.1, 0.12].flatMap((y) => joint(kit, y))].map((g) => iron(kit, g, { tone: 0.7, wear: 1 })),
    "eisen-matt": [iron(kit, trunk, { tone: -0.3, dirt: 0.6, wear: 0.5 }), wet(kit, outward(wheel(kit, 0.165), 0.33), 0.3), wet(kit, stem, 0)],
  };
}
