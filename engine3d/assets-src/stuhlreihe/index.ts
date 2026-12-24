// Stuhlreihe des Saals: zehn Klappstühle, die man von hinten sieht, auf dem achten hängt ein vergessener Zylinder.
// Blick zur Bühne ist −Z. Ursprung: Mitte der Reihe auf dem Boden.
import type { BufferGeometry } from "three";
import { defineAsset, type Kit } from "../kit/index.ts";
import { clapClip, joint, seat } from "./sitz.ts";
import { chair, COUNT, SEAT, seatX } from "./stuhl.ts";

/** Seidenhut, Krempe seitlich hochgebogen. Ursprung ist die Mitte der Krempe. */
function hat(kit: Kit): { silk: BufferGeometry; band: BufferGeometry } {
  const roll = (g: BufferGeometry) => kit.deform(g, (p) => { const r = Math.hypot(p.x, p.z); if (r > 0.1) p.y += 0.034 * (p.x / 0.15) ** 2 * ((r - 0.1) / 0.05) - 0.008 * (p.z / 0.15) ** 2; });
  const silk = roll(kit.lathe([[0, 0], [0.09, 0], [0.147, 0], [0.151, 0.003], [0.147, 0.007], [0.106, 0.007], [0.1, 0.014], [0.0955, 0.06], [0.0965, 0.12], [0.104, 0.165], [0.104, 0.17], [0.099, 0.174], [0, 0.178]], { segments: 30, bevel: 0 }));
  kit.paint(silk, { tone: -1 }); kit.paint(silk, { wear: 0.5, where: ([x, y]) => Math.max(0, 1 - Math.abs(y - 0.172) / 0.012) * (0.4 + 0.6 * kit.noise(x * 20, y * 9, 0)) });
  silk.userData.painted = true;
  return { silk, band: kit.lathe([[0.1, 0.0105], [0.1025, 0.012], [0.0985, 0.044], [0.0955, 0.045]], { segments: 26, bevel: 0 }) };
}

export default defineAsset({
  id: "stuhlreihe",
  budget: { triangles: 24000, size: [4.95, 1.06, 0.52], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0, detail: 0.1 });
    const random = kit.rng("reihe"), wood: BufferGeometry[] = [], cloth: BufferGeometry[] = [], brass: BufferGeometry[] = [], places = Array.from({ length: COUNT }, (_, i) => ({ x: seatX(i) + (random() - 0.5) * 0.014, z: (random() - 0.5) * 0.02, turn: (random() - 0.5) * 3.4 }));
    const rig = kit.rig({ joints: { root: { at: [0, 0, 0] }, ...Object.fromEntries(places.map((p, i) => [joint(i), { at: [p.x, SEAT.y, p.z + SEAT.z], parent: "root" }])) } });
    const seats = places.flatMap(({ x, z, turn }, i) => {
      const parts = chair(kit, i), s = seat(kit, i), put = (g: BufferGeometry) => { const out = kit.place(g, { at: [x, 0, z], rotate: [0, turn, 0] }); out.userData.painted = true; return out; };
      wood.push(...parts.wood.map(put)); cloth.push(...parts.cloth.map(put)); brass.push(...parts.brass.map(put));
      return ([["wood", "holz-dunkel"], ["cloth", "samt"]] as const).map(([key, material]) => [rig.attach(kit.place(s[key], { at: [x, SEAT.y, z + SEAT.z] }), joint(i)), material] as [BufferGeometry, "samt" | "holz-dunkel"]);
    });
    const { silk, band } = hat(kit), lean = { at: [1.19, 0.856, 0.178] as [number, number, number], scale: 0.94, rotate: [-7, 24, 11] as [number, number, number] }, own = (g: BufferGeometry) => { g.userData.painted = true; return g; };
    return kit.group(
      kit.mesh(own(kit.merge(...wood)), "holz-dunkel"),
      kit.mesh(own(kit.merge(...cloth, kit.place(silk, lean))), "samt"),
      kit.mesh(kit.merge(...brass, kit.place(band, lean)), "messing"),
      rig.build(seats),
    );
  },
  clips: () => [clapClip()],
});
