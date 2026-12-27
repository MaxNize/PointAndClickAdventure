// Werktisch des Professors: Platte voller Leimringe, ein geschientes Bein, darauf der Leimtopf als einziges Leuchten im Raum und eine halb
// geklebte Tasse. In der Mitte bleibt Platz für den krummen Schlüssel (`part:schluessel-krumm`). Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { bead, clamp } from "../kit/mend.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { crookedKey } from "./key.ts";
import { cup, gluePot, rings, tools } from "./things.ts";

/** Oberkante der Platte. Zwischen x 0,05 und 0,45 darf nichts höher als 0,4 darüber stehen, dort sieht man das Schlüsselloch. */
export const TOP = 0.8;
const W = 1, D = 0.6, THICK = 0.048, own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Bretter der Platte, das vordere ist der Länge nach gesprungen und geleimt */
function plate(kit: Kit): BufferGeometry[] {
  const deep = [0.152, 0.138, 0.164, 0.146]; let z = -D / 2;
  return deep.map((d, i) => {
    const long = W - (i % 2) * 0.012, g = kit.refine(kit.place(kit.board(long, THICK, d - 0.003, { bevel: 0.004, tone: 0.4 }), { at: [(i % 3) * 0.003 - 0.003, TOP - THICK / 2 - (i === 1 ? 0.0012 : 0), z + d / 2] }), 0.06);
    z += d;
    kit.paint(g, { wear: 0.75, tone: 0.3, where: ([x, y, w]) => (y > TOP - 0.008 ? Math.max(0, 1 - Math.hypot((x - 0.05) * 1.5, (w - 0.12) * 2.6)) * kit.noise(x * 12, 2, w * 30) * 1.4 : 0) });
    return own(kit.paint(g, { dirt: 0.6, tone: -0.6, where: ([x, y, w]) => (y > TOP - 0.008 ? Math.max(0, kit.noise(x * 9, 1, w * 9 + 4) - 0.56) * 3 : 0) }));
  });
}
const LEGS: readonly V2[] = [[-0.42, -0.21], [0.42, -0.21], [-0.42, 0.21], [0.42, 0.21]], low = TOP - THICK;
function frame(kit: Kit): BufferGeometry[] {
  const bar = (w: number, h: number, d: number, at: V3, along: "x" | "z") => own(kit.paintWear(kit.place(kit.board(w, h, d, { bevel: 0.005, tone: 0.3, along }), { at }), { amount: 0.6, dirt: 0.45, radius: 0.012 }));
  const legs = LEGS.map(([x, z]) => {
    const g = kit.refine(kit.board(0.074, low, 0.074, { bevel: 0.007, tone: 0.35, along: "y" }), 0.09);
    const slim = kit.deform(g, (p) => { const thin = 1 - Math.max(0, -p.y - 0.05) * 0.55; p.x *= thin; p.z *= thin; });
    return own(kit.paint(kit.paintWear(kit.place(slim, { at: [x, low / 2, z] }), { amount: 0.8, dirt: 0.5, radius: 0.012 }), { dirt: 0.9, tone: -0.5, where: ([, y]) => Math.max(0, 1 - y / 0.12) }));
  });
  return [...legs, bar(0.77, 0.1, 0.026, [0, low - 0.052, 0.222], "x"), bar(0.77, 0.1, 0.026, [0, low - 0.052, -0.222], "x"), ...[-0.42, 0.42].flatMap((x) => [bar(0.026, 0.1, 0.36, [x, low - 0.052, 0], "z"), bar(0.034, 0.05, 0.37, [x, 0.17, 0], "z")]), bar(0.8, 0.05, 0.034, [0, 0.17, 0], "x")];
}
/** Das rechte vordere Bein war durch: Leim, zwei Schienen und viel Zwirn */
function splint(kit: Kit): Goods {
  const [x, z] = LEGS[3]!, y = 0.42, f = z + 0.0375, crack: V3[] = [[x - 0.038, y - 0.05, f], [x - 0.012, y - 0.012, f], [x + 0.006, y - 0.004, f], [x + 0.038, y + 0.052, f]];
  const slats = [-0.024, 0.026].map((dx, i) => own(kit.paint(kit.place(kit.board(0.017, 0.27 - i * 0.03, 0.009, { bevel: 0.002, rim: 0, tone: 0.2, along: "y" }), { at: [x + dx, y + i * 0.012, f + 0.0045], rotate: [0, 0, i ? -2.5 : 3] }), { tone: 0.8 })));
  const turns = [0.088, -0.092].flatMap((dy, k) => Array.from({ length: 6 }, (_, i) => { const h = y + dy + i * 0.0052, r = 0.0405; return kit.tube([[x - r, h, z - r], [x + r, h + 0.002, z - r], [x + r, h + 0.004, f + 0.011], [x - r, h + 0.001 * k, f + 0.011]], 0.0026, { closed: true, radial: 5, bend: 0.007, bendSegments: 2 }); }));
  return { holz: slats, papier: [kit.paint(bead(kit, crack, { r: 0.0055, step: 0.014, seed: 4, high: 0.8 }), { tone: -0.3, wear: 0.3 }), kit.paint(kit.merge(turns), { tone: 0.15, dirt: 0.2 })] };
}
/** Riss in der Platte mit herausgequollenem Leim, am Rand hält ihn eine Zwinge */
function mended(kit: Kit): Goods {
  const line: V3[] = [[-0.5, TOP, 0.196], [-0.42, TOP, 0.188], [-0.33, TOP, 0.199], [-0.2, TOP, 0.186], [-0.09, TOP, 0.194], [0.02, TOP, 0.183]], front = D / 2 - 0.0005, { iron, wood } = clamp(kit, 0.052, 0.075);
  const jaw = { at: [-0.36, TOP - THICK / 2, D / 2 - 0.012] as V3, rotate: [0, 96, 0] as V3 }, runs = [[-0.462, 0.07], [-0.13, 0.05], [0.31, 0.085], [0.335, 0.045]].map(([x, long], i) => bead(kit, [[x!, TOP + 0.001, front - 0.006], [x!, TOP - 0.006, front + 0.0012], [x! + 0.002, TOP - long! * 0.6, front + 0.001], [x! + 0.001, TOP - long!, front + 0.001]], { r: 0.0052, step: 0.012, seed: i + 5, high: 0.6, low: 0.2 }));
  return { papier: [bead(kit, line, { r: 0.0046, normal: [0, 1, 0], step: 0.02, high: 0.5, low: 0.1, seed: 2 }), ...runs].map((g) => kit.paint(g, { tone: -0.15, wear: 0.4 })), gusseisen: [cast(kit.place(iron, jaw), { wear: 0.6 })], holz: [kit.paint(kit.place(wood, jaw), { tone: 0.6, wear: 0.5 })] };
}

