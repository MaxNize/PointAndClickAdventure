// Niedrige Bank an der Rückwand der Halle, neben dem Posttisch: eine dicke Bohle auf zwei ausgesägten Wangen, in zwei Mulden gesessen. Darauf liegt ein
// Werbezettel, den jemand gleich hier gelassen hat. Ursprung: Mitte am Boden, Schauseite +Z.
import type { BufferGeometry } from "three";
import { own } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import { walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { put } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { flyer, overEdge } from "../halle-posttisch/mail.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";

/** Sitzhöhe für Figuren, die hier einmal sitzen */
export const SEAT = 0.46;
const LONG = 1.3, DEEP = 0.38, THICK = 0.05, WORN = [-0.3, 0.33] as const;
const old = (kit: Kit, g: BufferGeometry, tone: number, seed: string) => walnut(kit, g, tone, { wear: 0.85, dirt: 0.45, spread: 0.1, seed: `bank/${seed}` });
/** Wo jemand saß, ist das Holz blank und ein wenig tiefer */
const sat = (x: number, z: number): number => WORN.reduce((sum, at) => sum + Math.exp(-(((x - at) / 0.17) ** 2) - (z / 0.2) ** 2), 0);

function bench(kit: Kit): BufferGeometry[] {
  const { noise } = kit, seat = kit.deform(kit.refine(kit.place(kit.board(LONG, THICK, DEEP, { bevel: 0.01, segments: 2, rim: 0.02 }), { at: [0, SEAT - THICK / 2, 0] }), 0.085), (p) => {
    if (p.y > SEAT - 0.02) p.y -= 0.011 * sat(p.x, p.z) + 0.003 * noise(p.x * 5, p.z * 14, 2);
    if (p.z > DEEP / 2 - 0.02) p.z -= 0.009 * Math.max(0, noise(p.x * 9, 3, 1) - 0.5) * 2;
  });
  own(kit.paint(old(kit, seat, 0.25, "sitz"), { tone: 0.75, wear: 0.5, dirt: 0, where: ([x, y, z]) => (y > SEAT - 0.03 ? Math.min(1, sat(x, z)) * 0.8 : 0) }));
  // Wangen mit rundem Ausschnitt unten, Zapfen durch die Bohle, Riegel mit Keilen
  const foot: V2[] = [[-0.17, 0], [-0.085, 0], ...Array.from({ length: 9 }, (_, i): V2 => { const a = Math.PI * (1 - i / 8); return [Math.cos(a) * 0.075, 0.02 + Math.sin(a) * 0.085]; }), [0.085, 0], [0.17, 0], [0.165, 0.06], [0.13, 0.14], [0.13, 0.3], [0.165, SEAT - THICK], [-0.165, SEAT - THICK], [-0.13, 0.3], [-0.13, 0.14], [-0.165, 0.06]];
  const beam = (size: V3, at: V3, tone: number, seed: string) => own(old(kit, kit.place(kit.refine(kit.board(...size, { bevel: 0.006, segments: 1, rim: 0 }), 0.3), { at }), tone, seed));
  return [seat, ...[-0.47, 0.47].flatMap((x, i) => [
    own(old(kit, kit.uv(kit.place(kit.extrude(foot, { depth: 0.045, bevel: 0.006, segments: 1, rim: 0, center: true }), { at: [x, 0, 0], rotate: [0, 90, 0] }), "grain", { along: "y", offset: [i * 1.7, i] }), 0, `wange/${i}`)),
    ...[-0.08, 0.08].map((z) => beam([0.046, 0.014, 0.07], [x, SEAT - 0.004, z], 0.55, `zapfen/${i}/${z}`)), beam([0.026, 0.07, 0.03], [x + Math.sign(x) * 0.045, 0.215, 0], 0.45, `keil/${i}`),
  ]), beam([1.09, 0.075, 0.028], [0, 0.215, 0], 0.05, "riegel"), beam([1.0, 0.055, 0.022], [0, SEAT - THICK - 0.027, 0.125], 0.12, "zarge")];
}
export default defineAsset({
  id: "halle-bank",
  budget: { triangles: 9000, size: [LONG, SEAT, 0.42], tolerance: 0.04 },
  build(kit) {
    kit.ambient({ distance: 0.18, growth: 0.06, wall: true, ground: true });
    return kit.group(...laid(kit, { holz: bench(kit) }), kit.pivot("halle-bank-zettel", [0, 0, 0], ...laid(kit, put(kit, flyer(kit, overEdge(0.13), 0.85), { at: [0.02, SEAT + 0.002, DEEP / 2 + 0.001], rotate: [0, 4, 0] }))));
  },
});
