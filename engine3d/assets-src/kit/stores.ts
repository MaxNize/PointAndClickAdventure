// Vorräte für Regale: Dosen, Kannen, Schachteln, Trichter, Rollen, Etiketten. Sparsam, weil viele davon nebeneinander stehen.
// Einbinden: import { shelve, tin } from "../kit/stores.ts" (kein Teil von `kit`, wie fittings.ts).
//
// Jede Funktion gibt `Goods` zurück: je Material eine Liste von Geometrien, Fuß bei y = 0, Schauseite +Z. `put` stellt sie
// an ihren Platz, `shelve` macht daraus je Material genau ein Mesh.
import type { BufferGeometry, Mesh } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { cast } from "./fittings.ts";
import { sheet, wrapAround } from "./ink.ts";
import type { Placement, V2, V3 } from "./solid.ts";
import type { Kit } from "./types.ts";

export type Goods = Partial<Record<MaterialName, BufferGeometry[]>>;

/** Mehrere Waren zu einer. */
export function stack(...goods: readonly Goods[]): Goods {
  const all: Goods = {};
  for (const g of goods) for (const [name, list] of Object.entries(g) as [MaterialName, BufferGeometry[]][]) (all[name] ??= []).push(...list);
  return all;
}

/** Stellt eine Ware an ihren Platz. */
export const put = (kit: Kit, goods: Goods, placement: Placement): Goods =>
  Object.fromEntries(Object.entries(goods).map(([name, list]) => [name, list!.map((g) => kit.place(g, placement))])) as Goods;

/** Je Material ein Mesh. */
export const shelve = (kit: Kit, goods: Goods): Mesh[] =>
  (Object.entries(goods) as [MaterialName, BufferGeometry[]][]).map(([name, list]) => kit.mesh(kit.merge(list), name));

/** Etikett: Mitte in der Höhe, Breite und Höhe in Metern, `rows` gedruckte Zeilen, `tone` −1 vergilbt bis 1 hell. */
export type Label = { y: number; w: number; h: number; rows?: number; tone?: number };

/** Etikett auf einer Rundung vom Radius `r`, ohne `r` flach auf der Ebene z = 0. */
export function label(kit: Kit, { y, w, h, rows = 2, tone = 0.2 }: Label, r?: number): Goods {
  const lay = (g: BufferGeometry, off: number, lift: number) => {
    const at = kit.place(g, { at: [off, y + lift, 0] });
    const bent = r === undefined ? at : kit.deform(at, wrapAround(r + 0.0006));
    bent.userData.painted = true;
    return bent;
  };
  const columns = r === undefined ? 1 : Math.max(3, Math.round(w / r / 0.36));
  const paper = kit.paint(lay(sheet(w, h, 0.0012, columns), 0, 0), { tone, dirt: 0.12 });
  // Linker Rand der Zeilen bündig, die letzte kürzer, wie von Hand ausgefüllt
  const lines = Array.from({ length: rows }, (_, i) => {
    const long = w * (i === rows - 1 && rows > 1 ? 0.42 : 0.7), thick = h * (i ? 0.1 : 0.2);
    // Höher als das Papier zwischen zwei Knicken einsinkt, sonst reißt die Zeile auf
    return lay(sheet(long, thick, r === undefined ? 0.0022 : 0.0034, r === undefined ? 1 : Math.max(2, Math.round(columns * 0.7))), (long - w * 0.78) / 2, h * (0.26 - (i * 0.56) / Math.max(1, rows - 1 || 1)));
  });
  return { papier: [paper], ...(lines.length ? { tafel: lines } : {}) };
}

export type Tin = { r: number; h: number; label?: Label; /** `flat` Deckel, `open` offen und dunkel, `plug` Eindrückdeckel wie bei Farbe */ lid?: "flat" | "open" | "plug"; segments?: number; tone?: number; material?: MaterialName };

