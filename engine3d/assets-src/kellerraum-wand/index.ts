// Arbeitsecke rechts: ein Wandbrett mit Kolben, Retorte und Trichtern, darunter eine Eisenstange mit Zangen und Kelle, an der Rückwand rechts neben
// dem Zylinder eine Hakenleiste mit Lederschürze. Raumfest: Ursprung = Ecke hinten links. Brett und Leiste sitzen auf Hölzern von 3 cm, die
// Unebenheiten der Wand verschwinden dahinter.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import { cast, studs } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { funnel, type Goods, jar, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";
import { retort, vessel } from "../laborregal-links/glass.ts";

const LONG = 1.15, DEEP = 0.27, BOARD = 1.42, BAR = 1.24;
/** Ort im Raum: das Brett an der rechten Wand, die Leiste an der Rückwand */
export const BENCH: V3 = [8, 0, 1.5], RAIL: V3 = [7.55, 0, 0];

/** Kolben mit rundem Boden steht in einem Strohkranz */
const nested = (kit: Kit, h: number, inside: "leder" | "gummi" | undefined, fill: number): Goods => stack(put(kit, vessel(kit, { shape: "rund", h, inside, fill, dust: 0.4 }), { at: [0, 0.012, 0] }), { papier: [kit.paint(kit.tube(kit.circle(h * 0.24, 18).map(([x, z]): V3 => [x, 0.018, z]), 0.018, { closed: true, radial: 7 }), { tone: -0.5, dirt: 0.3 })] });
function tongs(kit: Kit, long: number, jaw: number): BufferGeometry[] {
  const arm = (s: number): V3[] => [[s * 0.028, 0, 0], [s * 0.03, -0.04, 0], [s * 0.012, -long * 0.66, 0.003 * s], [-s * 0.008, -long * 0.76, 0.003 * s], [-s * jaw, -long * 0.88, 0.003 * s], [-s * 0.006, -long, 0.003 * s]];
  return [...[-1, 1].map((s) => kit.tube(arm(s), 0.0055, { bend: 0.02, bendSegments: 2, radial: 7 })), kit.place(kit.lathe([[0, -0.012], [0.011, -0.012], [0.011, 0.012], [0, 0.012]], { segments: 10, bevel: 0 }), { at: [0, -long * 0.71, 0], rotate: [90, 0, 0] })];
}
const ladle = (kit: Kit): BufferGeometry[] => [kit.tube([[0, 0.012, 0], [0.012, 0.004, 0], [0, -0.02, 0], [0, -0.3, 0]], 0.005, { bend: 0.01, bendSegments: 2, radial: 7 }), kit.place(kit.lathe([[0, 0], [0.03, 0.006], [0.044, 0.03], [0.041, 0.03], [0.028, 0.01], [0, 0.004]], { segments: 18, bevel: 0, crease: 50 }), { at: [0, -0.318, 0.028], rotate: [28, 0, 0] })];

