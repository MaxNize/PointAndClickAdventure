// Fenster im Büro: zwei Flügel mit je drei Scheiben, sauber geputzt, in der Mitte eine Riegelstange. Laibung und Bank gehören zur Hülle.
// Ursprung: Fußboden unter der Fenstermitte, in der Wandfläche. +Z zeigt in den Raum, die Flügel sitzen 30 cm tief in der Laibung.
import type { BufferGeometry } from "three";
import { WINDOW } from "../buero-huelle/measures.ts";
import { lath } from "../buero-huelle/lath.ts";
import { own } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { plate } from "../werkstatt-huelle/timber.ts";

const { half, low, top, frame: deep } = WINDOW, HIGH = top - low, MID = (low + top) / 2, FRAME = 0.045, STILE = 0.05, BAR = 0.022;
/** Ein Stück Holz: Breite, Höhe, Tiefe, Mitte. Unten ist es vom Schwitzwasser dunkel. */
const wooden = (kit: Kit, w: number, h: number, d: number, x: number, y: number, z: number, tone = 0): BufferGeometry => lath(kit, [w, h, d], [x, y, z], { tone, dirty: low - 0.12 });
function casement(kit: Kit, side: -1 | 1): { wood: BufferGeometry[]; glass: BufferGeometry[]; iron: BufferGeometry[] } {
  const inner = half - FRAME, mid = (side * inner) / 2, w = inner - 0.004, high = HIGH - 2 * FRAME - 0.006, z = -deep + 0.012, wood: BufferGeometry[] = [], iron: BufferGeometry[] = [];
  for (const x of [mid - w / 2 + STILE / 2, mid + w / 2 - STILE / 2]) wood.push(wooden(kit, STILE, high, 0.042, x, MID, z, 0.05));
  for (const y of [MID - high / 2 + 0.035, MID + high / 2 - STILE / 2]) wood.push(wooden(kit, w - 2 * STILE + 0.004, y < MID ? 0.07 : STILE, 0.04, mid, y, z));
  for (const k of [1, 2]) wood.push(wooden(kit, w - 2 * STILE + 0.004, BAR, 0.03, mid, MID - high / 2 + 0.07 + ((high - 0.12) * k) / 3, z, 0.1));
  // Bänder außen, ein Drehpunkt mit Dorn
  for (const y of [low + 0.22, top - 0.22]) iron.push(kit.place(kit.bevelBox(0.075, 0.026, 0.006, { bevel: 0.002 }), { at: [side * (inner - 0.03), y, z + 0.024] }), kit.place(kit.lathe([[0, 0], [0.008, 0], [0.008, 0.06], [0.005, 0.068], [0, 0.07]], { segments: 10, bevel: 0 }), { at: [side * inner, y - 0.035, z + 0.028] }));
  return { wood, iron, glass: [kit.place(plate(kit, w - STILE, high - 0.06), { at: [mid, MID, z - 0.006] })] };
}
export default defineAsset({
  id: "buero-fenster",
  budget: { triangles: 10000, size: [1.3, 1.5, 0.14], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.05, detail: 0.05, ground: false, wall: false });
    const wings = [casement(kit, -1), casement(kit, 1)], z = -deep, wood = wings.flatMap((w) => w.wood), iron = wings.flatMap((w) => w.iron);
    for (const s of [-1, 1]) wood.push(wooden(kit, FRAME, HIGH, 0.075, s * (half - FRAME / 2), MID, z, -0.15), wooden(kit, 2 * half - 2 * FRAME, FRAME, 0.075, 0, MID + s * (HIGH / 2 - FRAME / 2), z, -0.15));
    wood.push(wooden(kit, 0.05, HIGH - 2 * FRAME - 0.01, 0.016, 0, MID, z + 0.041, 0.12));
    // Riegelstange mit Griff in der Mitte und drei Führungen
    iron.push(kit.place(kit.lathe([[0, 0], [0.006, 0], [0.006, HIGH - 0.13], [0, HIGH - 0.13]], { segments: 8, bevel: 0 }), { at: [0, low + 0.065, z + 0.06] }));
    for (const y of [low + 0.2, MID + 0.28, top - 0.2]) iron.push(kit.place(kit.bevelBox(0.034, 0.018, 0.02, { bevel: 0.003 }), { at: [0, y, z + 0.056] }));
    iron.push(kit.place(kit.bevelBox(0.036, 0.11, 0.01, { bevel: 0.003 }), { at: [0, MID - 0.12, z + 0.054] }), kit.tube([[0, MID - 0.12, z + 0.055], [0, MID - 0.12, z + 0.085], [0.02, MID - 0.13, z + 0.092], [0.1, MID - 0.135, z + 0.09]], 0.007, { bend: 0.012, bendSegments: 3, radial: 8 }));
    return kit.group(
      kit.mesh(own(kit.merge(wood)), "holz-dunkel"), kit.mesh(kit.merge(wings.flatMap((w) => w.glass)), "glas-alt", { castShadow: false }), kit.mesh(kit.merge(iron), "gusseisen"),
      kit.hotspot("hotspot-fenster", kit.place(kit.bevelBox(2 * half + 0.1, HIGH + 0.1, 0.42, { bevel: 0 }), { at: [0, MID, -0.17] })),
    );
  },
});