/** Blechdose mit zwei Falzen. */
export function tin(kit: Kit, { r, h, label: tag, lid = "flat", segments = 14, tone = 0, material = "nietenstahl" }: Tin): Goods {
  const q = 0.0022, body: V2[] = [[0, 0], [r + q, 0], [r + q, 0.004], [r, 0.007], [r, h - 0.011], [r + q, h - 0.008], [r + q, h]];
  const top: Record<NonNullable<Tin["lid"]>, V2[]> = { flat: [[r - 0.004, h], [r - 0.007, h - 0.004], [0, h - 0.004]], open: [[r - 0.003, h], [r - 0.003, h * 0.35], [0, h * 0.35]], plug: [[r - 0.004, h], [r - 0.006, h - 0.006], [r * 0.76, h - 0.006], [r * 0.74, h + 0.001], [r * 0.66, h + 0.001], [r * 0.64, h - 0.003], [0, h - 0.003]] };
  const g = cast(kit.lathe([...body, ...top[lid]], { segments, bevel: 0, crease: 38 }), { wear: 0, tone });
  kit.paint(g, { wear: 0.85, where: ([x, y, z]) => (Math.hypot(x, z) > r + q * 0.5 ? 0.3 + kit.noise(x * 30, y * 20, z * 30) * 0.8 : 0) });
  if (lid === "open") kit.paint(g, { dirt: 0.8, tone: -0.8, where: ([x, y, z], n) => (Math.hypot(x, z) < r - 0.002 && y > 0.01 && (n[1] > 0.5 || n[0] * x + n[2] * z < 0) ? 1 : 0) });
  return stack({ [material]: [g] }, tag ? label(kit, tag, r) : {});
}

/** Kanister mit Ausguss und Bügel, eckig mit runden Ecken. */
export function canister(kit: Kit, { w, d, h, tag, tone = 0 }: { w: number; d: number; h: number; tag?: Label; tone?: number }): Goods {
  const body = kit.place(kit.extrude(kit.rect(w, d, Math.min(w, d) * 0.22, 2), { depth: h, bevel: 0.006, segments: 1, rim: 0 }), { rotate: [-90, 0, 0] });
  const bead = [0.2, 0.8].map((t) => kit.place(kit.extrude(kit.rect(w + 0.006, d + 0.006, Math.min(w, d) * 0.23, 2), { depth: 0.012, bevel: 0.003, segments: 1, rim: 0 }), { at: [0, h * t, 0], rotate: [-90, 0, 0] }));
  const spout = kit.place(kit.lathe([[0, -0.004], [0.02, -0.004], [0.017, 0.012], [0.017, 0.018], [0.022, 0.018], [0.022, 0.034], [0, 0.036]], { segments: 10, bevel: 0, crease: 38 }), { at: [w * 0.3, h, 0] });
  const bow = kit.tube([[-w * 0.36, h - 0.004, 0], [-w * 0.36, h + 0.034, 0], [w * 0.08, h + 0.034, 0], [w * 0.08, h - 0.004, 0]], 0.0052, { bend: 0.016, bendSegments: 2, radial: 6 });
  return stack({ nietenstahl: [cast(kit.merge(body, ...bead), { wear: 0.75, tone }), cast(bow, { wear: 0.5 })], messing: [kit.paint(spout, { wear: 0.4, dirt: 0.3 })] }, tag ? put(kit, label(kit, tag), { at: [0, 0, d / 2 + 0.0005] }) : {});
}

/** Schachtel mit übergreifendem Deckel. `ajar` hebt den Deckel hinten an, in Grad. */
export function carton(kit: Kit, { w, h, d, tag, tone = 0, ajar = 0, material = "tafel" }: { w: number; h: number; d: number; tag?: Label; tone?: number; ajar?: number; material?: MaterialName }): Goods {
  const deep = Math.min(0.045, h * 0.4), soft = (g: BufferGeometry, t: number) => cast(g, { wear: 0.35, tone: t });
  const base = kit.place(kit.bevelBox(w - 0.008, h - 0.004, d - 0.008, { bevel: 0.0025, rim: 0 }), { at: [0, (h - 0.004) / 2, 0] });
  const lid = kit.place(kit.place(kit.bevelBox(w, deep, d, { bevel: 0.0025, rim: 0 }), { at: [0, -deep / 2, d / 2] }), { at: [0, h, -d / 2], rotate: [-ajar, 0, 0] });
  return stack({ [material]: [soft(base, tone - 0.15), soft(lid, tone + 0.15)] }, tag ? put(kit, label(kit, tag), { at: [0, 0, d / 2 - 0.0035] }) : {});
}

