// Glasgeräte und Prüfungsstücke für die Laborregale. Gefäße sind Drehkörper aus `glas`, der Inhalt sitzt als eigener Körper
// darin: dunkel, oder als `leuchten-<farbe>`. Fuß bei y = 0. Gold kommt nicht vor, es heißt in dieser Welt „leere Seele“.
import type { BufferGeometry } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { cast } from "../kit/fittings.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, label, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

export type Shape = "rund" | "kegel" | "flasche" | "zylinder" | "bauch";
/** Außenprofil [r, y] bei Höhe 1 bis zum Hals, darüber die Lippe */
const PROFILE: Record<Shape, { line: V2[]; neck: number; cork: boolean }> = {
  rund: { neck: 0.66, cork: true, line: [[0, 0], [0.12, 0.004], [0.2, 0.035], [0.27, 0.1], [0.31, 0.2], [0.315, 0.29], [0.29, 0.4], [0.23, 0.5], [0.14, 0.585], [0.095, 0.66], [0.09, 0.95], [0.115, 0.985], [0.11, 1]] },
  kegel: { neck: 0.7, cork: false, line: [[0, 0], [0.33, 0], [0.355, 0.02], [0.345, 0.06], [0.22, 0.42], [0.12, 0.7], [0.105, 0.78], [0.105, 0.95], [0.135, 0.985], [0.13, 1]] },
  flasche: { neck: 0.72, cork: true, line: [[0, 0], [0.2, 0], [0.215, 0.015], [0.215, 0.56], [0.205, 0.62], [0.16, 0.69], [0.08, 0.74], [0.07, 0.8], [0.07, 0.95], [0.095, 0.97], [0.09, 1]] },
  zylinder: { neck: 0.9, cork: false, line: [[0, 0], [0.13, 0], [0.13, 0.02], [0.07, 0.04], [0.085, 0.07], [0.085, 0.95], [0.11, 0.985], [0.105, 1]] },
  bauch: { neck: 0.74, cork: true, line: [[0, 0], [0.27, 0], [0.34, 0.05], [0.38, 0.18], [0.385, 0.4], [0.35, 0.56], [0.26, 0.68], [0.19, 0.74], [0.18, 0.86], [0.225, 0.9], [0.22, 0.93]] },
};
const radiusAt = (line: readonly V2[], y: number): number => {
  const k = Math.max(1, line.findIndex(([, at]) => at >= y)), [r0, y0] = line[k - 1], [r1, y1] = line[k];
  return y1 === y0 ? r1 : r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
};

export type Vessel = { shape: Shape; h: number; fill?: number; inside?: MaterialName; tag?: boolean; dust?: number };
/** Glasdicke an der Wand und am Boden, Anteil der Höhe */
const WALL = 0.014, FLOOR = 0.03;
/** Außen hoch, über die Lippe, innen zurück auf die Achse. Endete das Profil an der Lippe, schlösse `lathe` es mit einem Trichter bis zum Boden. */
export const hollow = (line: readonly V2[]): V2[] => {
  const inner = line.filter(([, y]) => y > FLOOR * 1.5).map(([r, y]): V2 => [Math.max(r - WALL, r * 0.5), y]).reverse(), last = inner[inner.length - 1]!;
  return [...line, ...inner, [last[0] * 0.92, FLOOR], [0, FLOOR]];
};
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

export function vessel(kit: Kit, { shape, h, fill = 0.4, inside, tag, dust = 0.3 }: Vessel): Goods {
  const { line, neck, cork } = PROFILE[shape], out: Goods = {}, segments = h > 0.2 ? 26 : 20;
  out.glas = [own(kit.paint(kit.lathe(hollow(line).map(([r, y]): V2 => [r * h, y * h]), { segments, bevel: 0, crease: 50 }), { dirt: dust, where: ([, y], n) => (n[1] > 0.2 ? 1 : 0.35 + 0.5 * (1 - y / h)) }))];
  if (inside) out[inside] = [own(content(kit, line, h, Math.min(fill, neck), segments))];
  if (cork) out.papier = [own(kit.paint(kit.place(kit.lathe([[0, 0], [0.06 * h, 0], [0.075 * h, 0.09 * h], [0, 0.09 * h]].map(([r, y]): V2 => [shape === "bauch" ? r * 2.1 : r, y]), { segments: 12, bevel: 0 }), { at: [0, h * (shape === "bauch" ? 0.89 : 0.95), 0], rotate: [2, 0, 3] }), { tone: -0.6 }))];
  if (!tag) return out;
  const y = shape === "rund" ? 0.27 : 0.33, r = radiusAt(line, y) * h;
  return stack(out, label(kit, { y: y * h, w: r * 1.05, h: h * 0.17, rows: 2, tone: 0 }, r + 0.0008));
}

