// Die sechs Griffe. Jeder hat seinen eigenen Umriss, damit man sie auch ohne Farbe auseinanderhält. Alle liegen in XY um den Ursprung,
// +Z zeigt zur Hand. `stem` ist die Nabe, die auf der Spindel sitzt.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";

const hub = (kit: Kit, r: number, back: number, front: number, segments = 18): BufferGeometry =>
  kit.place(kit.lathe([[0, -back], [r * 0.8, -back], [r, -back * 0.5], [r, front * 0.6], [r * 0.72, front], [0, front]], { segments, bevel: 0.0012, bevelSegments: 1 }), { rotate: [90, 0, 0] });
const spokes = (kit: Kit, count: number, line: (kit: Kit) => BufferGeometry, start = 0) => Array.from({ length: count }, (_, i) => kit.place(line(kit), { rotate: [0, 0, start + (360 / count) * i] }));
const wheel = (kit: Kit, r: number, thick: number, segments = 40, radial = 10): BufferGeometry => kit.tube(kit.ring(r, segments, { axis: "z" }), thick, { closed: true, radial });

/** Silber: feiner Ring mit gedrechseltem Steg */
export function hoop(kit: Kit): BufferGeometry[] {
  const steg: V2[] = [[0, -0.086], [0.006, -0.086], [0.0045, -0.06], [0.0085, -0.04], [0.005, -0.028], [0.011, 0], [0.005, 0.028], [0.0085, 0.04], [0.0045, 0.06], [0.006, 0.086], [0, 0.086]];
  return [wheel(kit, 0.09, 0.0068, 44), kit.place(kit.lathe(steg, { segments: 14, bevel: 0, crease: 60 }), { rotate: [0, 0, 90] }), hub(kit, 0.017, 0.02, 0.014)];
}
/** Zinn: Flügelmutter mit zwei breiten Ohren */
export function wings(kit: Kit): BufferGeometry[] {
  const half: V2[] = [[0.012, -0.017], [0.045, -0.021], [0.078, -0.036], [0.101, -0.027], [0.108, 0.006], [0.094, 0.036], [0.066, 0.041], [0.038, 0.024], [0.012, 0.018]];
  const outline = kit.curve([...half, ...half.map(([x, y]): V2 => [-x, -y])], 4);
  return [kit.extrude(outline, { depth: 0.015, bevel: 0.0045, segments: 2, rim: 0.004, center: true }), hub(kit, 0.023, 0.022, 0.017)];
}
/** Messing: Handrad mit fünf geschwungenen Speichen */
export function handwheel(kit: Kit): BufferGeometry[] {
  const arm = (k: Kit) => k.tube([[0.01, 0, 0], [0.04, 0.012, 0.004], [0.068, 0.008, 0.002], [0.096, -0.004, 0]], 0.0062, { bend: 0.03, radial: 8, taper: (t) => 1.15 - 0.4 * t });
  return [wheel(kit, 0.098, 0.0105), ...spokes(kit, 5, arm, 90), hub(kit, 0.02, 0.02, 0.016)];
}
/** Kupfer: Kreuzgriff, die Enden kugelig und abgegriffen */
export function cross(kit: Kit): { arms: BufferGeometry[]; hub: BufferGeometry } {
  const arm: V2[] = [[0, 0.004], [0.0125, 0.004], [0.0095, 0.03], [0.0085, 0.055], [0.0115, 0.073], [0.0165, 0.086], [0.0175, 0.096], [0.0135, 0.107], [0.006, 0.112], [0, 0.1125]];
  return { arms: spokes(kit, 4, (k) => k.lathe(arm, { segments: 18, bevel: 0, crease: 60 }), 20), hub: hub(kit, 0.023, 0.021, 0.017, 24) };
}
/** Eisen: schweres Rad mit drei flachen Speichen und Vierkantmutter */
export function heavy(kit: Kit): BufferGeometry[] {
  const arm = (k: Kit) => k.place(k.bevelBox(0.1, 0.03, 0.014, { bevel: 0.003, segments: 1, rim: 0 }), { at: [0.06, 0, 0] });
  const nut: V3 = [0, 0, 0.024];
  return [wheel(kit, 0.114, 0.0165, 40, 12), ...spokes(kit, 3, arm, 90), hub(kit, 0.032, 0.026, 0.018), kit.place(kit.bevelBox(0.026, 0.026, 0.02, { bevel: 0.002, segments: 1, rim: 0 }), { at: nut, rotate: [0, 0, 24] })];
}
/** Blei: ein dicker gegossener Klumpen mit vier weichen Buckeln, ohne Kante */
export function lump(kit: Kit): BufferGeometry[] {
  const outline = Array.from({ length: 48 }, (_, i): V2 => { const a = (i / 48) * 2 * Math.PI, r = 0.081 + 0.016 * Math.cos(4 * a); return [Math.cos(a) * r, Math.sin(a) * r]; });
  return [kit.place(kit.extrude(outline, { depth: 0.046, bevel: 0.019, segments: 4, rim: 0.012, center: true }), { at: [0, 0, 0.004] })];
}
