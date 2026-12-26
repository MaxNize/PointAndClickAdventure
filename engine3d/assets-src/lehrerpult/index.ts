// Das Lehrerpult: ein Stehpult aus dunklem Nussbaum, zur Klasse hin die Sonne, das Zeichen für Gold, das in den Bänken fehlt. Unten
// rechts hat es einmal gebrannt, links ist eine Füllung gegen ein billiges Brett getauscht. Papier liegt nie darauf. Ursprung: Mitte
// am Boden, +Z zur Klasse. Die Schräge fällt zum Lehrer hin.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { fluted, moulding, panel, plank, spindle, walnut } from "../kit/joinery.ts";
import type { V2 } from "../kit/solid.ts";
import { type Goods, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { arm, LEVER, rack } from "./lever.ts";

const W = 0.9, D = 0.55, BODY = { w: 0.83, d: 0.48, low: 0.1, high: 0.86 } as const, TOP = { back: 0.945, front: 1.045, ledge: 0.165 } as const;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Ruß und Kohle unten rechts, nach oben ausgeleckt */
const scorch = (kit: Kit, g: BufferGeometry): BufferGeometry => own(kit.paint(g, { tone: -1, dirt: 0.9, wear: 0, where: ([x, y, z]) => { const far = Math.hypot((x - 0.33) * 1.5, Math.max(0, y - 0.12) * 0.72) + 0.12 * (kit.noise(x * 16, y * 9, 4) - 0.5); return z > 0.1 ? Math.min(1, Math.max(0, (0.36 - far) * 6)) : 0; } }));

const H = BODY.high - BODY.low, MID = (BODY.high + BODY.low) / 2, STILE = 0.05, RAIL = 0.07;
type Add = (g: BufferGeometry, at: readonly [number, number, number], turn: number, tone: number) => void;

/** Front: breite Mitte für die Sonne, daneben zwei schmale Füllungen. Gibt zurück, wo links die alte fehlt. */
function face(kit: Kit, add: Add): { patch: number; narrow: number } {
  const { w, d, low, high } = BODY, z = d / 2 - 0.012, narrow = 0.1, wide = w - 4 * STILE - 2 * narrow, side = (wide + STILE * 2 + narrow) / 2;
  [-(wide + STILE) / 2, (wide + STILE) / 2, -(w - STILE) / 2, (w - STILE) / 2].forEach((x, i) => add(plank(kit, STILE, H, 0.024, `rahmen/${i}`), [x, MID, z], 0, -0.18));
  for (const y of [low + RAIL / 2, high - RAIL / 2]) for (const [x, u] of [[0, wide], [-side, narrow], [side, narrow]] as const) add(plank(kit, u, RAIL, 0.0236, `quer/${y}/${x}`), [x, y, z], 0, -0.12);
  for (const [x, u, tone] of [[0, wide, 0.02], [side, narrow, -0.08]] as const) {
    const { frame, field } = panel(kit, u, H - 2 * RAIL, { deep: 0.014, grain: "y", step: 0.08, seed: `front/${x}` });
    add(frame, [x, MID, z + 0.012], 0, -0.22); add(field, [x, MID, z + 0.012], 0, tone);
  }
  return { patch: -side, narrow };
}
/** Zwei Seiten und die Rückseite zum Lehrer */
function flanks(kit: Kit, add: Add): void {
  const { w, d, low, high } = BODY;
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - 0.024), { frame, field } = panel(kit, d - 0.12, H - 2 * RAIL, { grain: "y", step: 0.1, seed: `seite/${side}` });
    for (const g of [frame, field]) add(g, [side * (w / 2 - 0.012), MID, 0], side * 90, -0.12);
    for (const z of [-1, 1]) add(plank(kit, 0.06, H, 0.024, `seite/${side}/${z}`), [x, MID, z * (d / 2 - 0.03)], side * 90, -0.2);
    for (const y of [low + RAIL / 2, high - RAIL / 2]) add(plank(kit, d - 0.12, RAIL, 0.0236, `seite/${side}/${y}`), [x, y, 0], side * 90, -0.15);
  }
  const { frame, field } = panel(kit, w - 0.1, H - 0.1, { grain: "y", step: 0.2, seed: "hinten" });
  for (const g of [frame, field]) add(g, [0, MID, -d / 2 + 0.016], 180, -0.3);
}