/** Brett an der Wand, Wand bei z = 0, Blick nach +Z */
function bench(kit: Kit): Goods {
  const wood: BufferGeometry[] = [], iron: BufferGeometry[] = [], add = (size: V3, at: V3, tone: number, fine = 0) => { const g = kit.board(...size, { bevel: 0.004, rim: 0 }); wood.push(walnut(kit, kit.place(fine ? kit.refine(g, fine) : g, { at }), tone, { seed: `brett-${wood.length}` })); };
  add([LONG, 0.032, DEEP], [0, BOARD - 0.016, DEEP / 2 + 0.01], -0.05, 0.16); add([LONG - 0.04, 0.1, 0.03], [0, BOARD - 0.082, 0.014], -0.25, 0.3); add([LONG - 0.1, 0.06, 0.03], [0, BAR + 0.02, 0.014], -0.3, 0.3);
  for (const x of [-0.42, 0.42]) {
    const arm: V2[] = [[0.028, 0], [DEEP - 0.02, 0], [DEEP - 0.02, -0.012], [0.05, -0.17], [0.028, -0.17]];
    iron.push(kit.place(kit.extrude([...arm].reverse(), { depth: 0.012, bevel: 0.002, segments: 1, rim: 0, center: true }), { at: [x, BOARD - 0.033, 0], rotate: [0, -90, 0] }));
  }
  iron.push(kit.tube([[-0.5, BAR, 0.03], [-0.5, BAR, 0.07], [0.5, BAR, 0.07], [0.5, BAR, 0.03]], 0.0075, { bend: 0.02, bendSegments: 3, radial: 8 }), studs([-0.5, -0.17, 0.17, 0.5].map((x) => [[x, BAR + 0.035, 0.029], [0, 0, 1]] as const), 0.007));
  const hang = (list: BufferGeometry[], x: number, turn: number) => list.map((g) => kit.place(g, { at: [x, BAR - 0.004, 0.082], rotate: [0, turn, 0] }));
  iron.push(...hang(tongs(kit, 0.42, 0.03), -0.36, 6), ...hang(tongs(kit, 0.34, 0.045), -0.2, -8), ...hang(ladle(kit), 0.02, 4), ...hang(tongs(kit, 0.3, 0.02), 0.3, 12));
  const on = (x: number, z: number, turn: number, goods: Goods) => put(kit, goods, { at: [x, BOARD + 0.0005, z], rotate: [0, turn, 0] });
  return stack(
    { "holz-dunkel": wood, gusseisen: iron.map((g) => cast(g, { wear: 0.55, tone: -0.1, dirt: 0.35 })) },
    on(-0.45, 0.15, 10, nested(kit, 0.3, undefined, 0)), on(-0.24, 0.13, 30, nested(kit, 0.24, "gummi", 0.3)), on(-0.06, 0.14, -12, retort(kit, "leder")), on(0.35, 0.09, 0, vessel(kit, { shape: "kegel", h: 0.25, inside: "leder", fill: 0.2, dust: 0.45 })), on(0.49, 0.16, 40, funnel(kit, 0.055, 0.13, "gusseisen")), on(0.2, 0.21, 40, jar(kit, { r: 0.04, h: 0.11, material: "stein" })),
  );
}
/** Hakenleiste an der Rückwand, daran die Schürze und ein leerer Haken */
function rail(kit: Kit): Goods {
  const y = 1.62, wood = [walnut(kit, kit.place(kit.refine(kit.board(0.56, 0.085, 0.03, { bevel: 0.006, rim: 0 }), 0.2), { at: [0, y, 0.014] }), -0.15)];
  const hook = (x: number) => kit.tube([[x, y + 0.012, 0.028], [x, y + 0.012, 0.075], [x, y + 0.05, 0.088]], 0.0055, { bend: 0.02, bendSegments: 3, radial: 7 }), iron = [-0.2, 0, 0.2].map(hook);
  const x0 = -0.2, bell = (v: number) => 0.045 + 0.15 * Math.min(1, v * 2.1) ** 0.7 + 0.02 * v, skirt = kit.paint(cloth(30, 26, (u, v): V3 => {
    const s = u * 2 - 1, fold = Math.sin(s * 7.5 + 0.8 * Math.sin(v * 4)) * 0.017 * Math.min(1, v * 1.6 + 0.15) + (kit.noise(s * 3, v * 4, 6) - 0.5) * 0.014;
    return [x0 + s * bell(v), y + 0.026 - v * (0.86 + 0.02 * Math.cos(s * 6)) - 0.035 * s * s * (1 - v), 0.062 + fold + 0.016 * (1 - v)];
  }, 0.004), { tone: -0.25, dirt: 0.2 });
  kit.paint(skirt, { tone: 0.35, wear: 0.4, where: ([x, py, z]) => Math.max(0, kit.noise(x * 7, py * 6, z * 7) - 0.52) * 2.2 });
  skirt.userData.painted = true;
  return { "holz-dunkel": wood, gusseisen: iron.map((g) => cast(g, { wear: 0.5 })), leder: [skirt] };
}

export default defineAsset({
  id: "kellerraum-wand",
  budget: { triangles: 20000, size: [0.8, 1.06, 2.07], tolerance: 0.2 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.04, ground: false, wall: false });
    return kit.group(...laid(kit, stack(put(kit, bench(kit), { at: [...BENCH], rotate: [0, -90, 0] }), put(kit, rail(kit), { at: [...RAIL] }))));
  },
});
