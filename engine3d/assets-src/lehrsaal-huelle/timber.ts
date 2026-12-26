// Holz des Lehrsaals: Ständer, Rähm und Balken, Getäfel mit den Namen alter Jahrgänge, Dielen und die Stufen der Bankreihen.
import type { BufferGeometry } from "three";
import { edges } from "../kit/doorway.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { facing } from "../pruefungssaal-huelle/stone.ts";
import { lay } from "../werkstatt-huelle/floor.ts";
import { CIRCLE, DADO, DOOR, FRONT, HEAD, HEARTH, POST, ROOM, TIERS } from "./measures.ts";
import { lying, plankOf } from "./slab.ts";

const { w: W, h: H } = ROOM;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);

const beam = (kit: Kit, size: V3, at: V3, tone: number) => kit.place(kit.board(...size, { bevel: 0.012, rim: 0, tone }), { at });
/** Tragwerk: Ständer mit Knaggen, das Rähm darauf und Balken in den Raum hinein */
export function frame(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (const [i, x] of POST.x.entries()) {
    out.push(kit.place(plankOf(kit, POST.w, POST.top - 0.24, POST.d, { bevel: 0.014, rows: 14, ends: false, hewn: i + 1, tone: -0.05 }), { at: [x, (POST.top + 0.24) / 2, POST.d / 2 - 0.01] }));
    // Knagge: geschwungener Klotz, der den Balken in den Raum trägt
    const knee = kit.extrude([[0, 0], [0.07, 0.03], [0.12, 0.16], [0.28, 0.36], [0.6, 0.47], [0.66, 0.6], [0, 0.6]], { depth: 0.12, bevel: 0.01, segments: 1, rim: 0, center: true });
    out.push(edges(kit, kit.paint(kit.uv(kit.place(knee, { at: [x, POST.top - 0.37, POST.d - 0.02], rotate: [0, -90, 0] }), "grain", { along: "y" }), { tone: 0 }), 0.6));
    out.push(facing(beam(kit, [0.21, 0.25, FRONT], [x, HEAD.y + HEAD.h / 2 + 0.12, FRONT / 2], -0.35 + (i % 3) * 0.15), [0, -1, 0], -0.4));
  }
  out.push(lying(kit, plankOf(kit, HEAD.h, W + 0.2, HEAD.d, { bevel: 0.016, rows: 32, ends: false, hewn: 21 }), [W / 2, HEAD.y, HEAD.d / 2 - 0.02]));
  for (const x of [0.06, W - 0.06]) out.push(beam(kit, [0.18, HEAD.h, FRONT], [x, HEAD.y, FRONT / 2], -0.1));
  return out;
}
/** Deckenbretter, nur von unten: Die Kamera kann über die Decke steigen. */
export const ceiling = (kit: Kit): BufferGeometry[] => Array.from({ length: 34 }, (_, i) => facing(kit.place(kit.board(W + 0.2, 0.03, 0.316, { bevel: 0, rim: 0, tone: -0.5 + kit.noise(i * 7.3, 1, 2) * 0.5 }), { at: [W / 2, H + 0.005, (i + 0.5) * 0.32 - 0.1] }), [0, -1, 0], 0.5));

type Run = { from: number; to: number };
/** Getäfel einer Wand in der Ansicht von innen: stehende Bretter, Fußleiste und eine Deckleiste, an der Schultern und Taschen reiben */
export function wainscot(kit: Kit, runs: readonly Run[], seed: string): BufferGeometry[] {
  const random = kit.rng(`getaefel-lehrsaal-${seed}`), out: BufferGeometry[] = [];
  for (const { from, to } of runs) {
    const count = Math.max(1, Math.round((to - from) / 0.2)), w = (to - from) / count, m = (from + to) / 2;
    for (let i = 0; i < count; i++) {
      const g = plankOf(kit, w - 0.004, DADO - 0.05, 0.03, { bevel: 0.006, rows: 3, ends: false, sides: false }), x = from + w * (i + 0.5);
      const o = kit.paint(kit.place(g, { at: [x, DADO / 2, 0.012 + random() * 0.006] }), { tone: random() < 0.1 ? 0.75 : -0.35 + random() * 0.6 });
      kit.paint(o, { wear: 0.55, where: ([u, y]) => Math.max(0, kit.noise(u * 7, y * 3, 5) - 0.45) * 2 * near(y - 0.55, 0.4) });
      out.push(edges(kit, kit.paint(o, { dirt: 0.5, tone: -0.5, where: ([, y]) => Math.max(0, 1 - y / 0.35) }), 0.6));
    }
    const strip = (h: number, d: number, y: number, tone: number) => out.push(edges(kit, kit.place(kit.board(to - from, h, d, { bevel: 0.008, rim: 0, tone }), { at: [m, y, d / 2 - 0.004] }), 0.8));
    strip(0.13, 0.05, 0.065, -0.4); strip(0.035, 0.085, DADO, 0.15); strip(0.05, 0.05, DADO - 0.045, -0.1);
  }
  return out;
}

