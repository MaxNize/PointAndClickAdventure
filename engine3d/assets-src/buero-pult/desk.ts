// Das Möbel: zwei Kästen mit gestemmten Füllungen, dazwischen nach vorn eine Blende, darauf die Platte mit eingelassenem Leder. Vorn (+Z)
// steht, wer vorgeladen ist. Ordo Cera sitzt hinten, dort sind die Schubladen.
import type { BufferGeometry } from "three";
import { sheet } from "../kit/ink.ts";
import { moulding, panel, plank, walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";

export const TOP = 0.78, WIDE = 1.7, DEEP = 0.7;
const BOX = { x: 0.6, w: 0.42, d: 0.62, h: 0.735 } as const, LIP = 0.014, RAIL = 0.085;
export const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const near = (a: number, b: number, r: number) => Math.max(0, 1 - Math.abs(a - b) / r);

/** Dichtere Maserung: Das Pult füllt in den Gesprächen das Bild, da wirkt die übliche Faser wie verwaschen */
export const dense = (g: BufferGeometry, by: number): BufferGeometry => { const { uv } = g.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * by, uv.getY(i) * by); return g; };
/** Rahmen und Füllungen in XY, Blick nach +Z, Fuß bei y = 0, Mitte bei x = 0 */
function face(kit: Kit, w: number, h: number, count: number, seed: string, low = 0.045): BufferGeometry[] {
  const stile = 0.055, head = 0.05, open = (w - stile * (count + 1)) / count, high = h - low - head, out: BufferGeometry[] = [];
  const bar = (bw: number, bh: number, x: number, y: number, tone: number) => out.push(walnut(kit, kit.place(plank(kit, bw, bh, 0.022, `${seed}/${out.length}`, 0.0018), { at: [x, y, -0.011] }), tone));
  bar(w, head, 0, h - head / 2, 0.02); bar(w, low, 0, low / 2, -0.06);
  for (let i = 0; i <= count; i++) bar(stile, high, -w / 2 + stile / 2 + i * (open + stile), low + high / 2, 0.06);
  for (let i = 0; i < count; i++) {
    const { frame, field } = panel(kit, open, high, { deep: 0.015, grain: open > high ? "x" : "y", step: 0.09, seed: `${seed}/f${i}` });
    out.push(...[walnut(kit, frame, 0.12, { wear: 0.6 }), walnut(kit, field, 0.2, { wear: 0.6 })].map((g) => kit.place(g, { at: [-w / 2 + stile + open / 2 + i * (open + stile), low + high / 2, 0] })));
  }
  return out;
}
/** Drei Schubladen je Kasten, glatt, mit einem Knopf aus Silber */
function drawers(kit: Kit, x: number, goods: Required<Pick<Goods, "holz-dunkel" | "stahl-blank">>) {
  [0.2, 0.41, 0.6].forEach((y, i) => {
    const h = i === 2 ? 0.14 : 0.19;
    goods["holz-dunkel"].push(walnut(kit, kit.place(plank(kit, BOX.w - 0.05, h, 0.02, `lade/${x}/${i}`), { at: [x, y, -BOX.d / 2 - 0.004], rotate: [0, 180, 0] }), 0.1));
    goods["stahl-blank"].push(kit.place(kit.lathe([[0, 0], [0.013, 0], [0.006, 0.004], [0.006, 0.012], [0.014, 0.02], [0.012, 0.027], [0, 0.029]], { segments: 14, bevel: 0 }), { at: [x, y, -BOX.d / 2 - 0.013], rotate: [-90, 0, 0] }));
  });
}
function body(kit: Kit): Goods {
  const wood: BufferGeometry[] = [], steel: BufferGeometry[] = [], goods = { "holz-dunkel": wood, "stahl-blank": steel };
  for (const s of [-1, 1]) {
    const x = s * BOX.x, on = (list: BufferGeometry[], at: V3, turn: number) => wood.push(...list.map((g) => kit.place(g, { at, rotate: [0, turn, 0] })));
    on(face(kit, BOX.w, BOX.h - 0.08, 1, `vorn${s}`), [x, 0.08, BOX.d / 2], 0);
    on(face(kit, BOX.d, BOX.h - 0.08, 2, `aussen${s}`), [x + (s * BOX.w) / 2, 0.08, 0], s * 90);
    on([walnut(kit, kit.place(plank(kit, BOX.d, BOX.h - 0.08, 0.02, `innen${s}`), { at: [0, (BOX.h - 0.08) / 2, -0.01] }), -0.1)], [x - (s * BOX.w) / 2, 0.08, 0], -s * 90);
    wood.push(kit.paint(kit.place(kit.bevelBox(BOX.w - 0.036, BOX.h - 0.02, BOX.d - 0.036, { bevel: 0, rim: 0 }), { at: [x, BOX.h / 2, 0] }), { tone: -0.6 }));
    // Sockel, unten vom Wischen dunkel und von Schuhen bestoßen
    wood.push(...moulding(kit, { w: BOX.w + 0.03, d: BOX.d + 0.03 }, [[0, 0], [0, 0.064], [0.003, 0.072], [0.011, 0.078], [0.014, 0.09], [0.024, 0.092]], { step: 0.07, seed: `sockel${s}` }).map((g) => kit.paint(walnut(kit, kit.place(g, { at: [x, 0, 0] }), -0.12, { wear: 0.8 }), { dirt: 0.6, where: ([, y]) => near(y, 0, 0.04) })));
    drawers(kit, x, goods);
  }
  wood.push(...face(kit, 0.79, 0.55, 2, "blende", 0.05).map((g) => kit.place(g, { at: [0, 0.18, 0.275] })), walnut(kit, kit.place(kit.board(0.79, 0.55, 0.014, { bevel: 0.002, rim: 0 }), { at: [0, 0.455, 0.246] }), -0.3));
  return goods;
}
/** Platte: vier Friese um das Leder, außen ein Profil mit gerundeter Nase. Wo Hände aufliegen, ist sie blank. */
function plate(kit: Kit): Goods {
  const w = WIDE - 2 * LIP, d = DEEP - 2 * LIP, thick = 0.03, wood: BufferGeometry[] = [];
  const rub = (g: BufferGeometry, tone: number) => own(kit.paint(kit.paint(walnut(kit, g, tone, { wear: 0.5 }), { wear: 0.4, where: ([x, , z]) => (z < 0 ? near(x, 0, 0.42) : 0) * kit.noise(x * 11, z * 9, 3) }), { dirt: 0.45, tone: tone - 0.35, where: ([x, , z]) => 0.6 * Math.max(0, kit.noise(x * 6, z * 13, 8) - 0.58) * 2.4 }));
  const frieze = (long: number, across: boolean, at: V2, tone: number) => { const g = plankOf(kit, RAIL, long, thick, { bevel: 0.0008, rows: Math.round(long / 0.045), ends: false }); wood.push(rub(kit.place(across ? lying(kit, g, [0, 0, 0]) : g, { at: [at[0], TOP - thick / 2, at[1]], rotate: [-90, 0, 0] }), tone)); };
  for (const s of [-1, 1]) { frieze(w, true, [0, s * (d / 2 - RAIL / 2)], s * 0.06 + 0.1); frieze(d - 2 * RAIL, false, [s * (w / 2 - RAIL / 2), 0], 0.02 - s * 0.05); }
  wood.push(...moulding(kit, { w: WIDE, d: DEEP }, [[0.032, 0], [0.026, 0.003], [0.02, 0.012], [0.007, 0.016], [0.0015, 0.021], [0, 0.028], [0.0015, 0.036], [0.006, 0.0425], [0.0125, 0.045], [0.0145, 0.0435]], { step: 0.05, seed: "nase" }).map((g) => walnut(kit, kit.place(g, { at: [0, TOP - 0.045, 0] }), 0.14, { wear: 0.75 })));
  wood.push(kit.paint(kit.place(kit.bevelBox(w - 0.04, 0.02, d - 0.04, { bevel: 0, rim: 0 }), { at: [0, TOP - 0.032, 0] }), { tone: -0.7 }));
  return { "holz-dunkel": wood.map((g) => dense(g, 2)) };
}
/** Leder 1,5 mm tiefer, in der Fläche kaum sichtbar uneben, mit einem Silberfaden und einer blind gepressten Linie */
function leather(kit: Kit): Goods {
  const w = WIDE - 2 * (LIP + RAIL), d = DEEP - 2 * (LIP + RAIL), y = TOP - 0.0015;
  const hide = kit.deform(kit.place(sheet(w, d, 0.003, 44, 18), { at: [0, y - 0.003, 0], rotate: [-90, 0, 0] }), (p) => { if (p.y > y - 0.001) p.y += 0.0005 * (kit.noise(p.x * 24, p.z * 24, 1) - 0.5) + 0.0003 * (kit.noise(p.x * 70, p.z * 70, 2) - 0.5); });
  kit.paint(hide, { tone: 0.3, dirt: 0.1 });
  kit.paint(hide, { wear: 0.3, tone: 0.55, where: ([x, , z]) => 0.75 * Math.exp(-((x / 0.34) ** 2) - ((z + 0.16) / 0.13) ** 2) * (0.35 + kit.noise(x * 16, z * 16, 5) * 0.65) });
  kit.paint(hide, { dirt: 0.55, tone: -0.2, where: ([x, , z]) => Math.max(near(Math.abs(x), w / 2, 0.02), near(Math.abs(z), d / 2, 0.02)) * 0.8 });
  const line = (inset: number, wide: number, high: number) => { const a = w / 2 - inset, b = d / 2 - inset; return ([[0, b, 2 * a, wide], [0, -b, 2 * a, wide], [a, 0, wide, 2 * b], [-a, 0, wide, 2 * b]] as const).map(([x, z, lw, ld]) => kit.place(sheet(lw + (lw > ld ? wide : 0), ld, high, lw > ld ? 24 : 1, lw > ld ? 1 : 10), { at: [x, y - 0.0001, z], rotate: [-90, 0, 0] })); };
  const rubbed = (g: BufferGeometry) => own(kit.paint(g, { dirt: 0.8, tone: -0.7, where: ([x, , z]) => Math.max(0, kit.noise(x * 19, z * 19, 6) - 0.45) * 1.8 }));
  return { leder: [own(hide), ...line(0.027, 0.0012, 0.0006).map((g) => own(kit.paint(g, { tone: -0.9 })))], "stahl-blank": line(0.02, 0.0026, 0.0007).map(rubbed) };
}
export const desk = (kit: Kit): Goods => stack(body(kit), plate(kit));
export const pad = leather;
