// Kopf der Kupferfigur: Haube wie der Helm eines Destillierkolbens, der Schwanenhals biegt sich zur Seite und endet in
// einem Tropfen. Unten ein Kranz aus Perlen, der nur in den Blütenkragen passt. Generationen von Prüflingen haben das
// Gesicht glatt gerieben, lesen kann es niemand mehr.
import type { Kit, V2, V3 } from "../kit/index.ts";
import type { SculptPart } from "../kit/sculpt.ts";
import type { Shape } from "../kit/shapes.ts";
import { headParts } from "../kit/statue.ts";
import { FIT, flow, sign, smooth, torus, type Piece } from "./aufbau.ts";

/** Höhe des Kopfs über der Halsebene (Mitte zwischen den Ohren). */
const EARS = 0.198;
const DOME = { at: [0, 0.292, -0.014] as V3, r: [0.134, 0.118, 0.134] as V3 };

/** Mittellinie des Schwanenhalses. */
const SWAN: V3[] = [[0, 0.39, -0.02], [0.004, 0.45, -0.03], [0.03, 0.51, -0.036], [0.085, 0.54, -0.03], [0.14, 0.52, -0.016], [0.17, 0.465, -0.002], [0.178, 0.41, 0.006]];

/** Haar im Nacken, in weichen Wellen. */
function hair({ sdf }: Kit): SculptPart[] {
  const wave: Shape = (x, y, z) => 0.005 * Math.sin(16 * Math.atan2(x, -z) + 30 * y) * smooth(0.02, -0.03, z);
  return [{ shape: sdf.bump(sdf.egg([0, 0.172, -0.044], [0.122, 0.142, 0.096]), wave), k: 0.008 }];
}

/** Korkenzieherlocken unter der Krempe: je Seite drei, die vorderen länger. Mittellinie, Radius der Windung, Umläufe. */
const CURLS: [points: V3[], wide: number, turns: number][] = [
  [[[0.108, 0.262, 0.05], [0.124, 0.2, 0.062], [0.118, 0.13, 0.066], [0.128, 0.06, 0.074]], 0.0125, 4.5],
  [[[0.124, 0.262, 0.012], [0.142, 0.19, 0.022], [0.136, 0.12, 0.028], [0.146, 0.074, 0.03]], 0.0125, 4],
  [[[0.124, 0.262, -0.03], [0.14, 0.19, -0.03], [0.134, 0.13, -0.026], [0.138, 0.085, -0.03]], 0.0125, 3.5],
];
function curls(kit: Kit): Piece {
  const n = 56, all = CURLS.flatMap(([points, wide, turns]) => [-1, 1].map((side) => {
    const path = flow(points, n).map(([x, y, z], i): V3 => {
      const t = i / n, a = side * t * turns * 2 * Math.PI, r = wide * smooth(0, 0.12, t) * (1 - 0.35 * t);
      return [side * x + Math.sin(a) * r, y, z + Math.cos(a) * r];
    });
    return kit.tube(path, 0.0135, { radial: 9, taper: (t: number) => 1 - 0.72 * smooth(0.55, 1, t) });
  }));
  const g = kit.paintWear(kit.merge(...all), { amount: 0.4 });
  return [kit.paint(kit.paint(g, { tone: 0.4 }), { wear: 0.8, where: (_, m) => smooth(0.3, 0.9, m[2]) }), "kupfer"];
}

function hat({ sdf }: Kit): SculptPart[] {
  return [
    { shape: sdf.egg(DOME.at, DOME.r), k: 0.003 },
    { shape: torus([0, 0.262, -0.008], 0.131, 0.019, -0.16), k: 0.014 },
    { shape: sdf.limb(flow(SWAN, 18), Array.from({ length: 19 }, (_, i) => 0.068 - 0.052 * (i / 18) ** 0.62), 0.012), k: 0.03 },
    { shape: torus([0, 0.4, -0.021], 0.067, 0.0095), k: 0.006 }, { shape: torus([0, 0.417, -0.023], 0.0585, 0.0065), k: 0.005 },
    { shape: sdf.egg([0.179, 0.382, 0.006], [0.023, 0.03, 0.023]), k: 0.008 },
  ];
}

/** Perlenkranz am Hals: das Gegenstück zum Blütenkragen. */
function beads(kit: Kit): Piece {
  const n = 18, r = FIT.kupfer.head - 0.0108, pearl = kit.lathe([[0, -0.0115], [0.0066, -0.0094], [0.0108, -0.004], [0.0108, 0.004], [0.0066, 0.0094], [0, 0.0115]], { segments: 10, bevel: 0 });
  const all = Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return kit.place(pearl, { at: [Math.sin(a) * r, 0.013, Math.cos(a) * r] }); });
  const ring = kit.lathe([[0, 0], [0.064, 0], [0.066, 0.004], [0.066, 0.024], [0.058, 0.034], [0, 0.034]], { segments: 40, bevel: 0.002 });
  return [kit.paint(kit.merge(ring, ...all), { wear: 0.7, dirt: 0.08 }), "kupfer"];
}

export function copperHead(kit: Kit): Piece[] {
  const { sculpt, sdf } = kit;
  const face = sculpt.posed(sculpt.join(headParts(kit)), [0, EARS, 0]);
  const form = sculpt.join([{ shape: face }, { shape: sdf.limb([[0, 0.012, -0.008], [0, 0.11, -0.012]], [0.05, 0.05], 0.01), k: 0.02 }, ...hair(kit), ...hat(kit)]);
  const g = sculpt.mesh(form, { min: [-0.18, 0.006, -0.17], max: [0.22, 0.62, 0.17], cell: 0.0075, triangles: 17000, weight: (_, y, z) => (z > 0.06 && y < 0.27 && y > 0.05 ? 2.5 : 1) });
  kit.paint(kit.paintWear(g, { amount: 0.5, dirt: 0.25 }), { tone: 0.4 });
  // Nase, Stirn und Wangen blank gerieben, unter der Krempe und im Haar sitzt Grünspan
  kit.paint(g, { wear: 0.85, where: ([, y, z], n) => (y < 0.25 && y > 0.06 && z > 0.075 ? smooth(0.1, 0.8, n[2]) : 0) });
  kit.paint(g, { dirt: 0.85, where: ([, y, z], n) => 0.7 * smooth(0.2, 0.23, y) * smooth(0.268, 0.25, y) * smooth(0, -0.6, n[1]) + (z < -0.03 && y < 0.24 && y > 0.04 ? 0.55 * smooth(0.3, -0.5, n[1]) : 0) });
  kit.paint(g, { dirt: 0.8, where: ([x, y, z]) => 0.8 * smooth(0.016, 0.004, Math.abs(y - 0.384)) * smooth(0.1, 0.085, Math.hypot(x, z + 0.02)) });
  const dome = ([u, v]: V2): V3 => { const y = 0.332 + v, k = 1 - (u / DOME.r[0]) ** 2 - ((y - DOME.at[1]) / DOME.r[1]) ** 2; return [u, y, DOME.at[2] + DOME.r[2] * Math.sqrt(Math.max(0, k)) + 0.0014]; };
  return [[g, "kupfer"], [sign(kit, "kupfer", 0.076, 0.0044, dome), "kupfer"], beads(kit), curls(kit)];
}