/** Inhalt mit ebener Oberfläche, einen Hauch kleiner als das Glas */
function content(kit: Kit, line: readonly V2[], h: number, fill: number, segments: number): BufferGeometry {
  const thin = 0.94, below = line.filter(([, y]) => y < fill - 0.01).map(([r, y]): V2 => [r * h * thin, Math.max(0.012, y) * h]);
  return kit.lathe([...below, [radiusAt(line, fill) * h * thin, fill * h], [0, fill * h]], { segments, bevel: 0, crease: 40 });
}

/** Retorte auf eisernem Dreifuß, der lange Hals zeigt nach +X */
export function retort(kit: Kit, inside: MaterialName): Goods {
  const r = 0.085, y = 0.2, ball = kit.lathe(Array.from({ length: 15 }, (_, i): V2 => { const a = (Math.PI * i) / 14; return [Math.sin(a) * r, y - Math.cos(a) * r]; }), { segments: 26, bevel: 0 });
  const neck = kit.tube([[0.01, y + r * 0.8, 0], [0.05, y + 0.12, 0], [0.12, y + 0.115, 0], [0.33, y - 0.02, 0]], 0.026, { bend: 0.045, radial: 14, taper: (t) => 1 - 0.6 * t });
  const legs = [0, 120, 240].map((a) => { const u = Math.cos((a * Math.PI) / 180), v = Math.sin((a * Math.PI) / 180); return kit.tube([[u * 0.1, 0, v * 0.1], [u * 0.066, 0.135, v * 0.066]], 0.0055, { radial: 6 }); });
  const hoop = kit.tube(kit.circle(0.066, 24).map(([a, b]): V3 => [a, 0.137, b]), 0.0055, { radial: 6, closed: true });
  const pool = kit.lathe([...Array.from({ length: 9 }, (_, i): V2 => { const a = (Math.PI * 0.56 * i) / 8; return [Math.sin(a) * r * 0.94, y - Math.cos(a) * r * 0.94]; }), [0, y + 0.015]], { segments: 24, bevel: 0 });
  return { glas: [own(kit.paint(kit.merge(ball, neck), { dirt: 0.25 }))], [inside]: [own(pool)], gusseisen: [cast(kit.merge(hoop, ...legs), { wear: 0.4 })] };
}

/** Prüfungsstück eines früheren Jahrgangs: kleine Figur auf Sockel mit Schild. Kopf und Körper sollten vom selben Metall sein. */
export function piece(kit: Kit, h: number, body: MaterialName, head: MaterialName = body): Goods {
  const s = h / 0.2, at = (g: BufferGeometry) => kit.place(g, { scale: s }), coat = kit.lathe([[0, 0.022], [0.04, 0.022], [0.043, 0.03], [0.034, 0.06], [0.026, 0.1], [0.03, 0.124], [0.022, 0.138], [0.01, 0.144], [0.009, 0.152], [0, 0.152]], { segments: 22, bevel: 0.001 });
  const arms = [-1, 1].map((u) => kit.tube([[u * 0.027, 0.128, 0], [u * 0.038, 0.1, 0.012], [u * 0.012, 0.086, 0.034]], 0.0075, { bend: 0.01, radial: 8 }));
  const skull = kit.merge(kit.place(kit.lathe(Array.from({ length: 11 }, (_, i): V2 => { const a = (Math.PI * i) / 10; return [Math.sin(a) * 0.019, -Math.cos(a) * 0.023]; }), { segments: 18, bevel: 0 }), { at: [0, 0.174, 0] }), kit.place(kit.lathe([[0, 0], [0.026, 0], [0.018, 0.006], [0.012, 0.016], [0, 0.018]], { segments: 18, bevel: 0.001 }), { at: [0, 0.182, 0] }));
  const foot = kit.bevelBox(0.09, 0.022, 0.075, { bevel: 0.004, segments: 1, rim: 0 }), paint = (g: BufferGeometry) => kit.paint(at(g), { wear: 0.35, dirt: 0.25 });
  return stack({ [body]: [paint(kit.merge(coat, ...arms))] }, { [head]: [paint(skull)] }, { "holz-dunkel": [at(kit.place(foot, { at: [0, 0.011, 0] }))] }, { papier: [own(at(kit.place(kit.bevelBox(0.05, 0.012, 0.001, { bevel: 0, rim: 0 }), { at: [0, 0.011, 0.0385] })))] });
}

/** Buch, stehend, Rücken nach +Z mit zwei Bünden */
export function book(kit: Kit, w: number, h: number, tone: number): Goods {
  const shell = kit.bevelBox(w, h, 0.17, { bevel: 0.005, segments: 1, rim: 0 }), bands = [0.24, 0.74].map((t) => kit.place(kit.bevelBox(w + 0.004, 0.008, 0.012, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0, h * (t - 0.5), 0.083] }));
  return { leder: [kit.place(kit.paint(kit.merge(shell, ...bands), { tone, wear: 0.3 }), { at: [0, h / 2, 0] })] };
}
