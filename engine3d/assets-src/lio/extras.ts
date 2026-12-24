// Was an Lio leuchtet und wovon man ihn wiedererkennt: Brille, Schal, Volontärsausweis.
import { Vector3 } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig, SkinnedPart, Weights } from "../kit/rig.ts";
import type { V3 } from "../kit/solid.ts";
import { at, u, Y } from "./measures.ts";

export const GLOW = "leuchten-lio" as const;

/** Runde Brille. Die Gläser sind gewölbt und leicht zur Seite gedreht, damit sie auch im Profil leuchten. */
export function glasses(kit: Kit, rig: Rig): SkinnedPart[] {
  const parts: SkinnedPart[] = [], add = (g: Parameters<Rig["attach"]>[0], material: SkinnedPart[1]) => parts.push([rig.attach(g, "head"), material]);
  const lens = kit.lathe([[0, -0.006], [u(15), -0.003], [u(15), 0.001], [u(11), 0.0062], [u(6), 0.0088], [0, 0.0098]], { segments: 22, bevel: 0 });
  const rim = kit.tube(kit.ring(u(16.4), 22, { axis: "y" }), 0.0042, { closed: true, radial: 6 });
  for (const s of [-1, 1]) {
    const place = { at: at(s * 24, 146, 60), up: [s * 0.36, 0.03, 1] as V3 };
    add(kit.place(lens, place), GLOW);
    add(kit.place(rim, place), "figur");
    const hinge = at(s * 40, 143, 53), ear = at(s * 56.5, 141, 4), tip = at(s * 55, 152, -12);
    add(kit.tube([hinge, at(s * 54, 142, 36), ear], 0.0036, { bend: 0.02, bendSegments: 4, radial: 6 }), GLOW);
    add(kit.tube([at(s * 38.5, 143.5, 55), hinge, at(s * 46, 142.5, 47)], 0.0052, { radial: 6 }), "figur");
    add(kit.tube([ear, tip], 0.0038, { radial: 6 }), "figur");
  }
  add(kit.tube([at(-9, 144, 65), at(-4, 140, 68), at(4, 140, 68), at(9, 144, 65)], 0.0038, { bend: 0.008, bendSegments: 3, radial: 6 }), "figur");
  return parts;
}

