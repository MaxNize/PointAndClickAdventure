// Zwei lange Tafeln und vier Bänke im Festsaal: dunkles Holz, an den Plätzen blank gesessen, dazwischen Ringe von Bechern und Kerben von Messern.
// Raumfest. Ein Netz je Material für alles zusammen.
import type { BufferGeometry } from "three";
import { visible } from "../kit/hidden.ts";
import { defineAsset, type Kit } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { plankOf } from "../lehrsaal-huelle/slab.ts";
import { BENCH, BOARD, CUP, PLATE_R, PLATES, SEATS } from "./plan.ts";

const own = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, painted: true } });
/** Von unten sieht niemand hin, jede Ecke weniger spart ihren Lichtwert. */
const upper = (g: BufferGeometry): BufferGeometry => Object.assign(visible(g, (_, n) => n[1] > -0.7), { userData: { ...g.userData } });
const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);
const seated = (z: number) => SEATS.reduce((most, s) => Math.max(most, Math.exp(-(((z - s) / 0.24) ** 2))), 0);
const beam = (kit: Kit, [w, h, d]: V3, at: V3, tone: number, along: "x" | "y" | "z", rotate?: V3) => upper(kit.paint(kit.uv(kit.place(kit.bevelBox(w, h, d, { bevel: 0.007, segments: 1, rim: 0 }), { at, rotate }), "grain", { along, offset: [at[0] * 3.1, at[2] * 7] }), { tone }));