/** Trichter, steht auf seiner Öffnung, die Tülle zeigt nach oben. */
export function funnel(kit: Kit, r: number, h: number, material: MaterialName = "nietenstahl"): Goods {
  const g = kit.lathe([[r - 0.006, 0.004], [r + 0.003, 0], [r + 0.003, 0.006], [r - 0.002, 0.009], [r * 0.2, h * 0.64], [r * 0.17, h * 0.66], [r * 0.1, h], [r * 0.06, h]], { segments: 15, bevel: 0, crease: 40 });
  return { [material]: [cast(g, { wear: 0, tone: 0.1 })].map((p) => kit.paint(p, { wear: 0.9, where: ([, y]) => (y < 0.01 ? 0.8 : y > h * 0.62 && y < h * 0.68 ? 0.6 : Math.max(0, (y - h * 0.9) / h) * 6) })) };
}

/** Bauchiges Gefäß mit Korken. */
export function jar(kit: Kit, { r, h, tag, material = "gusseisen", segments = 14 }: { r: number; h: number; tag?: Label; material?: MaterialName; segments?: number }): Goods {
  const g = kit.lathe([[0, 0], [r * 0.82, 0], [r * 0.95, h * 0.08], [r, h * 0.25], [r, h * 0.6], [r * 0.86, h * 0.76], [r * 0.56, h * 0.84], [r * 0.56, h * 0.9], [r * 0.66, h * 0.92], [r * 0.66, h * 0.95], [0, h * 0.95]], { segments, bevel: 0, crease: 42 });
  const cork = kit.place(kit.lathe([[0, 0], [r * 0.42, 0], [r * 0.47, h * 0.11], [0, h * 0.11]], { segments: 9, bevel: 0 }), { at: [0, h * 0.93, 0], rotate: [3, 0, 4] });
  return stack({ [material]: [cast(g, { wear: 0.6, axis: 1 })], papier: [kit.paint(cork, { tone: -0.5 })].map((c) => { c.userData.painted = true; return c; }) }, tag ? label(kit, tag, r + 0.0004) : {});
}

/** Gerollter Plan, liegt entlang Z, innen dunkel. */
export function scroll(kit: Kit, r: number, length: number, tone = 0): Goods {
  const spiral: V3[] = Array.from({ length: 15 }, (_, i) => { const a = i * 0.72, q = r * (0.42 + (0.58 * i) / 14); return [Math.cos(a) * q, r + Math.sin(a) * q, 0]; });
  const g = kit.tube(spiral, 0.001, { profile: [[-0.0011, -length / 2], [0.0011, -length / 2], [0.0011, length / 2], [-0.0011, length / 2]], normal: [0, 0, 1] });
  g.userData.painted = true;
  return { papier: [kit.paint(kit.paint(g, { tone, dirt: 0.1 }), { tone: -0.7, where: ([x, y]) => (Math.hypot(x, y - r) < r * 0.75 ? 1 : 0) })] };
}

/** Aufgeschossener Riemen, Schlauch oder Draht: `turns` Lagen, Ebene XY, Mitte im Ursprung. */
export function hank(kit: Kit, r: number, wire: number, turns: number, seed: string): BufferGeometry {
  const random = kit.rng(seed), steps = 13, n = Math.round(turns * steps);
  const phase = random() * 6;
  return kit.tube(Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / steps) * 2 * Math.PI, q = r * (1 + 0.05 * Math.sin(a * 0.37 + phase) + 0.03 * Math.sin(a * 1.9)); return [Math.cos(a) * q, Math.sin(a) * q * 1.06, wire * (1.4 * Math.sin(a * 0.61 + phase) + 0.5 * (i / n))]; }), wire, { radial: 5 });
}
