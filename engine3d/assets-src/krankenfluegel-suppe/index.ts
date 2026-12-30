// Ein tiefer Teller Rübensuppe auf einem Schemel neben dem Bett, der Löffel liegt schon darin. Ursprung: Mitte am Boden.
import { defineAsset } from "../kit/index.ts";
import { put, shelve, stack } from "../kit/stores.ts";
import { broth, enamel, leg, pale, spoon, vessel } from "../krankenfluegel-schreibtisch/things.ts";

const SEAT = 0.455;
export default defineAsset({
  id: "krankenfluegel-suppe",
  budget: { triangles: 8000, size: [0.32, 0.52, 0.32], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.16, growth: 0.06, ground: true, wall: false });
    const seat = pale(kit, kit.place(kit.refine(kit.lathe([[0, 0], [0.135, 0], [0.147, 0.006], [0.15, 0.016], [0.145, 0.026], [0.135, 0.03], [0, 0.029]], { segments: 40, bevel: 0, crease: 45 }), 0.05), { at: [0, SEAT - 0.03, 0] }), 0.05);
    const feet = [30, 150, 270].map((deg) => { const a = (deg * Math.PI) / 180, at = (r: number, y: number): [number, number, number] => [Math.cos(a) * r, y, Math.sin(a) * r]; return pale(kit, leg(kit, at(0.085, SEAT - 0.025), at(0.135, 0.004)), -0.12); });
    const rungs = [30, 150, 270].map((deg) => { const p = (d: number): [number, number, number] => [Math.cos((d * Math.PI) / 180) * 0.118, 0.16, Math.sin((d * Math.PI) / 180) * 0.118]; return pale(kit, kit.tube([p(deg), p(deg + 120)], 0.0075, { radial: 7 }), -0.2); });
    const plate = enamel(kit, vessel(kit, [[0.05, 0], [0.055, 0.0025], [0.066, 0.009], [0.08, 0.027], [0.088, 0.032], [0.106, 0.037], [0.1115, 0.0395]], { wall: 0.0024, segments: 48 }), { rim: 0.0392, seed: 12, chips: 0.78 });
    const dish = stack({ stein: [plate], "eisen-matt": [kit.place(spoon(kit, 0.18), { at: [0.052, 0.034, 0.012], rotate: [0, -24, 11] })] }, broth(kit, 0.079, 0.0265, "teller", 13));
    return kit.group(kit.part("r08-suppe", ...shelve(kit, stack({ holz: [seat, ...feet, ...rungs] }, put(kit, dish, { at: [-0.006, SEAT + 0.0002, 0.008] }))), kit.hotspot("hotspot-suppe", kit.place(kit.bevelBox(0.34, 0.6, 0.34, { bevel: 0 }), { at: [0, 0.3, 0] }))));
  },
});
