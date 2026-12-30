// Druckwerk: Tiegel mit Rippen, das geknickte Kniegelenk darüber, zwei Tragfedern und der Bengel, mit dem man das Knie streckt. Alles steht still.
import type { BufferGeometry } from "three";
import { cast, nuts, turned } from "../kit/fittings.ts";
import { spindle } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { FRAME, LEVER, MID, PLATEN } from "./layout.ts";

const KNEE: V2 = [MID + 0.085, 1.42];
/** Lasche mit zwei Augen von a nach b in der Ansicht von vorn, Mitte bei z */
function strap(kit: Kit, a: V2, b: V2, r: number, thick: number, z: number): BufferGeometry {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]), turn = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, half = (x: number, from: number): V2[] => Array.from({ length: 9 }, (_, i): V2 => { const w = ((from + i * 22.5) * Math.PI) / 180; return [x + Math.cos(w) * r, Math.sin(w) * r]; });
  const waist: V2[] = [[long * 0.72, r * 0.72], [long * 0.28, r * 0.72]];
  const body = kit.extrude([...half(long, -90), ...waist, ...half(0, 90), ...waist.map(([x, y]): V2 => [long - x, -y])], { depth: thick, bevel: 0.005, segments: 1, center: true, rim: 0 });
  return cast(kit.place(body, { at: [a[0], a[1], z], rotate: [0, 0, turn] }), { wear: 0.9 });
}
/** Bolzen quer durch das Gelenk, mit Kopf auf beiden Seiten */
const pin = (kit: Kit, [x, y]: V2, half: number, r = 0.024): BufferGeometry => kit.paint(kit.place(turned([[0, -half - 0.012], [r * 0.8, -half - 0.012], [r, -half - 0.006], [r, half + 0.006], [r * 0.8, half + 0.012], [0, half + 0.012]], { segments: 14 }), { at: [x, y, 0] }), { wear: 0.7 });

function platen(kit: Kit): BufferGeometry[] {
  const { half: [w, d], bottom, top, boss } = PLATEN;
  const rib = (long: number, turn: number) => kit.place(kit.extrude([[-long, 0], [long, 0], [long, 0.012], [0.07, 0.07], [-0.07, 0.07], [-long, 0.012]], { depth: 0.022, bevel: 0.004, segments: 1, center: true, rim: 0 }), { at: [MID, top - 0.002, 0], rotate: [0, turn, 0] });
  const hub = kit.place(kit.lathe([[0, top], [0.1, top], [0.1, top + 0.03], [0.078, top + 0.05], [0.07, boss - 0.02], [0.05, boss], [0, boss]], { segments: 22, bevel: 0, crease: 34 }), { at: [MID, 0, 0] });
  return [
    cast(kit.place(kit.bevelBox(w * 2, top - bottom, d * 2, { bevel: 0.007, segments: 2, rim: 0 }), { at: [MID, (top + bottom) / 2, 0] }), { wear: 1 }),
    ...[rib(w - 0.02, 0), rib(d - 0.02, 90), rib(0.36, 43), rib(0.36, -43)].map((g) => cast(g, { wear: 0.8 })), cast(hub, { axis: 1 }),
  ];
}
/** Bengel: lange gebogene Stange mit Holzgriff, unten an der Säule drehbar */
function bar(kit: Kit): Goods {
  const [x, y, z] = LEVER, ring = kit.place(kit.lathe([[0.036, -0.055], [0.066, -0.055], [0.07, -0.045], [0.07, 0.045], [0.066, 0.055], [0.036, 0.055]], { segments: 20, bevel: 0 }), { at: [x, y, z] });
  const path: V3[] = [[x, y, z + 0.05], [x + 0.1, y + 0.004, z + 0.075], [0.02, y + 0.03, z + 0.082], [0.34, y + 0.018, z + 0.078], [0.52, y - 0.028, z + 0.07]];
  const rod = kit.paint(kit.tube(path, 0.0165, { radial: 10, bend: 0.2, bendSegments: 5, taper: (t) => 1.25 - 0.4 * t }), { wear: 0.35, dirt: 0.15 });
  rod.userData.painted = true;
  const grip = spindle(kit, [[0, 0], [0.014, 0], [0.018, 0.012], [0.017, 0.05], [0.0215, 0.1], [0.0205, 0.14], [0.014, 0.17], [0, 0.176]], 14);
  const held = kit.paint(kit.place(grip, { at: [0.505, y - 0.0245, z + 0.071], rotate: [0, 3, -104] }), { tone: 0.35, wear: 0.6 });
  held.userData.painted = true;
  const arm = kit.paint(kit.tube([[x + 0.05, y, z - 0.03], [x + 0.2, y, z - 0.16], [KNEE[0] - 0.02, y, 0.1]], 0.015, { radial: 8, bend: 0.06 }), { wear: 0.25, dirt: 0.2 });
  arm.userData.painted = true;
  return { gusseisen: [cast(ring, { axis: 1, wear: 0.7 })], "eisen-matt": [rod, arm], holz: [held] };
}

export function press(kit: Kit): Goods {
  const low: V2 = [MID, PLATEN.boss + 0.012], high: V2 = [MID, FRAME.head + 0.012], levered = bar(kit), sides = [-1, 1];
  const links = sides.flatMap((s) => [strap(kit, low, KNEE, 0.046, 0.04, s * 0.052), strap(kit, KNEE, high, 0.05, 0.036, s * 0.096)]);
  const block = cast(kit.place(kit.bevelBox(0.17, 0.09, 0.3, { bevel: 0.012, rim: 0 }), { at: [MID, FRAME.head + 0.035, 0] }), { wear: 0.8 });
  const rods = sides.map((s) => kit.place(kit.lathe([[0, 1.04], [0.0085, 1.04], [0.0085, 1.76], [0, 1.76]], { segments: 8, bevel: 0 }), { at: [MID + s * 0.2, 0, 0] }));
  const cups = sides.map((s) => kit.place(kit.lathe([[0, 1.468], [0.036, 1.468], [0.036, 1.482], [0, 1.482]], { segments: 14, bevel: 0 }), { at: [MID + s * 0.2, 0, 0] }));
  const coils = sides.map((s) => kit.place(kit.spring({ radius: 0.026, height: 0.24, turns: 7, wire: 0.0055 }), { at: [MID + s * 0.2, 1.484, 0] }));
  return {
    gusseisen: [...platen(kit), ...links, block, ...levered.gusseisen!],
    "eisen-matt": [pin(kit, low, 0.076), pin(kit, KNEE, 0.116, 0.03), pin(kit, high, 0.118), ...rods, ...coils, ...levered["eisen-matt"]!].map((g) => { kit.paint(g, { tone: -0.45, dirt: 0.3 }); g.userData.painted = true; return g; }),
    nietenstahl: [...cups, nuts(sides.map((s): V3 => [MID + s * 0.2, PLATEN.top + 0.004, 0]), 0.017, [0, 1, 0])],
    holz: levered.holz!,
  };
}
