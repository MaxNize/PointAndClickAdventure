// Unterbau des Vorführtischs: links und rechts ein Schrank mit Füllungen, dazwischen ein offenes Fach für Löscheimer und Sand.
// Auf der Zarge zur Klasse hin die sieben Zeichen der Metalle, dieselben wie am Planetenwerk darüber.
import type { BufferGeometry } from "three";
import { SIGNS } from "../fenster-rund/signs.ts";
import { cast } from "../kit/fittings.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { border, panel, plank, walnut } from "../kit/joinery.ts";
import { type Goods, put, stack } from "../kit/stores.ts";

const FRONT = 0.215, W = 2.24, UNDER = 0.757, BAY: V2 = [-0.36, 0.36];
/** Über dem Fach zog der Ruß hoch, als es unter dem Tisch brannte */
const scorch = (kit: Kit, g: BufferGeometry): BufferGeometry => {
  const out = kit.paint(g, { tone: -1, wear: 0, dirt: 0.5, where: ([x, y, z]) => (z > 0.1 ? Math.max(0, 1 - Math.hypot((x - 0.3) * 1.6, (y - 0.7) * 1.5) / 0.42) * (0.55 + 0.9 * kit.noise(x * 11, y * 5, 2)) : 0) });
  // Unten bespritzt und verstaubt, wo der Besen anstößt
  const low = kit.paint(out, { dirt: 0.75, tone: -0.4, where: ([x, y]) => Math.max(0, 1 - y / (0.12 + 0.08 * kit.noise(x * 9, 1, 4))) });
  low.userData.painted = true;
  return low;
};

