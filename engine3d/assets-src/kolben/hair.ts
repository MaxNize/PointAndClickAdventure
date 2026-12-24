// Hochsteckfrisur: Strähnen laufen rundum vom Haaransatz in den Dutt, vorn aufgebauscht. Darauf ein großer gewickelter
// Dutt und ein kleiner Knoten, quer hindurch steckt der Bleistift.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig, SkinnedPart } from "../kit/rig.ts";
import type { V3 } from "../kit/solid.ts";
import { GLOW } from "./extras.ts";
import { at, PENCIL, u } from "./measures.ts";

const RAD = Math.PI / 180, BUN = [0, 90, -21] as const;

function strands(kit: Kit): BufferGeometry[] {
  const random = kit.rng("haar"), jitter = (v: number) => (random() * 2 - 1) * v, list: BufferGeometry[] = [], { curve1 } = kit.sdf;
  // Haaransatz je Winkel: vorn hoch, an der Schläfe bis vors Ohr, hinten tief im Nacken
  const row = curve1([[0, 113], [35, 118], [62, 143], [84, 167], [110, 184], [150, 197], [180, 200]]), wide = curve1([[0, 40], [60, 41], [90, 39.5], [130, 38], [180, 36]]), deep = curve1([[0, 35], [35, 37], [60, 39], [120, 33], [180, 31]]);
  const lock = (angle: number, width: number, lift: number, start = 0, segments = 6) => {
    const a = Math.abs(((angle + 540) % 360) - 180), s = Math.sin(angle * RAD), c = Math.cos(angle * RAD), from = row(a) + jitter(3), x0 = s * wide(a), z0 = c * deep(a) + (c > 0 ? 1 : -2);
    const points = [-1, 0.08, 0.34, 0.66, 1].map((q): V3 => {
      if (q < 0) return at(x0 * 0.74, from + 5, z0 * 0.74); // Anfang steckt im Kopf
      const t = start + (1 - start) * q, belly = Math.sin(Math.PI * Math.min(1, t * 1.06)) ** (0.8 + 0.7 * Math.max(0, c)) * lift, x = x0 + (s * 20 - x0) * t ** 1.5, z = z0 + (BUN[2] + c * 17 - z0) * t ** 1.5, y = from + (BUN[1] + 2 - from) * (1 - (1 - t) ** 1.55);
      return at(x + s * belly, y - belly * 0.25 * Math.max(0, c), z + c * belly);
    });
    list.push(kit.strand(points, { width, thick: width * 0.5, belly: 0.4, segments, sides: 5, blunt: 0.35, face: [s, 0.25, c] }));
  };
  // Vorn liegt die Rolle (`roll`), die Strähnen beginnen neben der Schläfe
  for (let i = 0; i < 20; i++) { const angle = 48 + (i / 19) * 264 + jitter(3), nape = Math.max(0, -Math.cos(angle * RAD)); lock(angle, u(15.5) * (0.9 + random() * 0.3), 11.5 + nape * 3.5 + jitter(1.2)); }
  for (let i = 0; i < 9; i++) { const angle = 58 + (i / 8) * 244 + jitter(5); lock(angle, u(11), 14 + 3.5 * Math.max(0, -Math.cos(angle * RAD)) + jitter(1), 0.12, 5); }
  // Lose Strähnen: eine Locke je Schläfe, zwei im Nacken. Mehr Zeit für die Frisur war nicht
  const curl = (points: V3[], width: number, face: V3) => list.push(kit.strand(points, { width, thick: width * 0.55, belly: 0.3, segments: 7, sides: 5, face }));
  for (const s of [-1, 1]) {
    curl([at(s * 41, 130, 21), at(s * 50, 150, 25), at(s * 47.5, 172, 28), at(s * 51, 186, 24), at(s * 48, 194, 25)], u(7), [s, 0, 0.4]);
    curl([at(s * 13, 194, -36), at(s * 15, 212, -35), at(s * 11, 226, -28), at(s * 14, 235, -29)], u(4.8), [0, 0, -1]);
  }
  return list;
}

/** Gewickelter Haarknoten: Wülste laufen schräg um die Achse. */
function buns(kit: Kit, rig: Rig): BufferGeometry[] {
  const { sdf } = kit, coil = (center: V3, radii: V3, count: number, height: number, lean: number) => sdf.bump(sdf.egg(center, radii, [lean, 0, 0]), (x, y, z) => {
    const a = Math.atan2(x - center[0], z - center[2]), h = (y - center[1]) / radii[1], wave = Math.abs(Math.sin((a * count) / 2 + h * 2.3));
    return u(height) * (wave ** 0.7 - 0.6) * Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(h)) ** 3));
  });
  // Aufgebauschte Rolle über der Stirn, die Haare laufen fächerförmig zum Dutt
  const roll = sdf.bump(sdf.egg(at(0, 117, 8), [u(48), u(26), u(42.5)], [6, 0, 0]), (x, y, z) => { const a = Math.atan2(x, z - u(BUN[2] - 10)); return u(2.4) * (Math.abs(Math.sin(a * 13 + 0.6 * Math.sin(a * 5) + (y - at(0, 110, 0)[1]) * 4)) ** 0.6 - 0.65); });
  const options = { cell: 0.0085, tolerance: 0.0007, min: 0.0062, max: 0.015 };
  return [
    sdf.body(rig, [{ on: "head", shape: roll }], { cell: 0.0085, tolerance: 0.0009, min: 0.0068, max: 0.019, scale: (_, y, z) => (y < at(0, 131, 0)[1] || z < u(-8) ? 3 : 1) }),
    sdf.body(rig, [{ on: "head", shape: coil(at(0, 81, -23), [u(33.5), u(24), u(31)], 9, 3.4, -8) }, { on: "head", shape: sdf.egg(at(0, 100, -20), [u(28), u(14), u(27)]), k: 0.006 }], options),
    sdf.body(rig, [{ on: "head", shape: coil(at(0, 50.5, -34), [u(17.5), u(18.5), u(16.5)], 7, 2.6, -14) }], options),
  ];
}

export const hair = (kit: Kit, rig: Rig): SkinnedPart[] => [...strands(kit).map((g): SkinnedPart => [rig.attach(g, "head"), "figur"]), ...buns(kit, rig).map((g): SkinnedPart => [g, "figur"])];

/** Sechskantiger Bleistift von `end` nach `tip`: Er leuchtet samt Spitze, die Hülse am Ende ist Kupferblech. */
export function pencil(kit: Kit, rig: Rig, bone: string, end: V3, tip: V3): SkinnedPart[] {
  const d = tip.map((v, i) => v - end[i]) as unknown as V3, length = Math.hypot(...d), r = PENCIL.radius, place = { at: end, up: d };
  const cone = kit.lathe([[0, length - 0.034], [r * 0.98, length - 0.034], [r * 0.22, length - 0.004], [0, length]], { segments: 9, bevel: 0 });
  const shaft = kit.place(kit.extrude(kit.circle(r, 6), { depth: length - 0.06, bevel: 0.0012, segments: 1, rim: 0 }), { rotate: [-90, 0, 0], at: [0, 0.026, 0] });
  const cap = kit.lathe([[0, 0], [r * 0.8, 0], [r * 1.02, 0.004], [r * 1.02, 0.014], [r * 1.14, 0.0165], [r * 1.14, 0.0275], [0, 0.0275]], { segments: 10, bevel: 0.0008, bevelSegments: 1 });
  return [[rig.attach(kit.place(shaft, place), bone), GLOW], [rig.attach(kit.place(cone, place), bone), GLOW], [rig.attach(kit.place(cap, place), bone), "kupfer"]];
}
