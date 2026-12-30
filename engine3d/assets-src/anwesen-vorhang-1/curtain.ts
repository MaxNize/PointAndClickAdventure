// Ein Vorhang im Salon, viermal gebaut: schwerer Samt in glattem Fall, ohne Raffhalter und Fransen, mit silbergrauer Kante. Er deckt sein
// Fenster bis auf eine Ritze zur Raummitte. Ursprung: Fenstermitte am Boden, 25 cm vor der Wand. Kein Gold, auch nicht an der Stange.
import { CURTAIN, WINDOW } from "../anwesen-huelle/measures.ts";
import type { DrapeSpec } from "../kit/drape.ts";
import { type AssetDef, defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const { half: HALF, rail: RAIL } = CURTAIN, Z = 0.06;
/** Knauf am Ende der Stange, von der Achse nach außen */
const KNOB: [number, number][] = [[0, 0], [0.019, 0], [0.021, 0.007], [0.013, 0.014], [0.026, 0.032], [0.028, 0.044], [0.018, 0.06], [0, 0.066]];

export function curtain(nr: 1 | 2 | 3 | 4): AssetDef {
  const id = `anwesen-vorhang-${nr}`, inward = nr < 3 ? 1 : -1, shift = CURTAIN.shift[nr - 1]!;
  const spec: DrapeSpec = { fixed: shift - inward * HALF, lead: shift + inward * HALF, top: RAIL, z: Z, folds: 8, depth: 0.17, puddle: 0.05, rows: 9, segments: 10, fringe: 0, tone: -0.2, seed: id, materials: { cloth: "samt", trim: "eisen-matt", ring: "stahl-blank" } };
  return defineAsset({
    id,
    budget: { triangles: 12500, size: [1.36, 4.06, 0.36], tolerance: 0.12 },
    build(kit: Kit) {
      kit.ambient({ growth: 0, distance: 0.22, wall: false });
      const end = HALF + 0.06, knob = (s: number) => kit.place(kit.lathe(KNOB, { segments: 12, bevel: 0.001 }), { at: [shift + s * end, RAIL, Z - 0.05], up: [s, 0, 0] as V3 });
      const rod = kit.merge(kit.tube([[shift - end, RAIL, Z - 0.05], [shift + end, RAIL, Z - 0.05]], 0.013, { radial: 8 }), knob(-1), knob(1), ...[-1, 1].map((s) => kit.tube([[shift + s * (HALF + 0.03), RAIL, Z - 0.05], [shift + s * (HALF + 0.03), RAIL - 0.03, -CURTAIN.z + 0.01]], 0.01, { radial: 6 })));
      return kit.group(
        ...kit.drape(spec).map(([geometry, material]) => kit.mesh(geometry, material)), kit.mesh(rod, "gusseisen"),
        ...(nr === 1 ? [kit.hotspot("hotspot-vorhaenge", kit.place(kit.bevelBox(2 * HALF, WINDOW.top, 0.24, { bevel: 0 }), { at: [shift, WINDOW.top / 2, 0] }))] : []),
      );
    },
  });
}
