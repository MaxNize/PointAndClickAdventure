// Ablage, Tintenfass, Feder und Lineal. Kanten liegen parallel zur Platte, das Lineal schließt bündig mit ihrem Fries ab.
import type { BufferGeometry } from "three";
import { sheet } from "../kit/ink.ts";
import { ribbons } from "../kit/paper.ts";
import { quill } from "../kit/deskThings.ts";
import type { V2 } from "../kit/solid.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { dense, own, TOP } from "./desk.ts";

type Silver = (kit: Kit, g: BufferGeometry, tone?: number) => BufferGeometry;
type At = (kit: Kit, g: BufferGeometry, x: number, z: number, y?: number, turn?: number) => BufferGeometry;

/** Flacher Kasten mit gebundenem Stapel, jedes Blatt auf Kante, obenauf ein Band */
function tray(kit: Kit, at: At): Goods {
  const x = -0.455, z = -0.2, w = 0.17, d = 0.235, random = kit.rng("ablage"), wood = (g: BufferGeometry) => own(kit.paintWear(kit.paint(dense(g, 2.5), { tone: 0.05 }), { amount: 0.6, radius: 0.008 }));
  const side = (bw: number, bd: number, bh: number, a: number, b: number) => wood(at(kit, kit.board(bw, bh, bd, { bevel: 0.0014, segments: 2, rim: 0 }), x + a, z + b, bh / 2));
  const sheets = Array.from({ length: 11 }, (_, i) => own(at(kit, kit.paint(kit.bevelBox(w - 0.02, 0.0026, d - 0.022, { bevel: 0, rim: 0 }), { tone: 0.25 + random() * 0.6, dirt: 0.08 + random() * 0.14 }), x + (random() - 0.5) * 0.0014, z + (random() - 0.5) * 0.0014, 0.0074 + i * 0.0028)));
  const cord = [at(kit, kit.bevelBox(w - 0.018, 0.0008, 0.007, { bevel: 0, rim: 0 }), x, z, 0.0372), at(kit, kit.bevelBox(0.007, 0.0008, d - 0.02, { bevel: 0, rim: 0 }), x, z, 0.0375)].map((g) => own(kit.paint(g, { tone: -0.2 })));
  return { "holz-dunkel": [side(w, d, 0.006, 0, 0), side(w, 0.008, 0.034, 0, -d / 2 + 0.004), side(w, 0.008, 0.034, 0, d / 2 - 0.004), side(0.008, d - 0.016, 0.034, -w / 2 + 0.004, 0), side(0.008, d - 0.016, 0.034, w / 2 - 0.004, 0)], papier: sheets, stoff: cord };
}
/** Viereckiges Fass aus dickem Glas, Tinte darin, Deckel aufgeklappt, daneben die Rinne mit der Feder */
function ink(kit: Kit, at: At, silver: Silver): Goods {
  const x = 0.565, z = -0.215, s = 0.052, box = (w: number, h: number, y: number) => at(kit, kit.bevelBox(w, h, w, { bevel: 0.003, segments: 2, rim: 0 }), x, z, y);
  const neck = at(kit, kit.lathe([[0.012, 0.043], [0.0165, 0.043], [0.0175, 0.046], [0.0165, 0.052], [0.0125, 0.052]], { segments: 26, bevel: 0 }), x, z), lid = kit.place(kit.lathe([[0, 0], [0.0165, 0], [0.0172, 0.002], [0.0135, 0.0068], [0.004, 0.009], [0.0034, 0.0118], [0, 0.013]], { segments: 26, bevel: 0 }), { at: [x, TOP + 0.053, z - 0.0165], rotate: [-104, 0, 0] });
  const base = at(kit, kit.bevelBox(0.075, 0.005, 0.075, { bevel: 0.0016, segments: 2, rim: 0 }), x, z, 0.0025), dish = at(kit, kit.deform(kit.place(sheet(0.185, 0.034, 0.0022, 1, 10), { rotate: [-90, 0, 0] }), (p) => { p.y += 0.0055 * (p.z / 0.017) ** 2; }), 0.43, -0.215, 0.0004);
  const pen = put(kit, quill(kit, 0.85), { at: [0.425, TOP + 0.0042, -0.215], rotate: [0, 0, 0], scale: 0.82 });
  return stack(pen, { glas: [own(box(s, 0.04, 0.025))], gummi: [own(kit.paint(box(s - 0.012, 0.022, 0.018), { tone: -1, dirt: 0 }))], "stahl-blank": [silver(kit, neck), silver(kit, lid), silver(kit, base), silver(kit, dish)] });
}
/** Lineal aus Silber mit gerissener Teilung, an der Vorderkante des Leders */
function ruler(kit: Kit, at: At, silver: Silver): Goods {
  const x = -0.2, z = 0.322, long = 0.3, wide = 0.026, marks = ribbons(Array.from({ length: 29 }, (_, i): V2[] => { const u = -long / 2 + 0.01 + i * 0.01; return [[u, wide / 2 - 0.001], [u, wide / 2 - (i % 5 ? 0.0055 : 0.0105)]]; }), 0.00034);
  return { "stahl-blank": [silver(kit, at(kit, kit.bevelBox(long, 0.0024, wide, { bevel: 0.0008, segments: 2, rim: 0 }), x, z, 0.0012), 0.1)], tafel: [own(at(kit, kit.place(marks, { rotate: [-90, 0, 0] }), x, z, 0.0026))] };
}
export const deskThings = (kit: Kit, silver: Silver, at: At): Goods => stack(tray(kit, at), ink(kit, at, silver), ruler(kit, at, silver));
