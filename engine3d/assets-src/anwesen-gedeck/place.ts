// Ein Platz: Platzteller aus Silber, weißer Teller mit dem Wappen, Besteck, Serviette, zwei Gläser. Mitte des Tellers im Ursprung, der Gast
// sitzt bei +Z, Fuß bei y = 0. Alles rechtwinklig, alles gleich weit von der Tischkante.
import type { BufferGeometry } from "three";
import { crest } from "../kit/crest.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { linen } from "../krankenfluegel-bett-1/bedding.ts";

/** Radien von Platzteller und Teller, Höhe der Tellerfahne innen und außen */
export const PLATE = { under: 0.14, r: 0.116, well: 0.078, low: 0.0145, high: 0.0205, floor: 0.0095 } as const;
const turned = (kit: Kit, line: readonly V2[], segments: number, crease = 42) => kit.lathe(line, { segments, bevel: 0, crease });
export const silver = (kit: Kit, g: BufferGeometry, dirt = 0.06, tone = 0.25): BufferGeometry => kit.paint(g, { dirt, tone, wear: 0.75 });
/** Höhe der Fahne bei Radius `r` */
const rimAt = (r: number) => PLATE.low + ((PLATE.high - PLATE.low) * (r - PLATE.well)) / (PLATE.r - PLATE.well);