function cupboard(kit: Kit, side: number): Goods {
  const random = kit.rng(`schrank${side}`), from = BAY[1], w = W / 2 - from, mid = side * (from + w / 2), h = UNDER - 0.19, wood: BufferGeometry[] = [], brass: BufferGeometry[] = [];
  const beam = (bw: number, bh: number, t: number, at: V3, tone: number, id: string) => wood.push(walnut(kit, kit.place(plank(kit, bw, bh, t, id, 0.004), { at }), tone));
  for (const k of [-1, 1]) beam(0.055, UNDER, 0.055, [mid + k * (w / 2 - 0.0275), UNDER / 2, FRONT - 0.025], 0.1, `stollen${side}${k}`);
  for (const k of [-1, 1]) wood.push(walnut(kit, kit.place(kit.board(0.024, UNDER - 0.08, FRONT * 2 - 0.06, { bevel: 0.002, rim: 0 }), { at: [mid + k * (w / 2 - 0.016), UNDER / 2 + 0.04, -0.01] }), -0.1));
  const leaf = (w - 0.12) / 2;
  for (const k of [-1, 1]) {
    const { frame, field } = panel(kit, leaf - 0.006, h - 0.012, { deep: 0.016, grain: "y", step: 0.09, seed: `tuer${side}${k}` }), at: V3 = [mid + (k * leaf) / 2, 0.1 + h / 2, FRONT - 0.018];
    wood.push(...[frame, field].map((g, i) => walnut(kit, kit.place(g, { at }), (i ? -0.05 : 0.15) + (random() - 0.5) * 0.15, { seed: `t${side}${k}` })));
    // Aufgesetzte Leiste rund um die Füllung: Ihre Schattenkante gliedert die dunkle Front
    wood.push(walnut(kit, kit.place(border(leaf - 0.09, h - 0.11, 0.017, 0.014), { at: [at[0], at[1], at[2] + 0.002] }), 0.42, { seed: `l${side}${k}` }));
    const x = at[0] - k * (leaf / 2 - 0.03);
    brass.push(cast(kit.place(kit.lathe([[0, 0], [0.013, 0], [0.012, 0.003], [0.005, 0.005], [0.005, 0.012], [0.014, 0.02], [0.013, 0.028], [0, 0.032]], { segments: 14, bevel: 0 }), { at: [x, at[1] + 0.05, FRONT - 0.01], rotate: [90, 0, 0] }), { wear: 0.7 }));
    for (const v of [-0.18, 0.18]) brass.push(kit.paint(kit.place(kit.bevelBox(0.05, 0.016, 0.004, { bevel: 0.0015, segments: 1, rim: 0 }), { at: [at[0] + k * (leaf / 2 - 0.02), at[1] + v, FRONT - 0.008] }), { dirt: 0.4, wear: 0.3 }));
  }
  wood.push(kit.place(kit.board(w - 0.06, UNDER - 0.12, 0.012, { bevel: 0, rim: 0, tone: -0.7 }), { at: [mid, UNDER / 2 + 0.04, FRONT - 0.045] }), kit.place(kit.board(w - 0.06, UNDER - 0.12, 0.014, { bevel: 0, rim: 0, tone: -0.4 }), { at: [mid, UNDER / 2 + 0.04, -FRONT + 0.02] }));
  beam(w - 0.1, 0.05, 0.03, [mid, 0.075, FRONT - 0.02], 0.05, `sockel${side}`);
  for (const k of [-1, 1]) wood.push(walnut(kit, kit.place(kit.lathe([[0, 0], [0.024, 0], [0.034, 0.012], [0.034, 0.03], [0.022, 0.044], [0.026, 0.05], [0, 0.05]], { segments: 10, bevel: 0 }), { at: [mid + k * (w / 2 - 0.0275), 0, -FRONT + 0.04] }), -0.2));
  return { "holz-dunkel": wood, messing: brass };
}
/** Zarge mit den Zeichen, eingelegt in Messing. Reihenfolge der Ringe von außen nach innen, das Gold in der Mitte */
function apron(kit: Kit): Goods {
  const names = ["blei", "zinn", "eisen", "gold", "kupfer", "quecksilber", "silber"], y = UNDER - 0.047, brass: BufferGeometry[] = [], dark: BufferGeometry[] = [], wood = [walnut(kit, kit.place(kit.refine(plank(kit, W, 0.094, 0.028, "zarge", 0.004), 0.2), { at: [0, y, FRONT + 0.002] }), 0.12), walnut(kit, kit.place(plank(kit, W, 0.09, 0.024, "zarge-hinten", 0.003), { at: [0, y, -FRONT + 0.01] }), -0.2)];
  for (const [i, name] of names.entries()) {
    const x = -0.96 + i * 0.32, big = name === "gold" ? 1.15 : 1, z = FRONT + 0.0155;
    // Messingscheibe, das Zeichen darin schwarz ausgelegt. Das Gold in der Mitte ist am meisten angefasst worden
    brass.push(cast(kit.place(kit.lathe([[0.037 * big, 0], [0.0365 * big, 0.003], [0.0335 * big, 0.0042], [0.032 * big, 0.0026], [0, 0.0026]], { segments: 28, bevel: 0 }), { at: [x, y - 0.006, z], rotate: [90, 0, 0] }), { wear: name === "gold" ? 0.6 : 0.18, dirt: name === "gold" ? 0.3 : 0.55 }));
    dark.push(...SIGNS[name]!.map((path) => kit.tube(path.map(([u, v]): V3 => [x + u * 0.05 * big, y - 0.006 + v * 0.05 * big, z + 0.0026]), 0.0029, { radial: 4, bend: 0 })));
  }
  return { "holz-dunkel": wood, messing: brass, tafel: dark };
}
/** Löscheimer aus Leder mit Sand, Blasebalg am Haken: Beides wurde schon gebraucht */
function bay(kit: Kit): Goods {
  const pail = kit.paint(kit.lathe([[0, 0], [0.092, 0], [0.1, 0.01], [0.122, 0.2], [0.13, 0.205], [0.13, 0.217], [0.116, 0.217], [0.112, 0.2], [0.104, 0.15], [0, 0.15]], { segments: 26, bevel: 0 }), { tone: 0.35, wear: 0.3 });
  const hoops = [0.035, 0.165].map((v) => cast(kit.place(kit.lathe([[0.1 + v * 0.115, 0], [0.105 + v * 0.115, 0], [0.107 + v * 0.115, 0.018], [0.102 + v * 0.115, 0.018]], { segments: 26, bevel: 0 }), { at: [0, v, 0] }), { wear: 0.4, dirt: 0.4 }));
  const grip = kit.tube([[-0.126, 0.2, 0], [-0.118, 0.27, 0.035], [0, 0.315, 0.06], [0.118, 0.27, 0.035], [0.126, 0.2, 0]], 0.0055, { radial: 7, bend: 0.05 });
  const sand = kit.paint(kit.lathe([[0, 0.192], [0.04, 0.188], [0.09, 0.166], [0.108, 0.158], [0, 0.156]], { segments: 22, bevel: 0 }), { tone: 0.8 });
  const wing = (s: number) => kit.place(kit.extrude([[0, 0.17], [0.05, 0.155], [0.085, 0.1], [0.08, 0.04], [0.035, -0.02], [0.018, -0.1], [-0.018, -0.1], [-0.035, -0.02], [-0.08, 0.04], [-0.085, 0.1], [-0.05, 0.155]].map(([x, y]): V2 => [x!, y!]).reverse(), { depth: 0.012, bevel: 0.003, segments: 1, rim: 0 }), { at: [0, 0, s * 0.026 - 0.006] });
  const lung = kit.place(kit.lathe([[0, -0.024], [0.07, -0.024], [0.055, -0.012], [0.072, 0], [0.055, 0.012], [0.07, 0.024], [0, 0.024]], { segments: 20, bevel: 0 }), { at: [0, 0.075, 0], rotate: [90, 0, 0], scale: [1, 1, 1] });
  const nose = kit.lathe([[0, -0.2], [0.006, -0.2], [0.014, -0.1], [0, -0.1]], { segments: 10, bevel: 0 });
  return stack(
    put(kit, { leder: [pail], gusseisen: [...hoops, cast(grip, { wear: 0.5 })], papier: [sand] }, { at: [-0.12, 0.13, 0.02], rotate: [0, 24, 0] }),
    put(kit, { holz: [wing(-1), wing(1)].map((g) => kit.paint(g, { tone: 0.1, wear: 0.4 })), leder: [lung], messing: [cast(nose, { wear: 0.4 })] }, { at: [0.2, 0.36, -0.02], rotate: [-14, -22, 6] }),
    { "holz-dunkel": [walnut(kit, kit.place(plank(kit, 0.74, 0.026, 0.38, "ablage"), { at: [0, 0.115, 0] }), -0.1), kit.place(kit.board(0.74, UNDER - 0.14, 0.014, { bevel: 0, rim: 0, tone: -0.45 }), { at: [0, UNDER / 2 + 0.05, -FRONT + 0.03] })] },
  );
}
export function body(kit: Kit): Goods {
  const all = stack(cupboard(kit, -1), cupboard(kit, 1), apron(kit), bay(kit));
  all["holz-dunkel"] = all["holz-dunkel"]!.map((g) => scorch(kit, g));
  return all;
}