function body(kit: Kit): Goods {
  const { w, d, low, high } = BODY, holz: BufferGeometry[] = [];
  const add: Add = (g, at, turn, tone) => holz.push(scorch(kit, walnut(kit, kit.place(kit.refine(g, 0.12), { at, rotate: [0, turn, 0] }), tone)));
  holz.push(own(kit.paint(kit.place(kit.bevelBox(w - 0.06, H, d - 0.06, { bevel: 0 }), { at: [0, MID, 0] }), { tone: -0.8 })));
  const { patch, narrow } = face(kit, add);
  flanks(kit, add);
  // Links fehlt die alte Füllung: zwei Bretter, mit Nägeln darübergeschlagen
  for (const [i, y] of [MID - 0.16, MID + 0.155].entries()) holz.push(kit.paintWear(kit.paint(kit.place(kit.board(narrow + 0.05, 0.3 + 0.02 * i, 0.014, { bevel: 0.003, segments: 1, rim: 0 }), { at: [patch, y, d / 2 + 0.006], rotate: [0, 0, i ? -1.2 : 0.8] }), { tone: 0.75 }), { amount: 0.4, dirt: 0.3 }));
  const nails = kit.rivets([-1, 1].flatMap((s) => [-0.29, -0.03, 0.03, 0.29].map((y) => [patch + s * 0.055, MID + y, d / 2 + 0.0135] as const)), { radius: 0.0045, style: "flat" });
  // Säulen an den vorderen Ecken
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + 0.004), z = d / 2 + 0.004;
    holz.push(scorch(kit, walnut(kit, kit.place(fluted(0.021, H - 0.09, { flutes: 9 }), { at: [x, low + 0.045, z] }), 0.02)));
    for (const [y, flip] of [[low, 1], [high, -1]] as const) holz.push(scorch(kit, walnut(kit, kit.place(spindle(kit, [[0, 0], [0.03, 0], [0.03, 0.014], [0.024, 0.02], [0.029, 0.028], [0.024, 0.037], [0.021, 0.046], [0, 0.046]], 14), { at: [x, y, z], scale: [1, flip, 1] }), 0.05)));
  }
  return { holz, gusseisen: [nails] };
}

function top(kit: Kit): Goods {
  const { back, front, ledge } = TOP, half = D / 2, high = BODY.high;
  const base = moulding(kit, { w: W, d: D }, [[0, 0], [0, 0.058], [0.006, 0.066], [0.012, 0.07], [0.02, 0.09], [0.034, 0.1]], { step: 0.12, seed: "sockel" }).map((g) => scorch(kit, walnut(kit, g, -0.22, { wear: 0.75 })));
  const cornice = moulding(kit, { w: W, d: D }, [[0.036, high - 0.012], [0.03, high], [0.014, high + 0.022], [0.012, high + 0.03], [0, high + 0.036], [0, high + 0.058], [0.01, high + 0.064]], { step: 0.14, seed: "gesims" }).map((g) => walnut(kit, g, -0.05));
  const side: V2[] = [[-half + 0.012, high + 0.05], [half - 0.012, high + 0.05], [half - 0.012, front - 0.02], [ledge, front - 0.02], [-half + 0.012, back - 0.02]];
  const cheeks = [-1, 1].map((s) => walnut(kit, kit.place(kit.extrude(side, { depth: 0.02, bevel: 0.002, segments: 1, rim: 0 }), { at: [s * (W / 2 - 0.022) + 0.01, 0, 0], rotate: [0, -90, 0] }), -0.1));
  const facia = walnut(kit, kit.place(plank(kit, W - 0.03, front - high - 0.07, 0.02, "stirn"), { at: [0, (front + high + 0.03) / 2, half - 0.022] }), 0);
  const run = ledge + half, rise = front - back, slope = Math.atan2(rise, run), long = Math.hypot(run, rise), tilt = (-slope * 180) / Math.PI;
  const lid = kit.place(kit.refine(kit.board(W - 0.004, 0.022, long, { bevel: 0.004, segments: 1, rim: 0.012 }), 0.09), { at: [0, (back + front) / 2 - 0.011, (ledge - half) / 2], rotate: [tilt, 0, 0] });
  const flat = kit.place(kit.refine(kit.board(W, 0.022, half - ledge + 0.004, { bevel: 0.004, segments: 1, rim: 0.01 }), 0.07), { at: [0, front - 0.0105, (half + ledge) / 2] });
  const lip = walnut(kit, kit.place(kit.board(W - 0.05, 0.03, 0.016, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0, back + 0.006, -half + 0.012], rotate: [tilt, 0, 0] }), 0.1);
  for (const g of [lid, flat]) { walnut(kit, g, 0.04, { wear: 0.6 }); kit.paint(g, { wear: 0.8, tone: 0.45, where: ([x, , z]) => 0.8 * Math.exp(-((x / 0.24) ** 2) - ((z + 0.06) / 0.14) ** 2) * (0.5 + 0.6 * kit.noise(x * 9, z * 22, 2)) }); kit.paint(g, { tone: -1, dirt: 0.9, where: ([x, , z]) => Math.min(1, Math.max(0, kit.noise(x * 26, z * 26, 9) * 1.7 - 0.95)) * Math.exp(-(((x - 0.28) / 0.13) ** 2)) }); own(g); }
  return { holz: [...base, ...cornice, ...cheeks, facia, lid, flat, lip] };
}

