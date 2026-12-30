// Holz des Büros: Getäfel aus Rahmen und Füllungen, Balkendecke, Dielen und die Fensterbank. Alles ist gleich geteilt und liegt im Winkel.
import type { BufferGeometry } from "three";
import { edges } from "../kit/doorway.ts";
import { panel } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lath } from "./lath.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";
import { facing } from "../pruefungssaal-huelle/stone.ts";
import { lay } from "../werkstatt-huelle/floor.ts";
import { BEAM, DADO, DOOR, ROOM, WINDOW } from "./measures.ts";
import { DOOR_AT, lengthOf, own, type Side, STAND } from "./walls.ts";

const { w: W, h: H, d: D } = ROOM, near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);
/** Bekleidung der Tür, dort setzt das Getäfel aus */
export const CASING = 0.12;
type Run = { from: number; to: number; top: number };
/** Stücke des Getäfels je Wand, in deren Ansicht */
export function runsOf(side: Side): Run[] {
  const { top } = DADO, length = lengthOf(side), whole = (from: number, to: number): Run => ({ from, to, top });
  if (side === "left") return [whole(0, DOOR_AT - DOOR.half - CASING), whole(DOOR_AT + DOOR.half + CASING, length)];
  if (side !== "right") return [whole(0, length)];
  const a = WINDOW.z - WINDOW.half - 0.06, b = WINDOW.z + WINDOW.half + 0.06;
  return [whole(0, a), { from: a, to: b, top: WINDOW.low - 0.045 }, whole(b, length)];
}
/** Schmutz der Schuhe unten, Glanz von Händen und Schultern an der Oberkante */
const used = (kit: Kit, g: BufferGeometry, tone: number): BufferGeometry => {
  kit.paint(g, { tone }); kit.paint(g, { tone: -0.5, dirt: 0.5, where: ([, y]) => Math.max(0, 1 - y / 0.3) * 0.8 });
  return edges(kit, kit.paint(g, { wear: 0.5, where: ([x, y]) => near(y - DADO.top, 0.22) * Math.max(0, kit.noise(x * 4, y * 6, 2) - 0.35) * 1.4 }), 0.45);
};
function run(kit: Kit, { from, to, top }: Run, seed: string): BufferGeometry[] {
  const { foot, rail, stile, proud } = DADO, long = to - from, count = Math.max(1, Math.round((long - stile) / (DADO.field + stile))), field = (long - stile) / count - stile, random = kit.rng(`getaefel-buero-${seed}`), out: BufferGeometry[] = [];
  const low = foot + rail, high = top - rail, m = (from + to) / 2;
  const strip = (w: number, h: number, d: number, x: number, y: number, tone = -0.1) => out.push(used(kit, lath(kit, [w, h, d], [x, y, d / 2 - 0.004], { bevel: 0.0035, dirty: false }), tone + random() * 0.16));
  for (let i = 0; i <= count; i++) strip(stile, high - low - 0.002, proud + 0.004, from + stile / 2 + i * (field + stile), (low + high) / 2);
  strip(long, rail, proud + 0.0035, m, foot + rail / 2); strip(long, rail, proud + 0.0035, m, top - rail / 2);
  strip(long, foot, proud + 0.02, m, foot / 2, -0.35); strip(long, 0.022, proud + 0.032, m, foot + 0.011, -0.2);
  strip(long, 0.03, proud + 0.05, m, top + 0.015, 0.1); strip(long, 0.028, proud + 0.026, m, top - 0.014, -0.05);
  for (let i = 0; i < count; i++) {
    const { frame, field: inner } = panel(kit, field, high - low, { grain: "y", step: 0.26, seed: `${seed}-${i}` }), at: V3 = [from + stile + field / 2 + i * (field + stile), (low + high) / 2, proud];
    out.push(used(kit, kit.place(frame, { at }), -0.15), used(kit, kit.place(inner, { at }), -0.05 + random() * 0.3));
  }
  return out;
}
/** Getäfel aller Wände. An der Vorderwand bleibt nur, was in den Raum zeigt, sonst stünde es von vorn als Gitter im Bild. */
export const wainscot = (kit: Kit): BufferGeometry[] => (["back", "left", "right", "front"] as const).flatMap((side) =>
  runsOf(side).flatMap((r, i) => run(kit, r, `${side}-${i}`)).map((g) => own(kit.place(side === "front" ? facing(g, [0, 0, 1], 0.3) : g, STAND[side]))));

