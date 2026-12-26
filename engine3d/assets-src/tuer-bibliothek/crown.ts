// Portal der Bibliothek: schlanke Halbsäulen, ein Sturz mit dem Namen und darüber ein Spitzgiebel mit einem aufgeschlagenen Buch.
// Es muss unter das Rähm des Gangs passen (2,93 m) und seitlich zwischen zwei Balken.
import type { BufferGeometry } from "three";
import { DOORWAY, own } from "../kit/doorway.ts";
import { spindle, walnut } from "../kit/joinery.ts";
import { capitals } from "../kit/signs.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

const { half: HALF, top: HIGH } = DOORWAY;
export const PORTAL = { wide: 0.612, proud: 0.104, band: 0.17, top: 2.9 } as const;

const PAGE: readonly V2[] = [[0.004, 0.012], [0.05, 0.03], [0.11, 0.028], [0.158, 0.012], [0.158, 0.128], [0.11, 0.146], [0.05, 0.148], [0.004, 0.128]];

/** Spitzbogen über dem Sturz, `grow` schiebt den Umriss nach außen */
function gable(grow: number, low: number, steps = 10): V2[] {
  const top = PORTAL.top - 0.03 + grow, half = 0.5 + grow, right = Array.from({ length: steps }, (_, i): V2 => { const t = i / steps; return [half * (1 - t ** 1.25), low + ((top - low) * Math.sin(t * 1.25)) / Math.sin(1.25)]; });
  return [...right, [0, top], ...right.map(([x, y]): V2 => [-x, y]).reverse()];
}
/** Ein aufgeschlagenes Buch von vorn: zwei Seitenblöcke, die zur Mitte abfallen, und der Deckel darunter */
function book(kit: Kit, [x, y, z]: V3): { pages: BufferGeometry; cover: BufferGeometry; lines: BufferGeometry } {
  const page = (s: number): BufferGeometry => kit.place(kit.extrude(s > 0 ? PAGE : PAGE.map(([u, v]): V2 => [-u, v]).reverse(), { depth: 0.022, bevel: 0.004, segments: 2, rim: 0 }), { at: [x, y, z + 0.008] });
  const row = (s: number, i: number): BufferGeometry => kit.tube([[s * 0.022, 0.118 - i * 0.017, 0], [s * 0.055, 0.128 - i * 0.017, 0], [s * 0.1, 0.127 - i * 0.017, 0], [s * (0.142 - (i % 3) * 0.012), 0.116 - i * 0.017, 0]].map(([u, v, w]): V3 => [x + u!, y + v!, z + 0.031 + w!]), 0.0021, { radial: 4 });
  return {
    pages: kit.merge([page(-1), page(1)]), lines: kit.merge([-1, 1].flatMap((s) => [0, 1, 2, 3, 4, 5].map((i) => row(s, i)))),
    cover: kit.place(kit.extrude([[-0.17, 0], [-0.05, 0.012], [0, 0], [0.05, 0.012], [0.17, 0], [0.17, 0.136], [0, 0.128], [-0.17, 0.136]], { depth: 0.012, bevel: 0.003, segments: 1, rim: 0 }), { at: [x, y, z] }),
  };
}

/** `name`: Die Aufschrift steht nur im Gang */
export function portal(kit: Kit, { name: named }: { name: boolean }): Goods {
  const { wide, proud, band } = PORTAL, out: BufferGeometry[] = [], add = (g: BufferGeometry, tone = 0.2) => out.push(own(walnut(kit, g, tone))), low = HIGH + band, w = wide - HALF + 0.004;
  for (const s of [-1, 1]) {
    const x = s * (HALF - 0.004 + w / 2);
    add(kit.place(kit.refine(kit.board(w, HIGH, proud - 0.022, { bevel: 0.005, tone: 0 }), 0.3), { at: [x, HIGH / 2, (proud - 0.022) / 2 - 0.004] }), 0.05);
    add(kit.place(kit.bevelBox(w + 0.004, 0.24, proud + 0.004, { bevel: 0.006, segments: 1 }), { at: [x, 0.12, proud / 2] }), 0.15);
    // Schlanker Rundstab, dreimal gebunden: zieht die Tür in die Höhe
    const r = 0.017, rings = [0.27, 0.86, 1.62, HIGH - 0.03].flatMap((y): V2[] => [[r, y - 0.02], [r * 1.5, y - 0.008], [r * 1.5, y + 0.008], [r, y + 0.02]]);
    add(kit.place(spindle(kit, [[0, 0.24], [r, 0.24], ...rings, [r, HIGH], [0, HIGH]], 9), { at: [x, 0, proud - 0.016] }), 0.45);
  }
  add(kit.place(kit.refine(kit.board(2 * wide, band, proud + 0.004, { bevel: 0.006, tone: 0 }), 0.2), { at: [0, HIGH + band / 2, proud / 2 - 0.002] }), 0.12);
  for (const [y, d] of [[HIGH + 0.008, 0.012], [HIGH + band, 0.018]] as const) add(kit.place(kit.board(2 * wide + 0.012, 0.022, proud + d, { bevel: 0.007, tone: 0 }), { at: [0, y, (proud + d) / 2] }), 0.35);
  add(kit.uv(kit.refine(kit.extrude(gable(0, low), { depth: 0.05, bevel: 0.004, segments: 1, rim: 0 }), 0.3), "grain", { along: "x" }), -0.35);
  add(kit.uv(kit.tube(gable(0.004, low).map(([x, y]): V3 => [x, y, 0.052]), 0.02, { radial: 7 }), "grain", { along: "x" }), 0.4);
  add(kit.uv(kit.tube(gable(-0.055, low).map(([x, y]): V3 => [x, y, 0.051]), 0.0075, { radial: 4 }), "grain", { along: "x" }), 0.3);
  const { pages, cover, lines } = book(kit, [0, low + 0.07, 0.05]);
  add(cover, 0.05);
  const name = kit.paint(capitals(kit, { text: "BIBLIOTHEK", at: [0, HIGH + 0.054], size: 0.07 }, proud + 0.002), { wear: 0.6, dirt: 0.2 });
  return { "holz-dunkel": out, messing: named ? [name, lines] : [lines], holz: [own(kit.paint(kit.paint(pages, { tone: 0.95 }), { tone: 0, dirt: 0.4, where: ([x]) => Math.max(0, 1 - Math.abs(x) / 0.03) }))] };
}