/** Die Sonne: gezackter Kranz, Ring und Punkt, von einem Jahrhundert Ärmeln und Kreide halb blind */
function sun(kit: Kit): Goods {
  const y = 0.49, z = BODY.d / 2 + 0.002, n = 32;
  const star: V2[] = Array.from({ length: n }, (_, i) => { const a = (i * 2 * Math.PI) / n, r = i % 2 ? 0.104 : i % 4 ? 0.142 : 0.172; return [Math.sin(a) * r, Math.cos(a) * r]; });
  const rays = kit.place(kit.extrude({ outline: star, holes: [Array.from({ length: 28 }, (_, i): V2 => { const a = (i * 2 * Math.PI) / 28; return [Math.cos(a) * 0.082, Math.sin(a) * 0.082]; })] }, { depth: 0.007, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, y, z] });
  const face = (profile: V2[], segments: number) => kit.place(kit.lathe(profile, { segments, bevel: 0, crease: 40 }), { rotate: [90, 0, 0], at: [0, y, z] });
  const ring = face([[0.072, 0], [0.094, 0], [0.096, 0.008], [0.09, 0.015], [0.08, 0.016], [0.074, 0.01]], 40), dot = face([[0, 0], [0.024, 0], [0.025, 0.006], [0.018, 0.013], [0, 0.0165]], 22);
  const brass = [rays, ring, dot].map((g) => own(kit.paint(kit.paintWear(g, { amount: 0.8, dirt: 0.6, radius: 0.005 }), { dirt: 0.35, where: ([x, v]) => kit.noise(x * 14, v * 14, 6) })));
  return { messing: brass };
}

/** Auf dem Sims: Glocke, Tintenfass, zwei Stück Kreide. Kein Papier, er macht das aus dem Kopf. */
function desk(kit: Kit): Goods {
  const y = TOP.front + 0.0005, z = 0.222;
  const bell = kit.place(kit.lathe([[0, 0.05], [0.026, 0.048], [0.031, 0], [0.036, 0], [0.036, 0.004], [0.03, 0.016], [0.026, 0.034], [0.018, 0.05], [0.006, 0.056], [0, 0.057]], { segments: 26, bevel: 0, crease: 44 }), { at: [0.31, y, z] }), knob = kit.place(kit.lathe([[0, 0], [0.006, 0], [0.0075, 0.012], [0.011, 0.03], [0.0125, 0.05], [0.008, 0.066], [0, 0.07]], { segments: 14, bevel: 0, crease: 50 }), { at: [0.31, y + 0.055, z] });
  const pot = kit.place(kit.lathe([[0, 0], [0.026, 0], [0.028, 0.004], [0.027, 0.026], [0.018, 0.034], [0.018, 0.04], [0.013, 0.04], [0.013, 0.033], [0, 0.033]], { segments: 20, bevel: 0, crease: 40 }), { at: [-0.12, y, z + 0.004] });
  const chalks = [[0.02, 0.012, 62, 0.05], [0.075, -0.012, 98, 0.032]].map(([x, dz, turn, long]) => own(kit.paint(kit.place(kit.lathe([[0, 0], [0.006, 0.001], [0.0065, long!], [0, long!]], { segments: 9, bevel: 0 }), { rotate: [90, turn!, 0], at: [x!, y + 0.0066, z + dz!] }), { dirt: 1 })));
  return { messing: [bell, pot].map((g) => own(kit.paint(kit.paintWear(g, { amount: 0.7, dirt: 0.5, radius: 0.006 }), { dirt: 0.2 }))), holz: [walnut(kit, knob, -0.3)], stein: chalks };
}

export default defineAsset({
  id: "lehrerpult",
  budget: { triangles: 30000, size: [0.98, 1.48, 0.56], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.2, dirt: 0.25, wall: false, growth: 0.1 });
    return kit.group(
      ...shelve(kit, stack(body(kit), top(kit), sun(kit), desk(kit), rack(kit))), arm(kit),
      kit.hotspot("hotspot-pult", kit.place(kit.bevelBox(W, 1.05, D, { bevel: 0 }), { at: [0, 0.525, 0] })),
      kit.hotspot("hotspot-laeden", kit.place(kit.bevelBox(0.13, 0.6, 0.42, { bevel: 0 }), { at: [LEVER.x - 0.01, 1.22, 0] })),
    );
  },
});
