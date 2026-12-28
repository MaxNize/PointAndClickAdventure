// Holz der Bibliothek: Ständer und Rähm neben den Regalen, Deckenbalken, Bretterdecke mit der Öffnung der Luke, Dielen.
import type { BufferGeometry } from "three";
import { edges } from "../kit/doorway.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf, slab } from "../lehrsaal-huelle/slab.ts";
import { lay } from "../werkstatt-huelle/floor.ts";
import { BEAM, FRONT, HATCH, HEAD, PLINTH, POST, ROOM } from "./measures.ts";

const { w: W, h: H } = ROOM;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

export function frame(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (const [i, x] of POST.x.entries()) {
    out.push(kit.place(plankOf(kit, POST.w, POST.top - PLINTH.high, POST.d, { bevel: 0.014, rows: 14, ends: false, hewn: i + 3, tone: -0.1 }), { at: [x, (POST.top + PLINTH.high) / 2, POST.d / 2 - 0.01] }));
    const knee = kit.extrude([[0, 0], [0.07, 0.03], [0.12, 0.16], [0.26, 0.32], [0.5, 0.42], [0.54, 0.54], [0, 0.54]], { depth: 0.12, bevel: 0.01, segments: 1, rim: 0, center: true });
    if (x > 6) out.push(edges(kit, kit.paint(kit.uv(kit.place(knee, { at: [x, H - 0.76, POST.d - 0.02], rotate: [0, -90, 0] }), "grain", { along: "y" }), { tone: 0 }), 0.6));
  }
  out.push(lying(kit, plankOf(kit, HEAD.h, W + 0.2, HEAD.d, { bevel: 0.016, rows: 32, ends: false, hewn: 21, tone: -0.1 }), [W / 2, HEAD.y, HEAD.d / 2 - 0.02]));
  // Von unten gesehen: Die Schauseite zeigt zum Boden
  for (const [i, x] of BEAM.x.entries()) out.push(own(kit.paint(kit.place(plankOf(kit, BEAM.w, FRONT, BEAM.h, { bevel: 0.016, rows: 24, ends: false, hewn: i + 30, tone: -0.3 + (i % 3) * 0.15 }), { at: [x, BEAM.y + BEAM.h / 2, FRONT / 2], rotate: [90, 0, 0] }), { wear: 0.12 })));
  // Wechsel: Zwei kurze Hölzer fassen die Luke zwischen den Balken ein
  for (const s of [-1, 1]) out.push(kit.place(kit.board(BEAM.x[2] - BEAM.x[1], 0.16, 0.11, { bevel: 0.012, rim: 0, tone: 0 }), { at: [HATCH.x, H - 0.05, HATCH.z + s * (HATCH.half + 0.075)] }));
  return out;
}
/** Bretter längs durch den Raum, an der Luke ausgespart */
export function ceiling(kit: Kit): BufferGeometry[] {
  const random = kit.rng("decke-bibliothek"), wide = 0.32, out: BufferGeometry[] = [];
  const strip = (a: number, b: number, z: number, d: number, tone: number) => out.push(own(kit.place(plankOf(kit, d - 0.006, b - a, 0.03, { bevel: 0.004, rows: Math.ceil((b - a) / 0.6), ends: false, tone }), { at: [(a + b) / 2, H + 0.015, z], rotate: [90, 0, 90] })));
  const { x, z: hz, half } = HATCH, near = hz - half, far = hz + half;
  const lanes = [...Array.from({ length: 4 }, (_, i) => ({ z: near - (i + 0.5) * wide, cut: false })), { z: near + wide / 2, cut: true }, { z: near + wide * 1.5, cut: true }, ...Array.from({ length: 28 }, (_, i) => ({ z: far + (i + 0.5) * wide, cut: false }))];
  for (const { z, cut } of lanes) {
    const tone = -0.5 + random() * 0.6;
    if (cut) { strip(-0.3, x - half, z, wide, tone); strip(x + half, W + 0.3, z, wide, tone); } else strip(-0.3, W + 0.3, z, wide, tone);
  }
  return out;
}
/** Schacht über der Luke: vier schräge Wände, sie laufen dem Strahl entgegen */
export function shaftTop(kit: Kit): BufferGeometry[] {
  const { x, z, half: h, high, lean: [lx, lz] } = HATCH, r = h + 0.02;
  const side = (at: V3, turn: number) => {
    const g = kit.place(slab(kit, 2 * r + 0.24, high, 0.1, { bevel: 0.004, rows: 3 }), { at: [0, high / 2, -r - 0.05] });
    const o = kit.deform(kit.place(g, { rotate: [0, turn, 0] }), (p) => { p.x += (p.y / high) * lx; p.z += (p.y / high) * lz; });
    return own(kit.paint(kit.place(o, { at }), { tone: 0.5, wear: 0.1 }));
  };
  return [0, 90, 180, 270].map((turn) => side([x, H, z], turn));
}
/** Dielen, zu sehen nur am Rand des Teppichs */
export const floor = (kit: Kit): BufferGeometry[] =>
  lay(kit, { width: W + 0.6, length: FRONT + 0.4, board: 0.2, seed: "dielen-bibliothek", pieces: [1.6, 3.2], tone: 0.1, rough: 0.003, step: () => 0.6 })
    .map((b) => kit.paint(kit.place(b.geometry, { at: [-0.3, 0, -0.3] }), { tone: -0.6, dirt: 0.25, where: ([x, , z]) => Math.max(0, 1 - Math.min(Math.abs(x), Math.abs(W - x), Math.abs(z)) / 0.45) }));
