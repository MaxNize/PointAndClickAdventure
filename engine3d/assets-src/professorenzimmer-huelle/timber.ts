// Holz des Professorenzimmers: Balkendecke, Ständer, der Balken zwischen Tür und Bogenfenster und die Dielen.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";
import { facing } from "../pruefungssaal-huelle/stone.ts";
import { lay } from "../werkstatt-huelle/floor.ts";
import { BEAM, DADO, EXIT, ROOM, WINDOW } from "./measures.ts";
import { own } from "./walls.ts";

const { w: W, h: H, d: D } = ROOM, near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);

/** Vier Balken von vorn nach hinten auf Kopfhölzern, außen zwei Ständer. Unter 2,45 m ragt nur ein Ständer neben die Möbel. */
export function frame(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], under = H - BEAM.h;
  for (const [i, x] of BEAM.x.entries()) {
    const knee = kit.extrude([[0, 0], [0.06, 0.02], [0.1, 0.12], [0.24, 0.29], [0.52, 0.4], [0.58, 0.5], [0, 0.5]], { depth: 0.14, bevel: 0.01, segments: 1, rim: 0, center: true });
    out.push(kit.place(plankOf(kit, BEAM.w, D + 0.1, BEAM.h, { bevel: 0.016, rows: 20, ends: false, hewn: i + 31, tone: -0.2 + (i % 3) * 0.14 }), { at: [x, under + BEAM.h / 2, D / 2], rotate: [90, 0, 0] }));
    out.push(kit.paint(kit.uv(kit.place(knee, { at: [x, under - 0.5, 0.075], rotate: [0, -90, 0] }), "grain", { along: "y" }), { tone: -0.05, wear: 0.2 }));
    if (i % 3 === 0) out.push(kit.place(plankOf(kit, 0.17, under - DADO.top, 0.12, { bevel: 0.014, rows: 12, ends: false, hewn: i + 5, tone: -0.1 }), { at: [x, (under + DADO.top) / 2, 0.045] }));
    else out.push(kit.place(plankOf(kit, 0.16, 0.34, 0.11, { bevel: 0.012, rows: 3, tone: 0 }), { at: [x, under - 0.62, 0.04] }));
  }
  // Rähm links und rechts vom Bogen, darunter der Balken, auf dem das Fenster steht
  for (const [a, b] of [[-0.1, 2.86], [6.14, W + 0.1]]) out.push(lying(kit, plankOf(kit, 0.17, b - a, 0.12, { bevel: 0.012, rows: 12, ends: false, hewn: a + 9, tone: -0.15 }), [(a + b) / 2, under - 0.09, 0.04]));
  out.push(lying(kit, plankOf(kit, 0.15, 2 * WINDOW.half + 0.5, 0.17, { bevel: 0.016, rows: 16, hewn: 17, tone: 0.05 }), [WINDOW.x, WINDOW.low - 0.07, 0.015]));
  return out;
}
/** Deckenbretter, nur von unten zu sehen */
export const ceiling = (kit: Kit): BufferGeometry[] => Array.from({ length: 22 }, (_, i) => facing(kit.place(kit.refine(kit.board(W + 0.4, 0.03, 0.281, { bevel: 0, rim: 0, tone: -0.55 + kit.noise(i * 7.3, 5, 2) * 0.6 }), 0.5), { at: [W / 2, H + 0.008, (i + 0.5) * 0.284 - 0.05] }), [0, -1, 0], 0.5));

/** Wo er seit Jahren geht: von der Tür zur Lagertür und rund um den Werktisch, davor am meisten */
const trodden = (x: number, z: number) => Math.max(near(z - 1.0 - 0.05 * Math.sin(x), 0.6) * Math.min(1, Math.max(0, (x - 4) / 1.2)), near(Math.hypot((x - 4.5) * 0.7, z - 2.45), 0.7), near(Math.hypot((x - 4.5) * 0.7, z - 3.95), 0.7), near(Math.hypot(x - 4.5, z - 0.5), 0.8), near(Math.hypot(x - W, z - EXIT.z), 0.8));
export function boards(kit: Kit): BufferGeometry[] {
  const { noise } = kit;
  return lay(kit, { width: W + 0.5, length: D + 0.45, board: 0.23, seed: "dielen-professor", pieces: [1.3, 2.9], tone: 0.55, rough: 0.004, step: (_, z) => (z < 4.6 ? 0.24 : 0.5) }).map(({ geometry }) => {
    const g = kit.place(geometry, { at: [-0.25, 0, -0.2] as V3 });
    kit.paint(g, { wear: 0.85, tone: 0.3, where: ([x, , z]) => trodden(x, z) * (0.35 + 0.65 * noise(x * 3.4, 1, z * 1.8)) });
    // Alte Flecken von Leim, Tinte und Tee
    kit.paint(g, { tone: -0.8, dirt: 0.35, where: ([x, , z]) => Math.max(0, noise(x * 2.4, 9, z * 2.4) - 0.6) * 4 * near(Math.hypot(x - 4.5, (z - 2.6) * 1.1), 3.4) });
    return own(kit.paint(g, { tone: -0.7, dirt: 0.35, where: ([x, , z]) => Math.max(near(x, 0.45), near(W - x, 0.45) * (Math.abs(z - EXIT.z) < 0.7 ? 0 : 1), near(z, 0.45) * (Math.abs(x - 4.5) < 0.6 ? 0 : 1)) }));
  });
}
/** Zwei gesprungene Dielen, mit Eisenklammern geflickt */
export const staples = (kit: Kit): BufferGeometry[] => [[5.62, 2.05, 8], [5.6, 2.3, -6], [5.63, 2.56, 4], [3.1, 3.62, -5], [3.08, 3.9, 7]].map(([x, z, turn]) => kit.place(kit.tube([[-0.06, -0.01, 0], [-0.06, 0.005, 0], [0.06, 0.005, 0], [0.06, -0.01, 0]], 0.0045, { radial: 5, bend: 0.006, bendSegments: 2 }), { at: [x, 0.002, z], rotate: [0, turn, 0] }));