/** Bohle auf Z, oben fein genug für Spuren. `edge` ist die Seite, an der die Leute sitzen. */
function plank(kit: Kit, [w, h, d]: V3, [x, y, z]: V3, { tone, edge, seed }: { tone: number; edge: number; seed: number }): BufferGeometry {
  const flat = upper(kit.place(plankOf(kit, w, d, h, { bevel: 0.009, rows: 44, ends: false }), { rotate: [-90, 0, 0] }));
  // Nie ganz gerade: Die Oberfläche ist gehobelt, geschrubbt und an den Plätzen etwas eingesunken
  const g = kit.deform(flat, (p) => { if (p.y > 0) p.y -= 0.0035 * kit.noise(p.x * 9, p.z * 2.4, seed) + (edge ? 0.004 * seated(p.z + z) * near(p.x - (edge * w) / 2, w) : 0); p.x += 0.003 * (kit.noise(p.z * 1.7, seed, 2) - 0.5); });
  const placed = kit.place(kit.paintWear(kit.paint(g, { tone }), { amount: 0.75, dirt: 0.4, radius: 0.012 }), { at: [x, y, z] });
  kit.paint(placed, { tone: 0.5, wear: 0.35, where: ([px, py, pz]) => (py > y ? seated(pz) * (edge ? near(px - x - (edge * w) / 2, w * 1.2) : 0.35) * (0.55 + 0.6 * kit.noise(px * 9, 2, pz * 5)) : 0) });
  return own(kit.paint(placed, { tone: -0.7, dirt: 0.4, where: ([px, , pz]) => Math.max(0, kit.noise(px * 5 + seed, 4, pz * 3) - 0.6) * 2.6 }));
}
/** Wange: ausgesägt, unten Füße, oben breit unter der Platte. Steht quer zur Tafel. */
function cheek(kit: Kit, at: V3, half: number, high: number, thick: number, tone: number): BufferGeometry {
  const right: V2[] = [[half, 0], [half, 0.045], [half * 0.72, 0.1], [half * 0.5, high * 0.34], [half * 0.44, high * 0.55], [half * 0.6, high * 0.8], [half * 0.98, high - 0.05], [half * 0.98, high]], line: V2[] = [[half * 0.45, 0], ...right, ...[...right].reverse().map(([x, y]): V2 => [-x, y]), [-half * 0.45, 0], [-half * 0.3, 0.04], [half * 0.3, 0.04]];
  return own(kit.paint(kit.paint(kit.uv(kit.place(kit.extrude(line, { depth: thick, bevel: 0.008, segments: 1, rim: 0, center: true }), { at }), "grain", { along: "y" }), { tone }), { tone: -0.5, dirt: 0.5, where: ([, y]) => near(y, 0.16) }));
}
function table(kit: Kit, x: number, i: number): BufferGeometry[] {
  const { z, w, d, top, thick } = BOARD, wide = w / 3, cap = 0.13, y = top - thick / 2;
  const tops = [-1, 0, 1].map((k) => plank(kit, [wide - 0.004, thick, d - 2 * cap - 0.006], [x + k * wide, y - (k ? 0 : 0.0015), z], { tone: [-0.3, -0.12, -0.42][(k + 1 + i) % 3]!, edge: k, seed: i * 3 + k + 2 }));
  // Hirnleisten an beiden Enden, von Holznägeln gehalten
  const caps = [-1, 1].flatMap((s) => [beam(kit, [w + 0.012, thick + 0.004, cap], [x, y, z + (s * (d - cap)) / 2], -0.22 + s * 0.08, "x"), ...[-0.3, 0, 0.3].map((u) => kit.place(kit.paint(kit.lathe([[0.0075, 0], [0.0065, 0.003], [0, 0.0035]], { segments: 7, bevel: 0 }), { tone: 0.5 }), { at: [x + u, top + 0.0015, z + s * (d / 2 - cap * 0.55)] }))]);
  const feet = [-1.7, 1.7].flatMap((s) => [cheek(kit, [x, 0, z + s], 0.35, top - thick, 0.07, -0.3), beam(kit, [0.05, 0.13, 0.05], [x, 0.3, z + s + Math.sign(s) * 0.075], 0.1, "y", [0, 0, 6])]);
  return [...tops, ...caps, ...feet, beam(kit, [0.05, 0.12, 3.7], [x, 0.3, z], -0.25, "z")];
}
function bench(kit: Kit, x: number, i: number): BufferGeometry[] {
  const { w, d, seat, thick } = BENCH, z = BOARD.z;
  return [plank(kit, [w, thick, d], [x, seat - thick / 2, z], { tone: [-0.2, -0.4, -0.3, -0.15][i]!, edge: 0, seed: i + 20 }), ...[-1.7, 1.7].map((s) => cheek(kit, [x, 0, z + s], w / 2 - 0.015, seat - thick, 0.05, -0.35)), beam(kit, [0.03, 0.08, 3.5], [x, 0.33, z], -0.3, "z")];
}
/** Kerben und eine Strichliste von irgendwem, der sich gelangweilt hat. Dunkel, 1 mm über dem Holz. */
function cuts(kit: Kit): BufferGeometry[] {
  const random = kit.rng("kerben"), cut = (x: number, z: number, long: number, turn: number) => visible(kit.place(kit.bevelBox(0.0022, 0.001, long, { bevel: 0 }), { at: [x, BOARD.top - 0.0008, z], rotate: [0, turn, 0] }), (_, n) => n[1] > 0.9);
  const loose = BOARD.x.flatMap((x) => SEATS.flatMap((z) => Array.from({ length: 5 }, () => cut(x + (random() < 0.5 ? -1 : 1) * (0.05 + random() * 0.34), z + 0.16 + random() * 0.3, 0.03 + random() * 0.07, random() * 180))));
  return [...loose, ...[0, 1, 2, 3].map((i) => cut(5.32 + i * 0.013, 7.71, 0.045, (random() - 0.5) * 9)), cut(5.34, 7.71, 0.07, 62), ...[0, 1, 2].map((i) => cut(10.74 + i * 0.013, 4.18, 0.04, (random() - 0.5) * 12))];
}
function dishes(kit: Kit): { tin: BufferGeometry[]; wood: BufferGeometry[] } {
  const random = kit.rng("gedeck"), r = PLATE_R, tin: BufferGeometry[] = [], wood: BufferGeometry[] = [];
  const plate = kit.lathe([[0, 0.003], [r * 0.6, 0.002], [r * 0.7, 0.009], [r * 0.97, 0.016], [r, 0.02], [r * 0.95, 0.021], [r * 0.7, 0.014], [r * 0.58, 0.007], [0, 0.007]], { segments: 22, bevel: 0 });
  const cup = kit.lathe([[0, 0], [0.03, 0], [0.033, 0.006], [0.031, 0.05], [0.036, 0.086], [0.032, 0.086], [0.028, 0.05], [0, 0.03]], { segments: 14, bevel: 0 });
  const spoon = kit.merge(kit.tube([[0, 0.006, -0.02], [0, 0.009, 0.05], [0, 0.004, 0.1]], 0.0032, { radial: 5 }), kit.place(kit.lathe([[0, 0], [0.014, 0.003], [0.018, 0.008], [0, 0.004]], { segments: 10, bevel: 0 }), { at: [0, 0, -0.035] }));
  for (const { at: [x, y, z], cup: side } of PLATES) {
    tin.push(kit.place(kit.paint(upper(plate), { tone: (random() - 0.6) * 0.5, dirt: 0.3 }), { at: [x, y, z], rotate: [0, random() * 90, 0] }), kit.place(spoon, { at: [x + 0.01, y + 0.016, z + 0.02], rotate: [0, 40 + random() * 70, 4] }));
    if (side) wood.push(kit.place(kit.paint(upper(cup), { tone: random() * 0.4 }), { at: [x + (random() - 0.5) * 0.03, y, z + side * CUP] }));
  }
  return { tin, wood };
}

export default defineAsset({
  id: "festsaal-tische",
  budget: { triangles: 45000, size: [7.02, 0.86, 4.36], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.1, wall: false });
    const { tin, wood } = dishes(kit), seats = BOARD.x.flatMap((x) => [x - BENCH.off, x + BENCH.off]);
    return kit.group(
      kit.mesh(own(kit.merge(BOARD.x.flatMap((x, i) => table(kit, x, i)), seats.flatMap((x, i) => bench(kit, x, i)))), "holz-dunkel"),
      kit.pivot("gedeck", [0, 0, 0], kit.mesh(own(kit.merge(tin)), "eisen-matt"), kit.mesh(own(kit.merge(wood)), "holz"), kit.mesh(kit.merge(cuts(kit)), "tafel", { castShadow: false })),
    );
  },
});
