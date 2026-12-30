// Post der Halle: Werbezettel für Kessel, Briefe, verschnürte Pakete, ein Postsack. Alles einzeln gebaut, der Posttisch und die Bank legen es hin.
// Flaches liegt in XY mit Blick nach +Z, Stehendes hat den Fuß bei y = 0.
import type { BufferGeometry, Vector3 } from "three";
import { own } from "../kit/doorway.ts";
import { visible } from "../kit/hidden.ts";
import { sheet } from "../kit/ink.ts";
import { ribbons } from "../kit/paper.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { linen } from "../krankenfluegel-bett-1/bedding.ts";

/** Werbezettel: Breite und Höhe */
export const FLYER: V2 = [0.21, 0.29];
/** Weißes Papier: Kalk auf `stein`. `papier` ist Packpapier und wird im Dunkeln braun, dieses trägt den Tisch. */
export const white = (kit: Kit, g: BufferGeometry, tone = 0.6): BufferGeometry => own(kit.paint(g, { tone, dirt: 0.93 }));
type Bend = (p: Vector3) => void;
/** Legt ein Blatt so über eine Kante, dass `flat` Meter oben aufliegen und der Rest nach vorn hinunterhängt. Die Kante ist der Ursprung. */
export const overEdge = (flat: number, long = FLYER[1]): Bend => (p) => {
  const s = long / 2 - p.y, lift = p.z, r = 0.006, turn = Math.max(0, Math.min(Math.PI / 2, (s - flat) / r)), down = Math.max(0, s - flat - (r * Math.PI) / 2);
  p.y = lift * Math.cos(turn) - r * (1 - Math.cos(turn)) - down; p.z = Math.min(0, s - flat) + (r + lift) * Math.sin(turn) + 0.02 * down * down;
};
/** Kessel auf drei Beinen mit Henkel und Dampf, als Umriss gedruckt */
function cauldron(kit: Kit, r: number): BufferGeometry[] {
  const flat = (line: V2[]) => kit.extrude(line, { depth: 0.0004, bevel: 0 }), side: V2[] = [[0.98, 0.42], [1, 0.1], [0.94, -0.25], [0.72, -0.6], [0.4, -0.8]];
  const belly = flat([...side.map(([x, y]): V2 => [-x * r, y * r]), ...[...side].reverse().map(([x, y]): V2 => [x * r, y * r])]);
  const foot = (x: number) => flat([[x * r - 0.1 * r, -0.62 * r], [x * r * 1.12 - 0.05 * r, -1.12 * r], [x * r * 1.12 + 0.05 * r, -1.12 * r], [x * r + 0.1 * r, -0.62 * r]]);
  const arc = (from: number, to: number, q: number, cy: number): V2[] => Array.from({ length: 13 }, (_, i): V2 => { const a = from + ((to - from) * i) / 12; return [Math.cos(a) * q, cy + Math.sin(a) * q]; });
  const steam = (x: number): V2[] => Array.from({ length: 9 }, (_, i): V2 => [x * r + Math.sin(i * 0.9 + x * 4) * 0.09 * r, (0.86 + i * 0.075) * r]);
  return [belly, flat([[-1.1 * r, 0.5 * r], [1.1 * r, 0.5 * r], [1.1 * r, 0.66 * r], [-1.1 * r, 0.66 * r]]), foot(-0.6), foot(0.6), foot(0), ribbons([arc(0.12, Math.PI - 0.12, r * 1.02, r * 0.5)], r * 0.035), ribbons([steam(-0.35), steam(0), steam(0.35)], r * 0.05)];
}
/** Werbezettel für Kessel. `bend` legt ihn in Form, `tone` 0 bis 1 ist die Helligkeit des Papiers. */
export function flyer(kit: Kit, bend: Bend = () => undefined, tone = 0.8): Goods {
  // Vom Druck zählt nur die Oberseite, seine Kanten sind dünner als ein Haar
  const [w, h] = FLYER, on = (g: BufferGeometry) => own(kit.deform(kit.refine(kit.place(visible(g, (_, n) => n[2] > 0.5), { at: [0, 0, 0.0009] }), 0.05), bend)), rule = (x: number, y: number, long: number, wide: number) => on(kit.place(kit.bevelBox(long, wide, 0.0008, { bevel: 0 }), { at: [x, y, 0] })), text = (line: string, height: number, y: number) => kit.place(kit.text7(line, { height, depth: 0.0004, bevel: 0, weight: 0.17, align: "center" }), { at: [0, y, 0] });
  const page = kit.deform(sheet(w, h, 0.0008, 6, 24), bend);
  return { stein: [white(kit, page, tone)], tafel: [...cauldron(kit, 0.052).map(on), on(text("Kessel", 0.03, 0.093)), on(text("Jetzt mit Deckel", 0.0115, -0.092)), rule(0, h / 2 - 0.009, w - 0.018, 0.002), rule(0, 0.009 - h / 2, w - 0.018, 0.002), rule(w / 2 - 0.009, 0, 0.002, h - 0.018), rule(0.009 - w / 2, 0, 0.002, h - 0.018), rule(0, -0.112, 0.13, 0.0022), rule(0, -0.121, 0.09, 0.0022)] };
}
/** Umschlag im Fach oder im Bündel: nur ein flacher Kasten, liegend in XY, Unterkante bei y = 0 */
export const envelope = (kit: Kit, w: number, h: number, thick: number, tone: number, bright = false): BufferGeometry => { const g = kit.place(kit.bevelBox(w, h, thick, { bevel: 0 }), { at: [0, h / 2, 0] }); return bright ? white(kit, g, tone) : own(kit.paint(g, { tone, dirt: 0.12 })); };
/** Schnur um einen Quader, zwei Schlingen über Kreuz und ein Knoten obenauf */
function tied(kit: Kit, [w, h, d]: V3): BufferGeometry[] {
  const loop = (a: number, at: (u: number, y: number) => V3) => kit.tube([at(-a, 0), at(a, 0), at(a, h), at(-a, h)], 0.0026, { closed: true, radial: 4, bend: 0.004, bendSegments: 1 });
  return [loop(d / 2 + 0.0015, (z, y) => [w * 0.06, y, z]), loop(w / 2 + 0.0015, (x, y) => [x, y, -d * 0.04]), kit.tube([[w * 0.06 - 0.04, h + 0.002, 0.012], [w * 0.06 - 0.018, h + 0.014, 0.006], [w * 0.06, h + 0.004, -d * 0.04], [w * 0.06 + 0.02, h + 0.014, -0.004], [w * 0.06 + 0.044, h + 0.002, 0.014]], 0.0024, { radial: 4, bend: 0.012 })].map((g) => own(kit.paint(g, { tone: 0.9, dirt: 0.1 })));
}
/** Paket in Packpapier mit Schnur und Anschrift auf der Vorderseite */
export function parcel(kit: Kit, size: V3, seed: number, tone = 0): Goods {
  const [w, h, d] = size, { noise } = kit, wrap = kit.deform(kit.refine(kit.place(kit.bevelBox(w, h, d, { bevel: 0.007, segments: 1, rim: 0 }), { at: [0, h / 2, 0] }), 0.13), (p) => { p.y += (noise(p.x * 9 + seed, p.z * 9, seed) - 0.5) * 0.007 * (p.y > 0.01 ? 1 : 0); p.z += (noise(p.x * 11, p.y * 11, seed) - 0.5) * 0.006; });
  const tag = kit.place(sheet(w * 0.42, Math.min(h * 0.5, 0.075), 0.0008, 2), { at: [-w * 0.2, h * 0.5, d / 2 + 0.003] }), lines = [0.3, 0, -0.3].map((k, i): V2[] => [[-w * (0.35 - 0.02 * i), h * 0.5 + k * Math.min(h * 0.5, 0.075)], [-w * (0.09 + 0.05 * i), h * 0.5 + k * Math.min(h * 0.5, 0.075)]]);
  return { papier: [own(kit.paint(kit.paintWear(kit.paint(wrap, { tone: tone - 0.15 }), { amount: 0.6, radius: 0.012 }), { tone: tone - 0.45, dirt: 0.3, where: ([x, y, z]) => Math.max(0, noise(x * 14 + seed, y * 14, z * 14) - 0.55) * 1.8 })), own(kit.paint(tag, { tone: 0.9 })), ...tied(kit, size)], tafel: [own(kit.place(ribbons(lines, 0.0016), { at: [0, 0, d / 2 + 0.0045] }))] };
}
/** Verschnürtes Bündel Briefe, liegt flach. `count` Umschläge, jeder etwas verschoben */
export function bundle(kit: Kit, count: number, seed: string): Goods {
  const random = kit.rng(`post-${seed}`), thick = 0.0085, letters = Array.from({ length: count }, (_, i) => own(kit.place(envelope(kit, 0.17 + random() * 0.02, 0.115, thick * 0.86, 0.45 + random() * 0.5, i !== 1), { rotate: [-90, 0, 0] }))).map((g, i) => own(kit.place(g, { at: [(random() - 0.5) * 0.008, thick * (i + 0.5), 0.0575 + (random() - 0.5) * 0.008], rotate: [0, (random() - 0.5) * 5, 0] })));
  return { stein: letters.filter((_, i) => i !== 1), papier: [letters[1]!, ...tied(kit, [0.19, thick * count, 0.125])] };
}
/** Postsack aus grobem Leinen, zugebunden und in sich zusammengesunken. Lange Falten laufen von der Schnur bis zum Boden. */
export function sack(kit: Kit, r: number, high: number): Goods {
  const { noise } = kit, side: V2[] = [[0, 0], [0.86, 0], [1.04, 0.07], [1.06, 0.2], [0.94, 0.4], [0.7, 0.58], [0.4, 0.7], [0.2, 0.76], [0.3, 0.84], [0.46, 0.95], [0.38, 1], [0.12, 0.88], [0, 0.86]].map(([a, b]): V2 => [a! * r, b! * high]);
  const body = kit.deform(kit.refine(kit.lathe(side, { segments: 44, bevel: 0, crease: 70 }), 0.06), (p) => {
    const a = Math.atan2(p.z, p.x), t = p.y / high, swing = noise(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + 3, t * 1.5) * 5, folds = (0.025 + 0.12 * Math.max(0, t - 0.1)) * Math.sin(a * 9 + swing), corners = (noise(p.x * 13, p.y * 13, p.z * 13) - 0.5) * 0.26 * (t < 0.62 ? 1 : 0.2), q = 1 + folds + corners;
    p.x = p.x * q + 0.5 * r * Math.max(0, t - 0.5); p.z *= q * 0.8; if (p.y > 0.004) p.y -= 0.03 * noise(Math.cos(a) * 2, Math.sin(a) * 2, 3);
  });
  const cord = kit.tube(Array.from({ length: 16 }, (_, i): V3 => { const a = (i / 16) * Math.PI * 2; return [Math.cos(a) * r * 0.26 + 0.13 * r, high * 0.75 - 0.015 + (i % 2) * 0.003, Math.sin(a) * r * 0.21]; }), 0.0065, { closed: true, radial: 5, bend: 0 });
  return { stein: [own(kit.paint(linen(kit, body, 0.2), { tone: -0.3, dirt: 0.5, where: ([, y]) => Math.max(0, 1 - y / 0.1) * 0.8 }))], papier: [own(kit.paint(cord, { tone: 0.5 }))] };
}
/** Stapel Werbezettel, der oberste ist zu lesen. Liegt flach, die Schrift läuft nach +X. */
export function flyers(kit: Kit, count: number): Goods {
  const random = kit.rng("werbung"), [w, h] = FLYER, high = 0.0062;
  const layers = Array.from({ length: count }, (_, i) => own(kit.place(white(kit, kit.bevelBox(w, high * 0.8, h, { bevel: 0 }), 0.1 + random() * 0.5), { at: [(random() - 0.5) * 0.014, high * (i + 0.5), (random() - 0.5) * 0.014], rotate: [0, (random() - 0.5) * 9, 0] })));
  const top = put(kit, flyer(kit), { at: [0.004, high * count + 0.0006, 0], rotate: [-90, 0, 0] });
  return { ...top, stein: [...layers, ...top.stein!] };
}