/** Vier Balken quer, in der Wand auf Streichbalken, dazu Bretter von vorn nach hinten */
export function ceiling(kit: Kit): { beams: BufferGeometry[]; boards: BufferGeometry[] } {
  const y = H - BEAM.h / 2, beams = BEAM.z.map((z, i) => kit.place(lying(kit, plankOf(kit, BEAM.h, W + 0.16, BEAM.w, { bevel: 0.014, rows: 18, ends: false, hewn: i + 41, tone: -0.2 + (i % 2) * 0.12 }), [0, 0, 0]), { at: [W / 2, y, z] }));
  // Streichbalken links und rechts, darunter die Kopfhölzer der Balken
  for (const [x, s] of [[0.05, 1], [W - 0.05, -1]] as const) {
    beams.push(kit.place(plankOf(kit, 0.13, D + 0.1, 0.16, { bevel: 0.01, rows: 12, ends: false, hewn: x + 7, tone: -0.15 }), { at: [x, H - BEAM.h - 0.08, D / 2], rotate: [90, 0, 0] }));
    for (const z of BEAM.z) beams.push(kit.paint(kit.uv(kit.place(kit.extrude([[0, 0], [0.05, 0.01], [0.09, 0.1], [0.2, 0.2], [0.34, 0.24], [0.36, 0.3], [0, 0.3]], { depth: 0.12, bevel: 0.008, segments: 1, rim: 0, center: true }), { at: [x - s * 0.05, H - BEAM.h - 0.3, z], rotate: [0, s > 0 ? 0 : 180, 0] }), "grain", { along: "y" }), { tone: -0.1, wear: 0.15 }));
  }
  const n = 24, w = (W + 0.4) / n, boards = Array.from({ length: n }, (_, i) => facing(kit.place(kit.refine(kit.board(w - 0.004, 0.03, D + 0.4, { bevel: 0, rim: 0, tone: -0.5 + kit.noise(i * 5.1, 3, 2) * 0.45 }), 0.6), { at: [-0.2 + (i + 0.5) * w, H + 0.012, D / 2] }), [0, -1, 0], 0.4));
  return { beams, boards };
}
/** Wo man geht: von der Tür vor das Pult und zum Regal. Hinter dem Pult hat sein Stuhl zwei gerade Spuren gezogen. */
const trodden = (x: number, z: number) => Math.max(near(z - 3.75 + (x - 0.5) * 0.36, 0.4) * near(x - 1.9, 1.9), near(Math.hypot((x - 3.2) * 0.7, z - 2.55), 0.6), near(Math.hypot((x - 4.9) * 0.8, z - 1.2), 0.6), near(Math.hypot(x, z - DOOR.z), 0.8));
const drawn = (x: number, z: number) => Math.max(near(x - 2.79, 0.03), near(x - 3.21, 0.03)) * near(z - 0.95, 0.5);
export const boards = (kit: Kit): BufferGeometry[] => lay(kit, { width: W + 0.5, length: D + 0.4, board: 0.19, seed: "dielen-buero", pieces: [1.6, 3], tone: 0.4, rough: 0.002, step: (_, z) => (z < 4.4 ? 0.24 : 0.5) }).map(({ geometry }) => {
  const g = kit.place(geometry, { at: [-0.25, 0, -0.2] });
  kit.paint(g, { wear: 0.8, tone: 0.25, where: ([x, , z]) => trodden(x, z) * (0.35 + 0.65 * kit.noise(x * 3.2, 1, z * 1.7)) });
  kit.paint(g, { wear: 1, tone: 0.4, where: ([x, , z]) => drawn(x, z) });
  return own(kit.paint(g, { tone: -0.7, dirt: 0.35, where: ([x, , z]) => Math.max(near(x, 0.35) * (Math.abs(z - DOOR.z) < 0.6 ? 0 : 1), near(W - x, 0.35), near(z, 0.35)) }));
});
/** Fensterbank mit Nase, sie liegt auf dem Getäfel unter dem Fenster */
export const sill = (kit: Kit): BufferGeometry[] => [
  kit.refine(lath(kit, [2 * WINDOW.half + 0.16, 0.035, WINDOW.frame + 0.07], [WINDOW.z, WINDOW.low - 0.012, 0.045 - WINDOW.frame / 2], { tone: 0.1, bevel: 0.006, wear: 0.7, dirty: false, ends: true }), 0.2),
].map((g) => own(kit.place(g, STAND.right)));
