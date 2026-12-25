// Schemel neben Reginas Bett, tagsüber leer. Abends stellt Vita die Box ihrer Mutter darauf, deshalb trägt er deren
// Klickkörper: So bleibt die Box ein Gegenstand, der auch anderswo stehen kann. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { spindle, walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Oberkante der Sitzfläche, darauf steht die Box */
export const SEAT = 0.24;
const THICK = 0.026;

/** Drei Beine, gespreizt, die Zapfen stehen oben verkeilt durch die Platte */
function legs(kit: Kit): BufferGeometry[] {
  const long = 0.2375, turned: V2[] = [[0, 0], [0.0105, 0], [0.0135, 0.004], [0.0125, 0.05], [0.017, 0.105], [0.0175, 0.118], [0.0145, 0.126], [0.0178, 0.134], [0.0165, 0.146], [0.012, 0.2], [0.011, 0.214], [0.011, long], [0, long]];
  return [30, 150, 270].flatMap((deg) => {
    const a = (deg * Math.PI) / 180, foot: V3 = [Math.cos(a) * 0.128, 0.0015, Math.sin(a) * 0.105], head: V3 = [Math.cos(a) * 0.088, SEAT, Math.sin(a) * 0.07], up: V3 = [head[0] - foot[0], head[1] - foot[1], head[2] - foot[2]];
    const wedge = kit.place(kit.bevelBox(0.019, 0.002, 0.0026, { bevel: 0, rim: 0 }), { at: [head[0], SEAT + 0.0011, head[2]], rotate: [0, -deg + 90, 0] });
    return [walnut(kit, kit.place(spindle(kit, kit.curve(turned, 2), 20), { at: foot, up }), 0.1, { wear: 0.6 }), walnut(kit, wedge, 0.5)];
  });
}

/** Platte aus zwei Brettern, vom Sitzen und Draufsteigen gemuldet und an den Rändern hell gewetzt */
function seat(kit: Kit): BufferGeometry {
  const round = (s: 1 | -1): V2[] => [...Array.from({ length: 19 }, (_, i): V2 => { const a = ((-90 + i * 10) * Math.PI) / 180; return [s * (Math.cos(a) * 0.165 + 0.0004), s * Math.sin(a) * 0.135]; })];
  const halves = ([1, -1] as const).map((s) => kit.uv(kit.place(kit.refine(kit.extrude(round(s), { depth: THICK, bevel: 0.0045, segments: 3, rim: 0.008 }), 0.016), { rotate: [-90, 0, 0], at: [0, SEAT - THICK, 0] }), "grain", { along: "z" }));
  const worn = halves.map((g, i) => kit.paint(walnut(kit, g, i ? 0.2 : 0.05, { wear: 0.7 }), { wear: 0.55, where: ([x, y, z]) => (y > SEAT - 0.004 ? Math.max(0, 1 - Math.hypot(x / 0.15, (z - 0.03) / 0.12)) * (0.4 + 0.8 * kit.noise(x * 30, 1, z * 9)) : 0) }));
  return kit.merge(worn);
}

export default defineAsset({
  id: "schemel",
  budget: { triangles: 17500, size: [0.331, 0.242, 0.27], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.16, growth: 0.05, detail: 0.08, ground: true, wall: false });
    return kit.group(
      kit.mesh(kit.merge(legs(kit)), "holz-dunkel"),
      kit.pivot("platte", [0, 0, 0], kit.mesh(seat(kit), "holz-dunkel")),
      kit.hotspot("hotspot-box", kit.place(kit.bevelBox(0.38, 0.28, 0.27, { bevel: 0, rim: 0 }), { at: [0, SEAT + 0.05, 0] })),
    );
  },
});
