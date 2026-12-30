// Schreibtisch im Krankenflügel: Akten, zwei kalte Tees, Tintenfass. Die Mappen sind eigene Teile, der Raum zeigt sie je Spielstand.
// Ursprung: Mitte am Boden. Gebaut mit dem Sitzplatz nach +Z, gedreht schaut er nach −X in den Raum.
import type { Object3D } from "three";
import { quill } from "../kit/deskThings.ts";
import { defineAsset } from "../kit/index.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { DESK, desk } from "./desk.ts";
import { file } from "./files.ts";
import { enamel, own, spoon, vessel } from "./things.ts";

/** Dreht alles an die rechte Wand: vorn wird −X, die rechte Hand zeigt zur Kamera */
const TURN: [number, number, number] = [0, -90, 0];
type Spot = { x: number; z: number; turn?: number; y?: number };
const on = (kit: Kit, goods: Goods, { x, z, turn = 0, y = 0 }: Spot): Goods => put(kit, goods, { at: [x, DESK.high + 0.0004 + y, z], rotate: [0, turn, 0] });

/** Becher auf Untertasse, der Tee darin ist längst kalt und hat einen Rand hinterlassen */
function tea(kit: Kit, seed: number, full: number): Goods {
  const cup = enamel(kit, vessel(kit, [[0.022, 0.008], [0.0245, 0.01], [0.031, 0.022], [0.0355, 0.042], [0.0375, 0.063]], { wall: 0.0022, segments: 30 }), { rim: 0.0618, seed }), y = 0.012 + 0.046 * full;
  const saucer = enamel(kit, vessel(kit, [[0.03, 0], [0.033, 0.0015], [0.047, 0.005], [0.0605, 0.0125]], { wall: 0.0018, segments: 34 }), { rim: 0.0123, seed: seed + 4 });
  const ear = enamel(kit, kit.tube(kit.curve([[0.0335, 0.0245], [0.047, 0.0235], [0.0565, 0.036], [0.051, 0.0515], [0.036, 0.0525]], 3).map(([x, h]) => [x, h, 0]), 0.0032, { radial: 7, bend: 0 }), { seed });
  const stain = own(kit.paint(kit.lathe([[0.0325, y + 0.0012], [0.031, y + 0.0002], [0, y]], { segments: 26, bevel: 0, crease: 80 }), { tone: -0.15, dirt: 0.25 }));
  return { stein: [cup, saucer, ear], leder: [stain] };
}
function ink(kit: Kit): Goods {
  const pot = kit.lathe([[0, 0], [0.024, 0], [0.026, 0.003], [0.0255, 0.022], [0.0165, 0.03], [0.0165, 0.035], [0.0135, 0.035], [0.0135, 0.026], [0, 0.026]], { segments: 26, bevel: 0, crease: 38 });
  return { gusseisen: [own(kit.paintWear(pot, { amount: 0.8, dirt: 0.4, radius: 0.004 }))] };
}
const FILES = { one: { x: -0.515, z: -0.175, turn: 3 }, three: { x: -0.27, z: -0.185, turn: -4 }, four: { x: -0.505, z: 0.165, turn: -3 }, six: { x: -0.262, z: 0.155, turn: 5 } } as const;

export default defineAsset({
  id: "krankenfluegel-schreibtisch",
  budget: { triangles: 36000, size: [0.8, 0.9, 1.3], tolerance: 0.09 },
  build(kit) {
    kit.ambient({ distance: 0.22, growth: 0.06, ground: true, wall: false });
    const set = (...goods: Goods[]): Object3D[] => shelve(kit, put(kit, stack(...goods), { rotate: TURN }));
    const lone = (seed: string, t: number, tone: number, spot: Spot, nr?: string): Goods => on(kit, file(kit, { seed, t, tone, ...(nr && { nr }) }), spot);
    const body = kit.place(kit.bevelBox(DESK.d + 0.04, DESK.high + 0.05, DESK.w + 0.04, { bevel: 0 }), { at: [0, (DESK.high + 0.05) / 2, 0] });
    return kit.group(
      ...set(...desk(kit), on(kit, tea(kit, 1, 0.75), { x: -0.07, z: -0.09, turn: 200 }), on(kit, tea(kit, 7, 0.4), { x: 0.46, z: 0.32, turn: 150 }), on(kit, { "eisen-matt": [spoon(kit, 0.12)] }, { x: 0.505, z: 0.295, turn: 62, y: 0.0135 }), on(kit, ink(kit), { x: 0.02, z: -0.3 }), on(kit, quill(kit, 0.75), { x: 0.13, z: -0.33, turn: 12 })),
      kit.part("mappe-1", ...set(lone("eins", 0.026, 0.1, FILES.one, "1"))),
      kit.part("mappe-6", ...set(lone("sechs", 0.034, 0, FILES.six, "6"))),
      kit.part("mappe-3", ...set(lone("drei", 0.03, 0.06, FILES.three, "3"))),
      kit.part("mappe-4", ...set(lone("vier", 0.022, 0.18, FILES.four, "4"))),
      // Abseits und mit dem Schild nach unten
      kit.part("mappe-gewaehlt", ...set(lone("abseits", 0.03, 0.06, { x: -0.025, z: 0.215, turn: 11 }))),
      kit.part("mappe-klebrig", ...set(on(kit, file(kit, { seed: "allein", t: 0.03, tone: 0.06, sticky: true }), { x: -0.2, z: 0.12, turn: -9 }))),
      kit.hotspot("hotspot-schreibtisch", body),
    );
  },
});
