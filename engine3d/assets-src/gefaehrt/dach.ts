// Dachlast: Galerie aus Messingrohr, darauf ein großer und ein kleiner Koffer und eine gerollte Decke, mit Riemen verzurrt.
// Zusammen ergibt das den flachen Aufsatz der Vorlage: unten 1,16 m, oben 1 m lang, 18 cm hoch.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { CABIN } from "./masse.ts";

const FLOOR = CABIN.top + 0.022, MID = 0.08;

/** Koffer: Leder über Holz, Kanten mit Leisten, Ecken aus Messing, zwei Schnallenriemen */
function trunk(kit: Kit, [w, h, d]: V3, [x, y, z]: V3, turn: number): { leather: BufferGeometry[]; wood: BufferGeometry[]; brass: BufferGeometry[] } {
  const put = (g: BufferGeometry) => kit.place(g, { at: [x, y + h / 2, z], rotate: [0, turn, 0] }), corners = [1, -1].flatMap((a) => [1, -1].flatMap((b) => [1, -1].map((c): V3 => [(a * w) / 2, (b * h) / 2, (c * d) / 2])));
  const body = kit.deform(kit.refine(kit.bevelBox(w, h, d, { bevel: 0.012 }), 0.11), (p) => { if (p.y > 0) p.y += 0.012 * Math.cos((p.x / w) * Math.PI) * Math.cos((p.z / d) * Math.PI); });
  const slats = [-0.32, 0, 0.32].map((s) => kit.place(kit.bevelBox(w * 1.004, 0.01, 0.028, { rim: 0 }), { at: [0, h / 2 + 0.008, s * d] })).concat([1, -1].map((s) => kit.place(kit.bevelBox(w * 1.01, 0.022, 0.01, { rim: 0 }), { at: [0, h * 0.14, (s * d) / 2] })));
  const belts = [-0.27, 0.27].map((s) => kit.place(kit.tube(kit.roundCorners([[-d / 2 - 0.004, -h / 2], [d / 2 + 0.004, -h / 2], [d / 2 + 0.004, h / 2 + 0.018], [-d / 2 - 0.004, h / 2 + 0.018]], 0.014).map(([a, b]): V3 => [s * w, b, a]), 0.012, { closed: true, profile: kit.rect(0.006, 0.028, 0.002), normal: [1, 0, 0] }), {}));
  const caps = corners.map((c) => kit.place(kit.bevelBox(0.042, 0.042, 0.042, { bevel: 0.01, rim: 0 }), { at: c.map((v) => v * 1 - Math.sign(v) * 0.016) as unknown as V3 })), locks = [-0.27, 0.27].map((s) => kit.place(kit.bevelBox(0.036, 0.03, 0.01, { rim: 0 }), { at: [s * w, h * 0.14, d / 2 + 0.009] }));
  return { leather: [body, ...belts].map(put), wood: slats.map(put), brass: [...caps, ...locks].map(put) };
}

function rack(kit: Kit): BufferGeometry[] {
  const w = 0.31, half = 0.56, bar = (y: number, r: number) => kit.tube(kit.roundCorners([[-w, -half], [w, -half], [w, half], [-w, half]], 0.09, { segments: 5 }).map(([x, z]): V3 => [x, y, z + MID]), r, { closed: true, radial: 8 });
  const posts = [-0.5, -0.17, 0.17, 0.5].flatMap((z) => [w, -w].map((x) => kit.tube([[x, CABIN.top - 0.05, z + MID], [x, FLOOR + 0.075, z + MID]], 0.0065, { radial: 7 })));
  const slats = [-0.42, -0.21, 0, 0.21, 0.42].map((z) => kit.place(kit.bevelBox(2 * w, 0.012, 0.035, { rim: 0 }), { at: [0, FLOOR - 0.008, z + MID] }));
  return [bar(FLOOR, 0.008), bar(FLOOR + 0.075, 0.009), ...posts, ...slats];
}

/** Gerollte Decke mit sichtbarer Spirale an den Enden */
function blanket(kit: Kit, z: number): { cloth: BufferGeometry; leather: BufferGeometry[] } {
  const r = 0.068, spiral = Array.from({ length: 50 }, (_, i): [number, number] => { const t = i / 49, a = t * 2 * Math.PI * 3.2; return [(0.012 + (r - 0.014) * t) * Math.cos(a), (0.012 + (r - 0.014) * t) * Math.sin(a)]; });
  const roll = kit.tube(spiral.map(([y, w]): V3 => [0, FLOOR + r + y, z + w]), 0.27, { profile: kit.rect(0.013, 0.54, 0.004), normal: [1, 0, 0] });
  return { cloth: roll, leather: [-0.17, 0.17].map((x) => kit.tube(kit.ring(r + 0.007, 24, { axis: "x", center: [x, FLOOR + r, z] }), 0.01, { closed: true, profile: kit.rect(0.006, 0.026, 0.002), normal: [1, 0, 0] })) };
}

export function dach(kit: Kit): Object3D[] {
  const big = trunk(kit, [0.5, 0.155, 0.56], [0.0, FLOOR, 0.25], 0), small = trunk(kit, [0.42, 0.125, 0.3], [0.02, FLOOR, -0.22], 4), roll = blanket(kit, -0.44);
  const rope = [0.42, 0.06, -0.2].map((z) => kit.cord([[-0.31, FLOOR + 0.07, z], [-0.255, FLOOR + (z < 0 ? 0.142 : 0.182), z + 0.012], [0, FLOOR + (z < 0 ? 0.153 : 0.194), z + 0.02], [0.255, FLOOR + (z < 0 ? 0.142 : 0.182), z + 0.008], [0.31, FLOOR + 0.07, z]], { radius: 0.0065 }));
  return [
    kit.mesh(kit.merge(...rack(kit), ...big.brass, ...small.brass), "messing"), kit.mesh(kit.paintWear(kit.merge(...big.leather, ...small.leather, ...roll.leather), { amount: 0.8, radius: 0.03 }), "leder"),
    kit.mesh(kit.merge(...big.wood, ...small.wood), "holz"), kit.mesh(kit.merge(roll.cloth, ...rope), "stoff"),
  ];
}
