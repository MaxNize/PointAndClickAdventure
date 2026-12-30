// Gegenstand „Plakette“ (Kapitel 3): Schild aus Eisen mit zwei gefassten Feldern, wie ihn alle in der Akademie tragen. Oben steht der Vorname, das
// untere Feld ist leer und blank gerieben. Die Rückseite ist glatt, dort ist nichts zu lesen. Steht aufrecht, Ursprung: Mitte der Unterkante.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { finer } from "../kit/finer.ts";
import { capitals } from "../kit/signs.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Der einzige Text, im oberen Feld */
export const NAME = "VITA";
export const SIZE = { wide: 0.052, high: 0.08, thick: 0.0052 } as const;
const { wide: W, high: H, thick: T } = SIZE, MID = H / 2, FIELD = { w: 0.0375, h: 0.0262, up: 0.0172 } as const;

/** Rechteck mit eingezogenen Ecken, gegen den Uhrzeigersinn um die Mitte */
function notched(w: number, h: number, r: number, steps = 5): V2[] {
  const [x, y] = [w / 2, h / 2], corner = (cx: number, cy: number, from: number): V2[] => Array.from({ length: steps + 1 }, (_, i): V2 => { const a = ((from - (90 * i) / steps) * Math.PI) / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
  return [...corner(-x, -y, 90), ...corner(x, -y, 180), ...corner(x, y, 270), ...corner(-x, y, 360)];
}
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Leiste rings um einen Umriss */
const rim = (kit: Kit, outline: V2[], r: number, [x, y, z]: V3) => kit.tube(outline.map(([u, v]): V3 => [u + x, v + y, z]), r, { closed: true, radial: 6, bend: 0 });

export default defineAsset({
  id: "plakette",
  budget: { triangles: 14000, size: [0.055, 0.083, 0.0086], tolerance: 0.004 },
  build(kit) {
    kit.ambient({ distance: 0.008, growth: 0.006, ground: false, wall: false });
    const at = (s: number): V3 => [0, MID + s * FIELD.up, T], grime = (p: V3, k: number) => kit.noise(p[0] * 90 + k, p[1] * 90, k);
    const body = kit.place(kit.refine(kit.extrude(notched(W, H, 0.0062), { depth: T, bevel: 0.0011, segments: 2 }), 0.0085), { at: [0, MID, 0] });
    const plate = own(kit.paint(kit.paint(kit.paintWear(body, { amount: 0.75, radius: 0.0016, dirt: 0.2 }), { tone: -0.45 }), { dirt: 0.3, tone: -0.2, where: (p) => (p[2] > T * 0.6 ? Math.max(0, grime(p, 3) - 0.5) * 2 : 0) }));
    const frames = [1, -1].map((s) => rim(kit, notched(FIELD.w + 0.0022, FIELD.h + 0.0022, 0.0032, 4), 0.00105, at(s))), edge = rim(kit, notched(W - 0.0046, H - 0.0046, 0.0064), 0.00075, [0, MID, T]);
    const field = (s: number) => kit.place(kit.refine(kit.extrude(notched(FIELD.w, FIELD.h, 0.003, 4), { depth: 0.0008, bevel: 0.0003, segments: 1, rim: 0 }), 0.0045), { at: at(s) });
    const top = own(kit.paint(kit.paint(field(1), { tone: -0.75, dirt: 0.15 }), { dirt: 0.3, where: (p) => Math.max(0, grime(p, 7) - 0.5) * 2 }));
    // Unten fährt sie seit Jahren mit dem Daumen darüber: in der Mitte spiegelblank, in den Ecken dunkel
    const bare = own(kit.paint(kit.paint(field(-1), { tone: 0.25, wear: 0.5 }), { tone: -0.5, dirt: 0.5, where: ([x, y]) => Math.max(0, Math.hypot(x / FIELD.w, (y - MID + FIELD.up) / FIELD.h) - 0.42) * 3.2 }));
    const name = own(kit.paintWear(capitals(kit, { text: NAME, at: [0, MID + FIELD.up - 0.0058], size: 0.0116 }, T + 0.0002), { amount: 0.6, radius: 0.0006 }));
    // Feineres Muster als auf großen Dingen: In der Hand wirken die Hammerspuren sonst wie Beulen und schlucken den Namen
    return kit.group(
      finer(kit, "plakette-schild", 6, kit.mesh(plate, "eisen-matt"), kit.mesh(top, "eisen-matt"), kit.mesh(own(kit.paint(kit.merge(...frames, edge), { wear: 0.7, tone: 0.1 })), "eisen-matt")),
      finer(kit, "plakette-blank", 4, kit.mesh(bare, "stahl-blank"), kit.mesh(name, "stahl-blank")),
    );
  },
});