/** Schal: zweimal locker um den Hals, ein Ende fällt vorn über die Brust, das andere über dieselbe Schulter nach hinten. */
export function scarf(kit: Kit, rig: Rig): SkinnedPart[] {
  const parts: SkinnedPart[] = [], { sdf } = kit, { curve1 } = sdf;
  const loop = (row: number, rx: number, front: number, back: number, r: number, tilt: number, lean: number) => {
    const points = Array.from({ length: 17 }, (_, i): V3 => { const a = (i / 16) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); return at(s * rx, row + c * tilt + s * lean, c > 0 ? c * front - 2 : c * back - 2); });
    // Längsfalten: Der Stoff ist um seine eigene Mitte gerafft
    const roll = sdf.squash(sdf.limb(points, points.map((_, i) => u(r + 1.1 * Math.sin(i * 1.9 + row))), 0.006), at(0, row, 0), [0, 1, 0], 1.35);
    return sdf.bump(roll, (x, y, z) => { const a = Math.atan2(x / rx, z / (z > 0 ? front : back)), mid = Y(row + Math.cos(a) * tilt + Math.sin(a) * lean), out = Math.hypot(x, z) - u(Math.hypot(Math.sin(a) * rx, Math.cos(a) * (z > 0 ? front : back))); return 0.0016 * Math.sin(Math.atan2(y - mid, out) * 5 + a * 2.5); });
  };
  parts.push([sdf.body(rig, [
    { on: "chest", skin: { chest: 0.75, neck: 0.25 }, shape: loop(249, 30, 31, 26, 8, 5, 3) },
    { on: "chest", skin: { chest: 0.4, neck: 0.6 }, shape: loop(234, 26, 28, 22, 7.5, 4, -4), k: 0.006 },
    { on: "chest", skin: { chest: 0.9, neck: 0.1 }, shape: sdf.limb([at(16, 240, 27), at(25, 250, 32), at(28, 262, 33)], [u(7), u(8.4), u(7)], 0.01), k: 0.01 },
    { on: "chest", skin: { chest: 0.9, neck: 0.1 }, shape: sdf.limb([at(22, 238, -8), at(29, 246, -20), at(30, 258, -28)], [u(7), u(8), u(7)], 0.01), k: 0.01 },
  ], { cell: 0.0085, tolerance: 0.001, min: 0.007, max: 0.019, soften: 3 }), "figur-hell"]);

  const ends = [
    { name: "scarf_0", x: curve1([[250, 27], [392, 28]]), z: curve1([[246, 33], [262, 40], [285, 42.5], [318, 46], [360, 46], [396, 46]]), stripes: [364, 377], last: 393, face: 1 },
    { name: "scarf_1", x: curve1([[250, 30], [392, 24]]), z: curve1([[246, -23], [262, -34], [285, -39], [320, -42], [360, -49], [396, -57]]), stripes: [360, 374], last: 390, face: -1 },
  ];
  for (const e of ends) {
    const rows = [254, 300, 346, e.last + 8], names = rig.chain(e.name, "chest", rows.map((r) => at(e.x(r), r, e.z(r))), 0.05), half = (row: number) => 11 + (row - 250) / 70;
    const skin = (row: number): Weights => rig.weigh(e.name, new Vector3(...at(e.x(row), row, e.z(row))));
    const strip = (from: number, to: number, nu: number, nv: number, thick: number, out: number, wide: number) => kit.cloth({
      u: nu, v: nv, thick,
      at: (t, v) => { const w = (t - 0.5) * 2 * e.face, row = from + v * (to - from) + w * -1.6; return at(e.x(row) + w * half(row) * wide, row, e.z(row) + e.face * (out + Math.cos(w * 2.4) * 1.6 - 1.2)); },
      skin: (_, v) => skin(from + v * (to - from)),
    });
    const [a, b] = rig.sew(strip(250, e.last, 5, 12, 0.007, 0, 1));
    parts.push([a, "figur-hell"], [b, "figur-hell"]);
    for (const row of e.stripes) { const [c, d] = rig.sew(strip(row - 2.6, row + 2.6, 5, 1, 0.0098, 0, 1.03)); parts.push([c, GLOW], [d, GLOW]); }
    // Fransen: feste Zöpfe am letzten Glied
    for (let i = 0; i < 5; i++) { const w = -0.8 + i * 0.4, row = e.last - w * 1.6 * e.face, x = e.x(row) + w * half(row), z = e.z(row) + e.face * (Math.cos(w * 2.4) * 1.6 - 1.2); parts.push([rig.attach(kit.strand([at(x, row - 3, z), at(x + w * 0.8, row + 6, z), at(x + w * 1.6 + (i % 2 ? 0.8 : -0.8), row + 14 - (i % 2) * 3, z + e.face * 0.6)], { width: u(5), thick: u(3.4), segments: 3, sides: 5, face: [0, 0, 1], blunt: 0.15 }), { [names[2]]: 1 }), "figur-hell"]); }
  }
  return parts;
}

/** Ausweis an der Brusttasche, auf der Seite ohne Schal. */
export function badge(kit: Kit, rig: Rig): SkinnedPart[] {
  const lean: V3 = [-9, -26, 0], hold = rig.weigh("spine", new Vector3(...at(-37, 312, 30)));
  const card = kit.place(kit.bevelBox(u(11), u(29), 0.004, { bevel: 0.0018, segments: 1, rim: 0 }), { at: at(-36, 300, 36.5), rotate: lean });
  const pocket = kit.place(kit.bevelBox(u(26), u(19), 0.007, { bevel: 0.0025, segments: 1, rim: 0 }), { at: at(-36.5, 320, 37), rotate: lean }), flap = kit.place(kit.bevelBox(u(28), u(5), 0.0095, { bevel: 0.0025, segments: 1, rim: 0 }), { at: at(-36.5, 312.5, 37), rotate: lean });
  return [[rig.attach(card, hold), GLOW], [rig.attach(pocket, hold), "figur-hell"], [rig.attach(flap, hold), "figur-hell"]];
}
