// Kopf der Zinnfigur: hoher achteckiger Hut wie der Deckel eines Zinnkrugs, gerade gestutzter Bart, unten eine achteckige
// Platte, die nur in die Fassung des Zinnkörpers passt. Auch dieses Gesicht ist abgegriffen.
import type { BufferGeometry } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { headParts } from "../kit/statue.ts";
import { FIT, sign, smooth, type Piece } from "../kupferfigur/aufbau.ts";
import { PEWTER, POLISHED } from "./koerper.ts";
import { line, prism, slab } from "./prisma.ts";

const EARS = 0.19, HAT = 0.262, TOWER: V2[] = [[HAT, 0.12], [HAT + 0.165, 0.099]];

/** Bart als Keil mit senkrechten Rillen, unten gerade abgeschnitten. */
function beard(kit: Kit): BufferGeometry {
  const n = 7, w = 0.146, front = Array.from({ length: n }, (_, i): V2[] => { const x = (i / n - 0.5) * w, s = w / n; return [[x + s * 0.06, -0.001], [x + s * 0.2, 0.0045], [x + s * 0.8, 0.0045], [x + s * 0.94, -0.001]]; }).flat();
  // Umriss von oben gesehen, y zeigt nach vorn: in der Mitte steht der Bart weiter vor als an den Backen
  const outline: V2[] = [...front.map(([x, y]): V2 => [x, y + 0.036 - x * x * 4]), [w / 2, -0.03], [-w / 2, -0.03]];
  const g = kit.place(kit.extrude(outline.reverse(), { depth: 0.112, bevel: 0.0018 }), { rotate: [90, 0, 0], at: [0, 0.128, 0.078] });
  kit.deform(g, (p) => { const k = 0.62 + 0.38 * smooth(0.01, 0.12, p.y); p.set(p.x * k, p.y, p.z + (0.128 - p.y) * 0.06); });
  kit.paint(g, { wear: 1 });
  return kit.paint(g, { wear: 0, dirt: 0.8, tone: -0.5, where: ([x, , z], m) => (m[2] > 0.2 && Math.abs(m[0]) > 0.45 && z > 0.06 && Math.abs(x) < 0.07 ? 1 : 0) });
}

const hat = (kit: Kit): BufferGeometry[] => [
  prism(kit, [[0.168, HAT - 0.006], [0.168, HAT + 0.006], [0.12, HAT + 0.016]]),
  prism(kit, [[0.129, HAT + 0.01], [0.127, HAT + 0.034]]),
  prism(kit, [[0.114, HAT + 0.148], [0.118, HAT + 0.156], [0.118, HAT + 0.172], [0.088, HAT + 0.182], [0.068, HAT + 0.204]]),
  prism(kit, [[0.024, HAT + 0.196], [0.019, HAT + 0.224], [0.033, HAT + 0.234], [0.033, HAT + 0.25], [0.004, HAT + 0.28]], { bevel: 0.002 }),
];

/** Gesicht und Hals: das einzige Weiche an dieser Figur. */
function face(kit: Kit): BufferGeometry {
  const { sculpt, sdf } = kit, form = sculpt.join([{ shape: sculpt.posed(sculpt.join(headParts(kit, 1)), [0, EARS, 0]) }, { shape: sdf.limb([[0, 0.02, -0.006], [0, 0.1, -0.012]], [0.05, 0.05], 0.01), k: 0.02 }]);
  const g = sculpt.mesh(form, { min: [-0.12, 0.006, -0.1], max: [0.12, 0.3, 0.15], cell: 0.0065, triangles: 7000, weight: (_, y, z) => (z > 0.05 && y > 0.1 && y < 0.27 ? 3 : 1) });
  kit.paint(g, { wear: 1 });
  return kit.paint(g, { dirt: 0.55, wear: 0.4, tone: -0.4, where: ([x, y, z]) => (z > 0.06 ? smooth(0.03, 0.012, Math.hypot(Math.abs(x) - 0.038, (y - EARS - 0.004) * 1.4)) * 0.9 : 0) });
}

export function tinHead(kit: Kit): Piece[] {
  const onHat = ([u, v]: V2): V3 => { const y = HAT + 0.092 + v; return [u, y, line(TOWER)(y) + 0.0014]; };
  // Haar als glatte Platten und ein gerader Nacken
  const hair = [slab(kit, [0.21, 0.2, 0.1], [0, 0.166, -0.07]), ...[-1, 1].flatMap((s) => [slab(kit, [0.03, 0.18, 0.06], [s * 0.107, 0.176, 0.034], [0, s * 12, 0]), slab(kit, [0.03, 0.194, 0.062], [s * 0.115, 0.169, -0.024], [0, s * 4, 0])])];
  const tower = prism(kit, TOWER.map(([y, r]): V2 => [r, y]), { step: 0.03 });
  const plate = prism(kit, [[FIT.zinn.head, 0], [FIT.zinn.head, 0.02], [0.06, 0.026], [0.06, 0.036]], { bevel: 0.0026 });
  return [...[face(kit), beard(kit), tower, ...hair].map((g): Piece => [g, PEWTER]), ...[...hat(kit), plate, sign(kit, "zinn", 0.094, 0.005, onHat)].map((g): Piece => [g, POLISHED])];
}
