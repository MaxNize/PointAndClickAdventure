// Ketten und Haken an der linken Wand: eine Schiene mit Haken, daran Ketten verschiedener Länge, und ein Ausleger mit Rolle. Dessen Kette
// hängt frei im Raum, an ihr erkennt man die Kreuzung. Alles Eisen, das man lesen soll, ist `eisen-matt` wie die Eimer: `stahl-blank` spiegelt
// im dunklen Raum nur Schwarz, `gusseisen` verschwindet.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

/** Eisen: dunkel, an den Kanten blank, fleckig von Rost */
export function iron(kit: Kit, g: BufferGeometry, { tone = -0.3, wear = 0.8, dirt = 0.5 } = {}): BufferGeometry {
  kit.paintWear(g, { amount: wear, dirt: 0.1 });
  kit.paint(g, { tone });
  kit.paint(g, { dirt, where: ([x, y, z]) => kit.noise(x * 11, y * 8, z * 11, 3) * 1.8 - 0.8 });
  g.userData.painted = true;
  return g;
}
/** Blankes, nasses Eisen, in Flecken dunkel */
export function wet(kit: Kit, g: BufferGeometry, tone = 0): BufferGeometry {
  kit.paint(g, { tone, dirt: 0.1, wear: 0.5 });
  kit.paint(g, { tone: -0.7, dirt: 0.4, where: ([x, y, z]) => kit.noise(x * 13, y * 13, z * 13, 9) * 1.7 - 0.9 });
  g.userData.painted = true;
  return g;
}
const LINK = 0.09;
const hanging = (kit: Kit, [x, y, z]: V3, long: number): BufferGeometry => kit.chain({ path: [[x, y, z], [x + 0.006, y - long / 2, z + 0.008], [x, y - long, z]], length: LINK, wire: 0.012 });
/** Haken, dessen Öse in `at` hängt, offen nach +X, mit Spitze */
function hook(kit: Kit, at: V3, size: number, turn = 0): BufferGeometry {
  const bow = Array.from({ length: 11 }, (_, i): V3 => { const a = ((100 - i * 27) * Math.PI) / 180; return [Math.cos(a) * size * 0.5, -size * 1.25 + Math.sin(a) * size * 0.5, 0]; });
  return kit.place(kit.merge(kit.tube([[0, 0, 0], [0, -size * 0.55, 0], ...bow], size * 0.1, { radial: 10, taper: (t) => (t < 0.8 ? 1 : 1 - (t - 0.8) * 4.2) }), kit.lathe([[size * 0.07, -size * 0.12], [size * 0.17, -size * 0.12], [size * 0.17, size * 0.02], [size * 0.07, size * 0.02]], { segments: 14, bevel: 0.002, bevelSegments: 1 })), { at, rotate: [0, turn, 0] });
}
/** Schiene auf drei Böcken an der Wand, vier Ketten, eine davon als Schlaufe */
export function rail(kit: Kit): Goods {
  const y = 2.18, x = 0.1, bar = kit.place(kit.bevelBox(0.018, 0.05, 1.24, { bevel: 0.004, segments: 1, rim: 0 }), { at: [x, y, 2.66] });
  const feet = [2.14, 2.66, 3.18].flatMap((z) => [kit.place(kit.bevelBox(0.014, 0.16, 0.07, { bevel: 0.003, segments: 1, rim: 0 }), { at: [0.004, y, z] }), kit.place(kit.bevelBox(0.1, 0.022, 0.03, { bevel: 0.003, segments: 1, rim: 0 }), { at: [0.05, y - 0.012, z] })]);
  const bolts = kit.rivets([2.14, 2.66, 3.18].flatMap((z): V3[] => [[0.011, y + 0.058, z], [0.011, y - 0.058, z]]), { radius: 0.012, up: [1, 0, 0], segments: 8 });
  const places = [2.08, 2.3, 2.52, 2.98].map((z): V3 => [x + 0.016, y - 0.015, z]), [a, b] = [places[1]!, places[2]!];
  const loop = kit.chain({ path: Array.from({ length: 13 }, (_, i): V3 => { const t = i / 12; return [a[0], a[1] - 0.12 - 0.62 * (1 - (2 * t - 1) ** 2), a[2] + (b[2] - a[2]) * t]; }), length: LINK, wire: 0.012 });
  return {
    gusseisen: [bar, ...feet].map((g) => iron(kit, g)), nietenstahl: [bolts],
    "eisen-matt": [...places.map((p) => hook(kit, p, 0.075)), loop, hanging(kit, [x + 0.016, y - 0.13, 2.08], 0.94), hanging(kit, [x + 0.016, y - 0.13, 2.98], 0.55), hook(kit, [x + 0.016, y - 0.7, 2.98], 0.1, 20)].map((g) => wet(kit, g)),
  };
}
/** Ausleger mit Strebe und Rolle, die Kette läuft über die Rolle: vorn der schwere Haken, hinten an die Wand gelegt */
export function arm(kit: Kit): Goods {
  const z = 3.12, y = 2.42, end = 0.6, r = 0.085, bar = (a: V3, b: V3, w: number) => kit.tube([a, b], 0, { normal: [0, 0, 1], profile: [[-w, -0.012], [w, -0.012], [w, 0.012], [-w, 0.012]] });
  const wheel = kit.place(kit.lathe([[0.012, -0.02], [r, -0.02], [r + 0.012, -0.016], [r - 0.012, 0], [r + 0.012, 0.016], [r, 0.02], [0.012, 0.02]], { segments: 40, bevel: 0.002, bevelSegments: 1 }), { at: [end, y - 0.1, z], rotate: [90, 0, 0] });
  const cheeks = [-1, 1].map((s) => kit.place(kit.bevelBox(0.05, 0.2, 0.01, { bevel: 0.003, segments: 1, rim: 0 }), { at: [end, y - 0.06, z + s * 0.032] })), pin = kit.place(kit.lathe([[0, -0.05], [0.014, -0.05], [0.014, 0.05], [0, 0.05]], { segments: 14, bevel: 0.002, bevelSegments: 1 }), { at: [end, y - 0.1, z], rotate: [90, 0, 0] });
  const over = Array.from({ length: 7 }, (_, i): V3 => { const a = (i / 6) * Math.PI; return [end + Math.cos(a) * r, y - 0.1 + Math.sin(a) * r, z]; }), from: V3 = [end + r, 1.22, z];
  const run = kit.chain({ path: [from, ...over, [end - r - 0.02, y - 0.5, z], [0.3, 1.78, z], [0.1, 1.92, z]], length: LINK, wire: 0.012 });
  return {
    nietenstahl: [bar([0, y, z], [end + 0.05, y, z], 0.022), bar([0.01, y - 0.62, z], [end - 0.12, y - 0.015, z], 0.017), kit.place(kit.bevelBox(0.018, 0.86, 0.1, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0.006, y - 0.32, z] }), ...cheeks, pin, wheel, kit.place(kit.bevelBox(0.03, 0.05, 0.05, { bevel: 0.006, segments: 1, rim: 0 }), { at: [0.03, 1.92, z] })].map((g) => iron(kit, g)),
    gusseisen: [kit.rivets([0.04, 0.4, 0.68].map((d): V3 => [0.016, y - d, z + 0.03]), { radius: 0.013, up: [1, 0, 0], segments: 8 })],
    "eisen-matt": [run, hook(kit, [from[0], from[1] + 0.02, z], 0.17)].map((g) => wet(kit, g)),
  };
}