/** Die Platte und darauf ein Kasten um den Leimtopf samt Pinsel: Wer auf das Leuchten klickt, meint den Tisch */
export const POT_AT = { x: -0.32, z: -0.1, turn: -0.35 } as const;
/** Wohin die Spielfigur schaut (zwischen Topf und Arbeitsplatz) und was sie greift (den Stiel des Pinsels) */
export const LOOK_AT: V3 = [-0.1, TOP + 0.05, -0.04], GRIP_AT: V3 = [POT_AT.x + 0.06, TOP + 0.24, POT_AT.z + 0.01];
const clickBody = (kit: Kit): BufferGeometry => kit.merge(kit.place(kit.bevelBox(W + 0.03, 0.09, D + 0.03, { bevel: 0 }), { at: [0, TOP - 0.02, 0] }), kit.place(kit.bevelBox(0.23, 0.29, 0.2, { bevel: 0 }), { at: [POT_AT.x + 0.01, TOP + 0.145, POT_AT.z] }));

export default defineAsset({
  id: "professor-werktisch",
  budget: { triangles: 70000, size: [1.02, 1.08, 0.66], tolerance: 0.07 },
  build(kit) {
    kit.ambient({ distance: 0.16, growth: 0.06, detail: 0.08 });
    const on = (x: number, z: number, turn = 0) => ({ at: [x, TOP, z] as V3, rotate: [0, turn, 0] as V3 }), pot = kit.group(...gluePot(kit));
    pot.position.set(POT_AT.x, TOP, POT_AT.z); pot.rotation.y = POT_AT.turn;
    // Dunkles Leder unter dem Arbeitsplatz: Darauf hebt sich der Schlüssel ab. Hell wäre es ein elfter Lappen.
    const mat = own(kit.paintWear(kit.paint(kit.deform(kit.refine(kit.place(kit.extrude(kit.rect(0.37, 0.25, 0.022, 4), { depth: 0.0035, bevel: 0.0012, segments: 1, rim: 0 }), { at: [0.1, TOP, 0.02], rotate: [-90, 0, 6] }), 0.05), (p) => { p.y += 0.0006 + 0.007 * Math.max(0, kit.noise(p.x * 7, p.z * 7, 2) - 0.55) * (Math.hypot((p.x - 0.1) / 0.18, (p.z - 0.02) / 0.12) > 0.9 ? 1 : 0); }), { tone: -0.75, dirt: 0.3 }), { amount: 0.7, dirt: 0.4, radius: 0.012 }));
    const goods = stack({ holz: [...plate(kit), ...frame(kit)], leder: [mat] }, splint(kit), mended(kit), put(kit, { papier: rings(kit) }, on(0, 0)), put(kit, cup(kit), on(0.37, -0.15)), put(kit, tools(kit), on(0, 0)));
    return kit.group(...shelve(kit, goods), pot, kit.part("schluessel-krumm", ...shelve(kit, put(kit, crookedKey(kit), { at: [0.1, TOP + 0.005, 0.01], rotate: [0, 25, 0] }))),
      kit.hotspot("hotspot-werktisch", clickBody(kit)), kit.marker("anchor", "werktisch-blick", LOOK_AT), kit.marker("anchor", "werktisch-griff", GRIP_AT, [0, 0, -1]));
  },
});