const toLine = ([x, z]: V2, [ax, az]: V2, [bx, bz]: V2) => { const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)); };
/** Wege: Tür, hinter Pult und Tisch zum Ofen, vorn zwischen Tisch und Bänken */
const PATHS: V2[][] = [[[W, DOOR.z], [8.6, 1.3], [5, 1.35], [2.6, 1.3]], [[8.8, 1.5], [8.7, 3.1], [5.2, 3.3], [3.2, 2.9]], [[5.4, 3.3], [5.45, 5.3]]];
const trodden = (p: V2) => Math.max(...PATHS.flatMap((path) => path.slice(1).map((b, i) => near(toLine(p, path[i], b), 0.55))));

function worn(kit: Kit, g: BufferGeometry): BufferGeometry {
  const { noise } = kit;
  kit.paint(g, { wear: 0.85, tone: 0.25, where: ([x, , z]) => trodden([x, z]) * (0.35 + 0.65 * noise(x * 3.4, 1, z * 1.8)) });
  // Tinte, Säure und Verschüttetes: dunkle Höfe rund um den Vorführtisch
  kit.paint(g, { tone: -0.9, dirt: 0.3, where: ([x, , z]) => Math.max(0, noise(x * 2.6, 7, z * 2.6) - 0.62) * 4 * near(Math.hypot(x - 5, (z - 2.3) * 1.2), 3) });
  return own(kit.paint(g, { tone: -0.6, dirt: 0.25, where: ([x, , z]) => Math.max(0, near(x, 0.5), near(W - x, 0.45) * (Math.abs(z - DOOR.z) < 0.8 ? 0 : 1), near(z, 0.5)) }));
}
/** Dielen in den Raum hinein, links ausgespart für die Steine am Ofen. Vorn die beiden Stufen mit runder, abgetretener Kante. */
export function floors(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], first = TIERS[0].z;
  const field = (at: V3, width: number, length: number, seed: string) => out.push(...lay(kit, { width, length, board: 0.21, seed, pieces: [1.4, 3.1], tone: 0.5, rough: 0.004, step: () => 0.42 }).map((b) => worn(kit, kit.place(b.geometry, { at }))));
  field([HEARTH.x, 0, -0.3], W + 0.6 - HEARTH.x, first + 0.35, "dielen-saal");
  field([-0.3, 0, HEARTH.z], HEARTH.x + 0.3, first - HEARTH.z + 0.05, "dielen-ofen");
  for (const [i, { z, y }] of TIERS.entries()) {
    field([-0.3, y, z + 0.12], W + 0.6, (TIERS[i + 1]?.z ?? FRONT) - z - 0.1, `stufe-${i}`);
    const tread = kit.deform(kit.place(plankOf(kit, 0.17, W + 0.6, 0.045, { bevel: 0.014, rows: 44, ends: false, tone: 0.1 }), { rotate: [-90, 0, -90] }), (p) => { if (p.y > 0) p.y -= 0.008 * near(p.x + 0.05, 0.9); });
    out.push(worn(kit, kit.place(tread, { at: [W / 2, y - 0.02, z + 0.055] })), own(kit.place(kit.board(W + 0.6, 0.2, 0.03, { bevel: 0, rim: 0, tone: -0.5 }), { at: [W / 2, y - 0.12, z + 0.02] })));
  }
  return out;
}

/** Kreidekreis auf den Dielen, dreimal nachgezogen und halb verwischt: zwei Ringe, ein Dreieck, Striche für die Himmelsrichtungen */
export function chalk(kit: Kit): BufferGeometry[] {
  const random = kit.rng("kreidekreis"), out: BufferGeometry[] = [], { x, z, r } = CIRCLE;
  const stroke = (points: V2[], w: number) => { if (points.length > 1) out.push(own(kit.paint(kit.tube(points.map(([u, v]): V3 => [x + u, 0.0035, z + v]), 0.002, { profile: [[-w, 0], [w, 0], [w, 0.0012], [-w, 0.0012]], normal: [0, 1, 0] }), { dirt: 1, wear: 0.4 }))); };
  const line = (at: (t: number) => V2, n: number, w: number) => { let run: V2[] = []; for (let i = 0; i <= n; i++) { if (random() < 0.13) { stroke(run, w * (0.7 + random() * 0.6)); run = []; } else run.push(at(i / n)); } stroke(run, w); };
  for (const [q, w] of [[r, 0.007], [r - 0.012, 0.004], [r - 0.09, 0.005]] as const) line((t) => [Math.cos(t * 6.2832) * q * 1.08, Math.sin(t * 6.2832) * q], 72, w);
  const tip = (i: number): V2 => { const a = (i * 2 * Math.PI) / 3 - Math.PI / 2; return [Math.cos(a) * (r - 0.1) * 1.08, Math.sin(a) * (r - 0.1)]; };
  for (let i = 0; i < 3; i++) line((t) => [tip(i)[0] + (tip(i + 1)[0] - tip(i)[0]) * t, tip(i)[1] + (tip(i + 1)[1] - tip(i)[1]) * t], 18, 0.005);
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; line((t) => { const q = r - 0.08 + t * 0.07; return [Math.cos(a) * q * 1.08, Math.sin(a) * q]; }, 3, 0.004); }
  return out;
}
