// Dunkle Ecke im Lehrsaal: ein schmaler Verschlag aus Brettern, wie die Kisten gebaut. Er steht nur da, solange es dunkel ist.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { plank } from "../kisten/crate.ts";
import { smooth } from "../r01-spur-pult/film.ts";

export type Corner = { id: string; name: string; wide: number; /** wie weit die Seiten nach hinten reichen */ deep: number; boards: number; /** 0 schwarz, 1 man sieht Fugen und Maserung */ seen: number; webs: boolean };
const HIGH = 2.1, FRONT = 0.032;

/** Macht das Netz dunkel wie im Schatten. Oben und unten am dunkelsten, in Augenhöhe am hellsten. */
function shade(g: BufferGeometry, seen: number): BufferGeometry {
  const { position, color } = g.attributes;
  for (let i = 0; i < position!.count; i++) { const y = position!.getY(i), light = seen * smooth(0, 0.9, y) * smooth(HIGH + 0.1, 1.5, y); color!.setX(i, 0.9 * light); color!.setW(i, color!.getW(i) * (0.25 + 0.75 * light)); }
  g.userData.painted = true;
  return g;
}
/** Netz in der oberen Ecke: Strahlen vom Winkel aus, dazwischen durchhängende Fäden. `s` spiegelt es. */
function web(kit: Kit, s: 1 | -1, corner: V3, size: number): BufferGeometry {
  const rays = [2, 21, 39, 58, 74, 88].map((deg, i) => ({ a: (deg * Math.PI) / 180, long: size * [1, 0.82, 0.94, 0.8, 0.9, 1.05][i]! })), at = (a: number, r: number, z = 0): V3 => [corner[0] - s * Math.cos(a) * r, corner[1] - Math.sin(a) * r, corner[2] + z];
  const spokes = rays.map(({ a, long }) => kit.tube([at(a, 0), at(a, long)], 0.0011, { radial: 4 }));
  const rings = [0.24, 0.42, 0.6, 0.78, 0.93].flatMap((k) => rays.slice(1).map((ray, i) => { const from = rays[i]!, mid = (from.a + ray.a) / 2, r = (Math.min(from.long, ray.long) * k) * 0.93; return kit.tube([at(from.a, from.long * k), at(mid, r, 0.003), at(ray.a, ray.long * k)], 0.0008, { radial: 3, bend: 0.02 }); }));
  const g = kit.paint(kit.merge(...spokes, ...rings), { dirt: 0.8, tone: 0.1 });
  g.userData.painted = true;
  return g;
}

export const corner = ({ id, name, wide, deep, boards, seen, webs }: Corner) => defineAsset({
  id,
  budget: { triangles: 9000, size: [wide, HIGH, deep + 0.05], tolerance: 0.05 },
  build(kit) {
    kit.ambient(false);
    const random = kit.rng("bretter"), each = wide / boards, parts: BufferGeometry[] = [], add = (g: BufferGeometry, at: V3, rotate: V3) => parts.push(kit.place(g, { at, rotate }));
    for (let i = 0; i < boards; i++) add(kit.refine(plank(kit, HIGH - 0.03 - 0.02 * random(), each - 0.005 - 0.004 * random(), 0.02, -0.35, random), 0.35), [-wide / 2 + each * (i + 0.5), (HIGH - 0.03) / 2, FRONT - 0.01 + 0.006 * (random() - 0.5)], [0, 0, 90 + 0.35 * (random() - 0.5)]);
    for (const y of [0.32, 1.64]) add(kit.refine(plank(kit, wide - 0.01, 0.085, 0.016, -0.3, random), 0.3), [0, y, FRONT + 0.006], [0, 0, 0.5 * (random() - 0.5)]);
    add(plank(kit, wide + 0.01, 0.05, 0.05, -0.3, random), [0, HIGH - 0.025, FRONT - 0.016], [0, 0, 0]);
    for (const s of [-1, 1]) add(kit.refine(plank(kit, HIGH - 0.05, deep, 0.018, -0.5, random), 0.35), [s * (wide / 2 - 0.009), (HIGH - 0.05) / 2, FRONT - 0.02 - deep / 2], [0, s * 90, 90]);
    const meshes: Object3D[] = [kit.mesh(shade(kit.merge(...parts), seen), seen > 0.5 ? "holz-dunkel" : "gummi")];
    if (webs) meshes.push(kit.mesh(kit.merge(web(kit, 1, [wide / 2 - 0.012, HIGH - 0.055, FRONT + 0.012], 0.3), web(kit, -1, [-wide / 2 + 0.012, HIGH - 0.055, FRONT + 0.012], 0.2)), "stein", { castShadow: false }));
    return kit.group(kit.part(name, ...meshes), kit.hotspot(`hotspot-${name}`, kit.place(kit.bevelBox(wide + 0.04, HIGH + 0.03, 0.14, { bevel: 0 }), { at: [0, (HIGH + 0.03) / 2, 0] })));
  },
});
