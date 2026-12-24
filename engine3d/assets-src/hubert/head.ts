// Kopf: klein, breit und tief zwischen den Schultern, Knollennase, Schiebermütze und der Walrossbart.
import type { BufferGeometry, Vector3 } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig, SkinnedPart, Weights } from "../kit/rig.ts";
import type { V3 } from "../kit/solid.ts";
import { at, rowOf, smooth, u, Y } from "./measures.ts";

const RAD = Math.PI / 180;

export function head(kit: Kit, rig: Rig): SkinnedPart[] {
  const { sdf } = kit, on = "head", section = (row: number, x: number, back: number, front: number, power = 2.4) => ({ y: Y(row), x: u(x), front: u((front - back) / 2), back: u((front - back) / 2), at: [0, u((front + back) / 2)] as [number, number], power });
  const face = sdf.body(rig, [
    { on, skin: (p): Weights => { const jaw = 0.75 * smooth(u(8), u(30), p.z) * smooth(208, 218, rowOf(p.y)); return { head: 1 - jaw, jaw }; }, shape: sdf.torso([section(228, 27, -4, 42), section(218, 41, -14, 52), section(202, 47, -21, 55), section(182, 46.5, -27, 54), section(160, 45, -28, 53), section(140, 40, -24, 46)], u(9)) },
    { on, shape: sdf.egg(at(0, 183, 59), [u(12.5), u(11.5), u(14.5)]), k: 0.024 }, // Nase
    { on, shape: sdf.limb([at(0, 166, 53), at(0, 178, 60)], [u(6.5), u(8)]), k: 0.026 },
    ...[-1, 1].map((s) => ({ on, shape: sdf.egg(at(s * 46.5, 182, 8), [u(6), u(12), u(9)], [-8, s * 22, 0] as V3), k: 0.007 })),
    ...[-1, 1].map((s) => ({ on, shape: sdf.egg(at(s * 24, 196, 44), [u(17), u(14), u(13)]), k: 0.03 })), // Wangen
    { on, shape: sdf.limb([at(-34, 211, -8), at(0, 214, -20), at(34, 211, -8)], [u(8), u(10), u(8)]), k: 0.03 }, // Speckfalte im Nacken
  ], { cell: 0.0095, tolerance: 0.0013, min: 0.009, max: 0.026, soften: 4, scale: (_x, y) => (y > Y(158) ? 2 : 1) });

  // Mütze: der weiche Teller hängt rundum über und liegt vorn auf dem Schirm
  const seam = (x: number, z: number) => Math.abs(Math.sin(Math.atan2(x, z - u(14)) * 4)) ** 0.35;
  const cap = sdf.body(rig, [
    { on, shape: sdf.torso([section(170, 48, -29, 58, 2.2), section(156, 49.5, -30, 60, 2.2)], u(2)) },
    { on, shape: sdf.bump(sdf.torso([section(161, 49, -29, 62, 2.2), section(152, 58, -35, 73, 2.2), section(141, 60.5, -36, 71, 2.2), section(128, 53, -30, 59, 2.2), section(117, 34, -14, 44, 2.1), section(113, 18, 2, 32, 2)], u(3)), (x, y, z) => -0.0042 * (1 - seam(x, z)) * smooth(Y(158), Y(148), y) + 0.0028 * Math.sin(Math.atan2(x, z) * 5 + 1) * smooth(Y(142), Y(152), y)), k: 0.008 },
    { on, shape: sdf.egg(at(0, 112.5, 16), [u(6), u(3.4), u(6)]), k: 0.004 },
  ], { cell: 0.0095, tolerance: 0.0013, min: 0.0095, max: 0.032 });
  const [top, under] = rig.sew(kit.cloth({
    u: 14, v: [0, 0.3, 0.65, 0.9, 1], thick: (_, v) => 0.009 - v * 0.003, skin: () => ({ head: 1 }), tone: () => 0.3,
    at: (t, v) => { const a = (t - 0.5) * 142 * RAD, s = Math.sin(a), c = Math.cos(a); return at(s * (47 + v * 6), 156 + v * 3 + s * s * 7 - (1 - v) * v * 5, 14 + c * (40 + v * 42)); },
  }));
  return [[face, "figur"], [cap, "figur"], [top, "figur-hell"], [under, "figur-hell"]];
}

/** Walrossbart: zwei dicke Hälften, jede hängt an einer kurzen Kette am Kopf und wippt nach. */
export function moustache(kit: Kit, rig: Rig): SkinnedPart[] {
  const { sdf } = kit, random = kit.rng("bart"), parts: SkinnedPart[] = [];
  const skin = (p: Vector3): Weights => { const w = 0.85 * smooth(u(6), u(38), Math.abs(p.x)); return { head: 1 - w, [p.x < 0 ? "bart_0_0" : "bart_1_0"]: w }; };
  /** Wie weit das Gesicht bei x vorsteht, dazu die Fülle des Barts. */
  const depth = (x: number) => 55 - 33 * (Math.abs(x) / 58) ** 1.7;
  const base: BufferGeometry = sdf.body(rig, [-1, 1].map((s) => ({ on: "head", skin, shape: sdf.limb([at(s * 3, 199, 58), at(s * 22, 201, depth(22) + 3), at(s * 42, 207, depth(42) + 3), at(s * 57, 214, depth(57) + 4)], [u(8.5), u(10), u(7.5), u(3)], 0.01), k: 0.012 })), { cell: 0.0075, tolerance: 0.0014, min: 0.009, max: 0.024 });
  parts.push([base, "figur-hell"]);
  // Strähnen fächern von der Nase nach außen, die äußeren liegen flacher
  for (const s of [-1, 1]) for (const [layer, count] of [[0, 9], [1, 7]] as const) for (let i = 0; i < count; i++) {
    const t = (i + (layer ? 0.5 : 0.2)) / count, from = 2 + t * 26, to = 5 + t ** 0.9 * 57 + (random() - 0.5) * 3, low = 225 - 10.5 * t ** 1.6 + (layer ? -3 : 0) + (random() - 0.5) * 3, out = 7.5 + layer * 2.5;
    const start = 191.5 + t * 5 + layer * 1.5, mid = (from + to) / 2 + 1.5;
    parts.push([rig.attach(kit.strand([at(s * from, start, depth(from) + out - 2), at(s * mid, start + (low - start) * 0.42, depth(mid) + out + 1.5), at(s * to, low, depth(to) + out - 3 - t * 2)], { width: u(11.5 - layer), thick: u(6), belly: 0.4, segments: 6, sides: 5, face: [s * t * 0.6, 0.15, 1], blunt: 0.12 }), skin), "figur-hell"]);
  }
  return parts;
}