function plates(kit: Kit): Goods {
  const { under: u, r, well, low, high, floor } = PLATE;
  const charger = turned(kit, [[0, 0], [u * 0.72, 0], [u * 0.97, 0.007], [u, 0.0085], [u, 0.0105], [u * 0.985, 0.0115], [u * 0.965, 0.0095], [u * 0.76, 0.0045], [0, 0.0045]], 40);
  const china = turned(kit, [[0, 0.0046], [well * 0.8, 0.0046], [well, low - 0.003], [r, high - 0.0025], [r + 0.0008, high - 0.001], [r - 0.0005, high], [well + 0.0015, low], [well - 0.004, floor + 0.0016], [well - 0.012, floor], [0, floor]], 40);
  // Silberfaden am Rand und Wappen auf der Fahne, dem Gast gegenüber und für ihn aufrecht
  const line = (a: number, b: number) => turned(kit, [[(a + b) / 2, rimAt(a) - 0.0006], [b, rimAt(b) + 0.00035], [a, rimAt(a) + 0.00035]], 40), mid = (PLATE.well + PLATE.r) / 2 - 0.0005, slope = (Math.atan2(high - low, r - well) * 180) / Math.PI;
  const arms = crest(kit, { high: 0.02, deep: 0.0004, fine: 0.5 }).map((g) => kit.place(g, { at: [0, rimAt(mid) - 0.00005, -mid], rotate: [-90 + slope, 0, 0] }));
  return { "stahl-blank": [silver(kit, charger), silver(kit, line(r - 0.0052, r - 0.0028)), ...arms.map((g) => silver(kit, g, 0, -0.5))], stein: [linen(kit, china, -0.1)] };
}
/** Rechte Hälfte eines Umrisses, gespiegelt und flach hingelegt: +Y des Umrisses zeigt zur Tischmitte */
const flat = (kit: Kit, right: readonly V2[], depth: number, lift: (y: number) => number): BufferGeometry => {
  const g = kit.extrude([...right, ...[...right].reverse().filter(([x]) => x > 0).map(([x, y]): V2 => [-x, y])], { depth, bevel: depth * 0.3, segments: 1, rim: 0 });
  return kit.place(kit.deform(g, (p) => { p.z += lift(p.y); }), { rotate: [-90, 0, 0] });
};
const GRIP: V2[] = [[0.0065, 0], [0.008, 0.006], [0.0072, 0.03], [0.0042, 0.062], [0.0032, 0.095]];
export function fork(kit: Kit): Goods {
  const tines: V2[] = [[0.0125, 0.142], [0.0118, 0.196], [0.0098, 0.198], [0.0088, 0.158], [0.0064, 0.158], [0.0056, 0.198], [0.0032, 0.198], [0.0022, 0.158], [0, 0.156]];
  return { "stahl-blank": [silver(kit, flat(kit, [...GRIP, [0.0046, 0.12], [0.0105, 0.13], ...tines], 0.0018, (y) => 0.006 * Math.sin(Math.min(1, Math.max(0, (y - 0.02) / 0.176)) * Math.PI)))] };
}
export function knife(kit: Kit): Goods {
  const grip = flat(kit, [[0.0068, 0], [0.0085, 0.006], [0.0078, 0.03], [0.0055, 0.075], [0.0062, 0.088], [0.0062, 0.094]], 0.0042, () => 0.0004), blade = kit.place(kit.extrude([[-0.0055, 0.092], [0.0055, 0.092], [0.0088, 0.11], [0.009, 0.165], [0.004, 0.196], [-0.004, 0.204], [-0.0058, 0.198]], { depth: 0.0013, bevel: 0.0004, segments: 1, rim: 0 }), { at: [0, 0.0012, 0], rotate: [-90, 0, 180] });
  // Die Schneide zeigt zum Teller
  return { "stahl-blank": [silver(kit, grip), silver(kit, kit.place(blade, { rotate: [0, 180, 0] }), 0, 0.4)] };
}
export function spoon(kit: Kit): Goods {
  const bowl = kit.deform(turned(kit, [[0, 0.0004], [0.011, 0.0022], [0.0172, 0.0062], [0.0164, 0.007], [0.0105, 0.0032], [0, 0.0016]], 20), (p) => { p.z = p.z * (p.z < 0 ? 1.5 : 1.35) - 0.166; });
  return { "stahl-blank": [silver(kit, flat(kit, [...GRIP, [0.0036, 0.125], [0.0052, 0.142], [0, 0.146]], 0.0018, (y) => 0.0045 * Math.min(1, y / 0.13))), silver(kit, bowl)] };
}
/** Weinglas auf hohem Stiel und niedriges Wasserglas, `fill` Anteil des Weins */
function glasses(kit: Kit, side: 1 | -1, fill: number): Goods {
  const wine = turned(kit, [[0, 0], [0.032, 0], [0.0325, 0.0014], [0.012, 0.0045], [0.0046, 0.012], [0.0038, 0.055], [0.0062, 0.07], [0.0235, 0.084], [0.0325, 0.107], [0.0325, 0.13], [0.0285, 0.17], [0.0276, 0.17], [0.0315, 0.13], [0.0314, 0.107], [0.0226, 0.086], [0, 0.077]], 26, 50);
  const water = turned(kit, [[0, 0], [0.024, 0], [0.0255, 0.004], [0.0295, 0.082], [0.0286, 0.082], [0.0244, 0.009], [0, 0.008]], 24, 50), top = 0.08 + 0.055 * fill, wide = 0.0312 - 0.004 * (1 - fill);
  const drink = turned(kit, [[0, 0.0775], [0.0222, 0.0866], [wide, Math.min(0.107, top - 0.002)], [wide, top], [0, top]], 22, 50), still = turned(kit, [[0, 0.0084], [0.024, 0.0094], [0.0276, 0.062], [0, 0.0622]], 20, 50);
  const at = (g: BufferGeometry, x: number, z: number) => kit.place(g, { at: [side * x, 0, z] });
  return { glas: [kit.paint(at(wine, 0.2, -0.12), { dirt: 0.08 }), kit.paint(at(water, 0.142, -0.186), { dirt: 0.08 }), at(still, 0.142, -0.186)], wachs: [kit.paint(at(drink, 0.2, -0.12), { dirt: 0.9, tone: -1 })] };
}
/** Leinenserviette, dreifach gelegt, mit Saum. Liegt links, die Gabel darauf. */
export function napkin(kit: Kit): Goods {
  const layer = (i: number) => kit.place(linen(kit, kit.bevelBox(0.082, 0.0019, 0.19 - i * 0.0012, { bevel: 0.0007, segments: 2, rim: 0.004 }), 0.06 * i), { at: [i * 0.0014, 0.001 + i * 0.002, 0] });
  return { stein: [layer(0), layer(1), layer(2)] };
}
/** Auf jedem Teller dasselbe: zwei Scheiben Braten, drei Klöße, ein Spiegel dunkler Sauce */
function dinner(kit: Kit): Goods {
  const y = PLATE.floor, slice = turned(kit, [[0, 0], [0.029, 0], [0.031, 0.002], [0.031, 0.007], [0.029, 0.0088], [0, 0.0092]], 20), ball = turned(kit, [[0, 0], [0.01, 0.0015], [0.0145, 0.0085], [0.0125, 0.0165], [0.006, 0.0208], [0, 0.0215]], 14, 80);
  const cut = (at: V3, tilt: number) => kit.paint(kit.paint(kit.place(slice, { at, rotate: [tilt, 0, 0], scale: [1.12, 1, 0.72] }), { tone: 0.75, wear: 0.15 }), { tone: -0.2, where: (_, n) => 1 - Math.max(0, n[1]) });
  return {
    leder: [kit.paint(turned(kit, [[0, y - 0.0005], [0.058, y - 0.0005], [0.0565, y + 0.0008], [0, y + 0.0009]], 28), { tone: -0.35, wear: 0 }), cut([0, y + 0.0006, 0.012], 0), cut([0, y + 0.0062, 0.029], 11)],
    papier: [-1, 0, 1].map((k) => kit.paint(kit.place(ball, { at: [k * 0.031, y, -0.032 + Math.abs(k) * 0.007] }), { tone: 0.55, wear: 0.2, dirt: 0 })),
  };
}
export type Course = { side: 1 | -1; /** Guttas Platz: Er hat schon gegessen und getrunken, Messer und Gabel fehlen neben dem Teller. */ eaten?: boolean };
export function setting(kit: Kit, { side, eaten = false }: Course): Goods {
  const dishes = stack(plates(kit), glasses(kit, side, eaten ? 0.18 : 0.72), put(kit, spoon(kit), { at: [0.198, 0, 0.115] }));
  return eaten ? dishes : stack(dishes, dinner(kit), put(kit, napkin(kit), { at: [-0.192, 0, 0.03] }), put(kit, fork(kit), { at: [-0.176, 0.0068, 0.115] }), put(kit, knife(kit), { at: [0.17, 0, 0.115] }));
}
/** Was von Guttas Essen übrig bleibt: ein Rest Sauce, das Besteck quer auf dem Teller, die Serviette hingeworfen */
export function leftovers(kit: Kit): Goods {
  const y = PLATE.floor, smear = kit.extrude(kit.circle(0.03, 26).map(([a, b]): V2 => { const k = 0.8 + 0.45 * kit.noise(a * 70, b * 70, 5); return [a * k * 1.35, b * k * 0.75]; }), { depth: 0.0006, bevel: 0, rim: 0 });
  const drops = ([[0.034, -0.016, 0.0042], [0.041, -0.004, 0.0024], [-0.012, 0.036, 0.0032]] as const).map(([x, z, r]) => kit.place(turned(kit, [[0, 0], [r, 0], [r * 0.7, 0.0008], [0, 0.001]], 8), { at: [x, y, z] }));
  const wad = kit.deform(kit.refine(kit.bevelBox(0.15, 0.024, 0.12, { bevel: 0.01, segments: 2, rim: 0 }), 0.011), (p) => {
    const { x, z } = p, d = Math.hypot(x / 0.075, z / 0.06), n = (f: number, s: number) => kit.noise(x * f, z * f, s) - 0.5;
    if (p.y > -0.004) p.y += (0.5 - Math.abs(n(19, 11)) * 2) * 0.026 + 0.012 * (1 - d * d);
    p.x += n(15, 3) * 0.05; p.z += n(17, 7) * 0.045; p.y = Math.max(p.y, -0.0115);
  }, { crease: 80 });
  return stack({ leder: [kit.paint(kit.place(smear, { at: [-0.012, y, 0.008], rotate: [-90, 0, 24] }), { tone: -0.2, wear: 0 }), ...drops.map((g) => kit.paint(g, { tone: -0.2 }))], stein: [linen(kit, kit.place(wad, { at: [-0.215, 0.0115, 0.03], rotate: [0, 27, 0] }), 0.05)] },
    put(kit, fork(kit), { at: [0.048, PLATE.high + 0.0004, 0.096], rotate: [0, 24, 0] }), put(kit, knife(kit), { at: [0.074, PLATE.high + 0.0004, 0.082], rotate: [0, 24, 0] }));
}
