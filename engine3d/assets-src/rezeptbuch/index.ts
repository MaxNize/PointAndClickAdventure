// Platzhalter des Rezeptbuchs, wie Gutta es überreicht: Leder, Messingecken und ein Zeichen, das grün schimmert. Form und
// Funktion des Buchs entstehen in eigenen Stories. Ursprung: Mitte des Buchs, der Deckel zeigt nach +X, der Rücken nach −Z.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const THICK = 0.05, HIGH = 0.3, DEEP = 0.23, COVER = 0.006;

export default defineAsset({
  id: "rezeptbuch",
  budget: { triangles: 14000, size: [0.066, 0.3, 0.24], tolerance: 0.02 },
  build(kit: Kit) {
    kit.ambient({ distance: 0.05, growth: 0.02, detail: 0.05, ground: false, wall: false });
    const turned = (g: BufferGeometry, x: number) => kit.place(g, { at: [x, 0, 0], rotate: [0, 90, 0] }), box = (w: number, h: number, d: number, at: V3, bevel = 0.002) => kit.place(kit.refine(kit.bevelBox(w, h, d, { bevel, segments: 2, rim: 0 }), 0.05), { at });
    const covers = [-1, 1].map((s) => box(COVER, HIGH, DEEP, [s * (THICK - COVER) / 2, 0, 0])), spine = box(THICK - 0.004, HIGH, 0.008, [0, 0, -DEEP / 2 + 0.002], 0.003);
    const ribs = [-0.1, -0.035, 0.035, 0.1].map((y) => box(THICK, 0.011, 0.007, [0, y, -DEEP / 2 - 0.002], 0.003));
    const corner: V2[] = [[0, 0], [0.042, 0], [0.034, 0.012], [0.012, 0.034], [0, 0.042]];
    const corners = [1, -1].flatMap((side) => [-1, 1].map((v) => { const g = kit.extrude(corner, { depth: 0.0018, bevel: 0.0006, segments: 1, rim: 0 }), z = DEEP / 2 + 0.001; return kit.place(g, { at: [side * THICK / 2, v * (HIGH / 2 + 0.001), z], rotate: side > 0 ? [0, 90, v > 0 ? -90 : 0] : [0, -90, v > 0 ? 180 : 90] }); }));
    // Dasselbe Zeichen wie auf dem Buch, das Gutta unter dem Arm trägt. Auf beiden Deckeln, denn die Kameras sehen beide Seiten.
    const tri = [90, 210, 330].map((deg): V3 => [Math.cos((deg * Math.PI) / 180) * 0.052, Math.sin((deg * Math.PI) / 180) * 0.052, 0]), loop = (r: number) => kit.tube(kit.circle(r, 40).map(([a, b]): V3 => [a, b, 0]), 0.0022, { closed: true, radial: 7 });
    const emblem = [loop(0.054), loop(0.02), ...tri.map((p, i) => kit.tube([p, tri[(i + 1) % 3]], 0.0022, { radial: 7 }))], seals = [1, -1].flatMap((side) => emblem.map((g) => turned(g, side * (THICK / 2 + 0.0008))));
    const claws = [1, -1].flatMap((side) => [-0.1, 0.1].map((y) => box(0.002, 0.004, 0.13, [side * (THICK / 2 + 0.0004), y, 0], 0.0005)));
    const clasp = box(THICK + 0.004, 0.026, 0.004, [0, 0, DEEP / 2 + 0.001], 0.0015);
    return kit.group(kit.part("buch",
      kit.mesh(kit.merge([...covers, spine, ...ribs].map((g) => kit.paintWear(kit.paint(g, { tone: 0.5 }), { amount: 0.6, dirt: 0.3, radius: 0.01 }))), "leder"),
      kit.mesh(box(THICK - 2 * COVER, HIGH - 0.014, DEEP - 0.012, [0, 0, 0.002], 0.001), "papier"),
      kit.mesh(kit.merge([...corners, ...claws, clasp].map((g) => kit.paint(g, { wear: 0.5, dirt: 0.3 }))), "messing"),
      kit.mesh(kit.merge(seals), "leuchten-gruen", { castShadow: false }),
    ));
  },
});
