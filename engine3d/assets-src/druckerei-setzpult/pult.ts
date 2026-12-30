// Pult: Korpus mit Schüben für weitere Setzkästen, gestemmte Seiten, schräge Platte mit Anschlagleiste. Vorn ist +Z, die Platte steigt nach hinten.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { moulding, panel, plank, walnut } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, label, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

export const PULT = { w: 1.3, d: 0.58, front: 0.86, slope: 17, foot: 0.1 } as const;
const { w: W, d: D, front: H, foot: F } = PULT, COLUMNS = 2, ROWS = 6, POST = 0.05;

/** Schub: Vorderbrett, Muschelgriff aus Eisen, Schildchen. `out` steht er offen */
function drawer(kit: Kit, col: number, row: number, out: number): Goods {
  const wide = (W - POST * 3) / COLUMNS, high = (H - F - 0.05) / ROWS, x = (col - (COLUMNS - 1) / 2) * (wide + POST), y = F + 0.012 + high * (row + 0.5), z = D / 2 - 0.022 + out;
  const wood = [walnut(kit, kit.place(kit.board(wide - 0.008, high - 0.008, 0.02, { bevel: 0.004, rim: 0 }), { at: [x, y, z] }), 0.1 + ((row * 7 + col * 3) % 5) * 0.05)];
  if (out > 0) for (const s of [-1, 1]) wood.push(kit.paint(kit.place(kit.board(0.01, high - 0.02, out + 0.05, { bevel: 0, rim: 0 }), { at: [x + s * (wide / 2 - 0.02), y - 0.002, z - out / 2 - 0.03] }), { tone: -0.1 }));
  if (out > 0) wood.push(kit.paint(kit.place(kit.board(wide - 0.05, 0.008, out + 0.05, { bevel: 0, rim: 0 }), { at: [x, y - high / 2 + 0.018, z - out / 2 - 0.03] }), { tone: -0.3, dirt: 0.4 }));
  const cup = cast(kit.place(kit.extrude([[-0.034, 0.012], [0.034, 0.012], [0.03, -0.01], [0.016, -0.018], [-0.016, -0.018], [-0.03, -0.01]], { depth: 0.017, bevel: 0.004, segments: 1, rim: 0 }), { at: [x, y, z + 0.009] }), { wear: 1 });
  const tag = put(kit, label(kit, { y: 0, w: 0.075, h: 0.034, rows: 1, tone: 0.15 }), { at: [x - wide * 0.31, y, z + 0.0106], rotate: [0, 0, ((row * 5 + col) % 3) - 1] });
  return stack({ "holz-dunkel": wood, gusseisen: [cup] }, tag);
}

/** Seitenwand: vorn niedriger als hinten, zwei gestemmte Füllungen übereinander */
function side(kit: Kit, s: number): BufferGeometry[] {
  const rise = Math.tan((PULT.slope * Math.PI) / 180) * D, body = kit.place(kit.extrude([[-D / 2, 0], [D / 2, 0], [D / 2, H + rise], [-D / 2, H]], { depth: 0.024, bevel: 0.004, segments: 1, center: true, rim: 0 }), { at: [s * (W / 2 - 0.014), 0, 0], rotate: [0, 90, 0] });
  const field = [[F + 0.03, 0.36], [F + 0.41, 0.33]].flatMap(([y, h], i) => {
    const p = panel(kit, D - 0.12, h!, { deep: 0.01, step: 0.14, seed: `seite${s}${i}` });
    return [p.frame, p.field].map((g) => kit.place(g, { at: [s * (W / 2 + 0.0035), y! + h! / 2, 0], rotate: [0, s * 90, 0] }));
  });
  // Rahmenhölzer um die Füllungen, sie stehen 3 mm vor der Wand
  const rails = [[F + 0.0, 0.06], [F + 0.4, 0.03]].map(([y, h], i) => kit.place(plank(kit, D - 0.004, h!, 0.006, `riegel${s}${i}`), { at: [s * (W / 2 + 0.001), y!, 0], rotate: [0, s * 90, 0] }));
  const posts = [-1, 1].map((k) => kit.place(plank(kit, 0.06, H - 0.02, 0.008, `pfosten${s}${k}`), { at: [s * (W / 2 + 0.001), H / 2, k * (D / 2 - 0.032)], rotate: [0, s * 90, 0] }));
  return [body, ...field, ...rails, ...posts].map((g) => walnut(kit, g, -0.05));
}

export function pult(kit: Kit): Goods {
  const wood: BufferGeometry[] = [side(kit, -1), side(kit, 1)].flat(), add = (w: number, h: number, d: number, at: V3, tone: number) => wood.push(walnut(kit, kit.place(kit.board(w, h, d, { bevel: 0.003, rim: 0 }), { at }), tone));
  for (const x of [-1, 0, 1]) add(POST - (x ? 0.012 : 0), H - F, 0.03, [x * (W / 2 - POST / 2 - (x ? 0.012 : 0)), F + (H - F) / 2, D / 2 - 0.018], 0);
  add(W - 0.05, 0.036, 0.03, [0, H - 0.02, D / 2 - 0.018], 0.1);
  add(W - 0.05, 0.03, 0.03, [0, F - 0.002, D / 2 - 0.018], 0);
  // Dunkler Korpus hinter den Schüben, damit keine Fuge ins Leere zeigt
  add(W - 0.06, H - F - 0.03, D - 0.1, [0, F + (H - F) / 2 - 0.01, -0.03], -0.9);
  wood.push(...moulding(kit, { w: W + 0.02, d: D + 0.012 }, [[0, 0], [0, 0.07], [0.008, 0.09], [0.014, 0.09]], { seed: "sockel" }).map((g) => walnut(kit, g, -0.1)));
  return stack({ "holz-dunkel": wood }, ...Array.from({ length: COLUMNS * ROWS }, (_, i) => drawer(kit, i % COLUMNS, Math.floor(i / COLUMNS), i === 7 ? 0.055 : 0)));
}
/** Legt etwas auf die schräge Platte: x quer, z in ihrer Ebene nach vorn, y darüber */
export const onSlope = (kit: Kit, goods: Goods, at: V3, turn = 0): Goods => {
  const middle = H + Math.tan((PULT.slope * Math.PI) / 180) * (D / 2);
  return put(kit, put(kit, put(kit, goods, { rotate: [0, turn, 0] }), { at }), { at: [0, middle, 0], rotate: [PULT.slope, 0, 0] });
};
/** Schräge Platte mit Leiste, an der die Kästen anliegen */
export function top(kit: Kit): Goods {
  const deep = D / Math.cos((PULT.slope * Math.PI) / 180) + 0.02, plate = walnut(kit, kit.place(kit.board(W + 0.02, 0.024, deep, { bevel: 0.005 }), { at: [0, 0.012, 0] }), 0.15), ledge = walnut(kit, kit.place(kit.board(W + 0.02, 0.05, 0.02, { bevel: 0.005, rim: 0 }), { at: [0, 0.025, deep / 2 - 0.01] }), 0.3);
  return onSlope(kit, { "holz-dunkel": [plate, ledge] }, [0, 0, 0]);
}
