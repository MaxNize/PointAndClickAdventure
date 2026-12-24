// Podest und die beiden Seitentreppen. Die Stufen sind in der Mitte ausgetreten, wo seit Generationen alle gehen.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import { finish, type V2 } from "../kit/solid.ts";
import { layBoards } from "./boden.ts";
import { near, own, PORTAL, STAGE, STAIRS } from "./plan.ts";

const RISE = STAGE.h / STAIRS.steps, RUN = (STAIRS.to - STAIRS.from) / STAIRS.steps;
/** Oberkante der Stufe i, von oben gezählt. Trifft die Rampe des Grundrisses in der Mitte jeder Stufe. */
export const treadTop = (i: number): number => STAGE.h - (i + 0.5) * RISE;
/** Tiefe der ausgetretenen Mulde bei x (−0,5 bis 0,5 der Breite) und z (0 hinten bis 1 vorn). */
const hollow = (x: number, z: number) => 0.011 * Math.exp(-((x / 0.24) ** 2)) * (0.35 + 0.65 * z);

/** Trittstufe mit runder Vorderkante, quer in Streifen, damit sich die Mulde abzeichnet. */
function tread(kit: Kit, seed: number): BufferGeometry {
  const w = STAIRS.width - 0.05, back = -RUN / 2 - 0.004, front = RUN / 2 + 0.018, thick = 0.032, n = 10;
  const edge: V2[] = [[back, -thick], [back, 0], [(back + front) / 2, 0], [front - 0.014, 0], [front - 0.004, -0.004], [front, -0.014], [front - 0.004, -thick]], points: number[] = [], index: number[] = [], k = edge.length;
  for (let i = 0; i <= n; i++) for (const [z, y] of edge) { const u = i / n - 0.5; points.push(u * w, y - (y > -0.02 ? hollow(u, (z - back) / (front - back)) : 0), z); }
  for (let i = 0; i < n; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = a + k; index.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = kit.uv(finish({ points, index }), "grain", { along: "x", offset: [seed * 1.7, seed * 0.31] });
  kit.paint(g, { wear: 0.95, where: ([x, , z]) => near(x, 0, 0.3) * (0.35 + 0.65 * near(z, front, 0.12)) + 0.35 * near(z, front, 0.02) });
  return kit.paint(g, { dirt: 0.6, where: ([x, , z]) => Math.max(near(z, back, 0.05), near(Math.abs(x), w / 2, 0.06)) });
}

export function stairs(kit: Kit): { boards: BufferGeometry[]; dark: BufferGeometry[] } {
  const boards: BufferGeometry[] = [], dark: BufferGeometry[] = [], t = 0.036;
  STAIRS.at.forEach((left, side) => {
    const x = left + STAIRS.width / 2;
    for (let i = 0; i < STAIRS.steps; i++) {
      const z = STAIRS.from + (i + 0.5) * RUN, y = treadTop(i);
      boards.push(kit.place(tread(kit, i + side * 7), { at: [x, y, z] }));
      dark.push(kit.place(kit.board(STAIRS.width - 0.05, RISE, 0.02, { bevel: 0 }), { at: [x, y - RISE / 2 - 0.02, z + RUN / 2 - 0.012] }));
    }
    dark.push(kit.place(kit.board(STAIRS.width - 0.05, RISE / 2, 0.02, { bevel: 0 }), { at: [x, STAGE.h - RISE / 4 - 0.02, STAIRS.from - 0.008] }));
    // Wangen: folgen der Steigung, unten auf dem Boden gestumpft
    const cheek: V2[] = [[0, 0], [0, STAGE.h], [0.06, STAGE.h], [1.06, 0.1], [1.06, 0]].map(([z, y]): V2 => [-z, y]);
    for (const at of [left + 0.012, left + STAIRS.width - 0.012]) dark.push(kit.place(kit.uv(kit.extrude(cheek, { depth: t, bevel: 0.005, segments: 1, rim: 0.006, center: true }), "grain", { along: "x" }), { at: [at, 0, STAIRS.from], rotate: [0, 90, 0] }));
  });
  return { boards, dark };
}

export function podium(kit: Kit): { boards: BufferGeometry[]; dark: BufferGeometry[] } {
  const [h0, h1] = STAGE.house, front = STAGE.front - 0.004;
  const boards = layBoards(kit, { x: [STAGE.left + 0.004, STAGE.right - 0.004], board: 0.145, seed: "podest", pieces: [1.2, 2.4], run: (x) => [x > h0 && x < h1 ? 0.004 : PORTAL.z + 0.004, front], step: (_, z) => (z > 1.5 ? 0.4 : 1.3) });
  for (const g of boards) {
    // Vor dem Vorhang wird gespielt, dort ist der Boden hell getanzt
    kit.paint(g, { wear: 0.85, where: ([x, , z]) => near(z, 2.1, 0.55) * (0.35 + 0.65 * Math.max(near(x, 3.8, 0.8), near(x, 5.4, 1)) * (0.5 + 0.5 * kit.noise(x * 3, 1, z * 3))) });
    kit.paint(g, { dirt: 0.5, where: ([, , z]) => near(z, 0, 0.5) });
    own(g);
  }
  const dark: BufferGeometry[] = [kit.bevelBox(h1 - h0, 0.9, STAGE.front - 0.04, { bevel: 0 }), kit.bevelBox(STAGE.right - STAGE.left - 0.05, 0.9, STAGE.front - PORTAL.z - 0.02, { bevel: 0 })].map((g, i) => kit.place(g, { at: [i ? 4.8 : (h0 + h1) / 2, 0.475, i ? (STAGE.front + PORTAL.z) / 2 - 0.015 : STAGE.front / 2 - 0.02] }));
  // Seiten: stehende Bretter, unten eine Schwelle, oben das vorstehende Randbrett
  for (const [x, s] of [[STAGE.left, -1], [STAGE.right, 1]] as const) {
    for (let i = 0; i < 7; i++) dark.push(kit.place(kit.board(0.02, 0.9, 0.15, { bevel: 0.004, segments: 1, rim: 0, tone: 0.3 }), { at: [x - s * 0.012, 0.47, PORTAL.z + 0.08 + i * 0.1545] }));
    dark.push(kit.place(kit.board(0.03, 0.11, 1.1, { bevel: 0.006, segments: 1, rim: 0 }), { at: [x + s * 0.004, 0.05, 2.05] }), kit.place(kit.board(0.04, 0.05, 1.1, { bevel: 0.01, rim: 0 }), { at: [x + s * 0.008, STAGE.h - 0.03, 2.05] }));
  }
  return { boards: boards.map((g) => own(kit.place(g, { at: [0, STAGE.h, 0] }))), dark };
}
