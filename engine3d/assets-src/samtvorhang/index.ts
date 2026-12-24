// Portiere aus weinrotem Samt an einem Messingarm der rechten Wand: Querbehang aus zwei Bögen, Falten, Raffhalter mit Quasten,
// am Boden steht der Stoff auf. Dahinter verschwindet Hubert am Ende seines Rundgangs.
import { defineAsset } from "../kit/index.ts";
import type { DrapeSpec } from "../kit/drape.ts";
import type { V3 } from "../kit/solid.ts";

/** Wand rechts vom Ursprung, Schiene, Ende des Arms. */
const WALL = 0.5125, RAIL = 3.2, Z = 0.03, TIP = -0.49;
/** Die Taille sitzt über Büste und Hubert: So sieht man den Raffhalter, und darunter deckt der Stoff wieder in voller Breite. */
const DRAPE: DrapeSpec = { fixed: 0.49, lead: -0.475, top: RAIL, z: Z, folds: 7, depth: 0.13, puddle: 0.07, rows: 11, segments: 10, fringe: 0.05, tie: { y: 2.1, width: 0.79, below: 0.98 }, tone: 0, seed: "galerie", materials: { cloth: "samt", trim: "gold", ring: "messing" } };

export default defineAsset({
  id: "samtvorhang",
  budget: { triangles: 14000, size: [1.07, 3.25, 0.27] },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.22, wall: false });
    const { cord, hook } = kit.tieback(DRAPE, { radius: 0.017, rise: 0.09, sag: 0.09 }), turned = (profile: [number, number][], at: V3, up: V3, segments = 14) => kit.place(kit.lathe(profile, { segments, bevel: 0.0012 }), { at, up });
    // Arm: Wandrosette, Hülse, Stange, Bund und Eichel am freien Ende
    const arm = kit.merge(
      kit.tube([[WALL - 0.01, RAIL, Z], [TIP, RAIL, Z]], 0.012, { radial: 9 }),
      turned([[0, 0], [0.056, 0], [0.056, 0.006], [0.044, 0.012], [0.03, 0.014], [0.024, 0.03], [0.018, 0.036], [0.018, 0.06], [0, 0.06]], [WALL, RAIL, Z], [-1, 0, 0], 18),
      turned([[0, 0], [0.019, 0], [0.021, 0.006], [0.015, 0.012], [0.021, 0.022], [0.024, 0.034], [0.018, 0.05], [0.006, 0.058], [0, 0.06]], [TIP, RAIL, Z], [-1, 0, 0]),
      turned([[0, 0], [0.03, 0], [0.03, 0.005], [0.012, 0.012], [0.009, 0.03], [0.015, 0.036], [0, 0.044]], [WALL, hook[1], hook[2]], [-1, 0, 0], 12),
    );
    const bow = 0.505, swags = [0, 1].map((i) => ({ ...kit.swag({ width: bow, height: 0.13, drop: 0.32, bulge: 0.055, folds: 3, segments: 10, fringe: 0.045, tone: 0.05, seed: `galerie-${i}` }), at: [TIP + 0.02 + bow / 2 + i * (bow - 0.02), RAIL - 0.026, Z + 0.024] as V3 }));
    const face = DRAPE.fixed - DRAPE.tie!.width * 0.84;
    const tassels = [
      kit.place(kit.tassel({ length: 0.25, radius: 0.032, strands: 16, seed: "raffer" }), { at: [face, DRAPE.tie!.y - 0.05, 0.085], rotate: [0, 0, -3] }),
      kit.place(kit.tassel({ length: 0.2, radius: 0.028, strands: 14, seed: "raffer-2" }), { at: [face + 0.062, DRAPE.tie!.y - 0.055, 0.092], rotate: [0, 0, 4] }),
      ...[0, 1].map((i) => kit.place(kit.tassel({ length: 0.13, radius: 0.017, strands: 10, seed: `bogen-${i}` }), { at: [TIP + 0.024 + i * (bow - 0.02) + (i ? 0.006 : 0), RAIL - 0.12, Z + 0.055] })),
    ];
    return kit.group(
      ...kit.drape(DRAPE).map(([geometry, material]) => kit.mesh(geometry, material)),
      ...swags.flatMap(({ cloth, trim, at }) => [kit.mesh(kit.place(cloth, { at }), "samt"), kit.mesh(kit.place(trim, { at }), "gold")]),
      kit.mesh(kit.merge(cord, ...tassels), "gold"), kit.mesh(arm, "messing"),
    );
  },
});
