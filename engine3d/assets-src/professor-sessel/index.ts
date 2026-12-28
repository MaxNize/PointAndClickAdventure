// Ohrensessel: rotes Tuch, blank gesessen und geflickt, über der Lehne eine Decke. Ein Bein ist aus dem Fuß eines ganz anderen Möbels.
// Ursprung: Mitte der Standfläche, Blick nach +Z.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import { defineAsset } from "../kit/index.ts";
import { walnut } from "../kit/joinery.ts";
import { bead } from "../kit/mend.ts";
import type { Placement, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
type Pad = { size: V3; puff?: number; round?: number; seed?: number; fine?: number };
/** Polster: Kasten mit runden Kanten, in der Mitte jeder Seite gewölbt, leicht zerdrückt */
function pad(kit: Kit, { size: [w, h, d], puff = 0.016, round = 0.035, seed = 0, fine = 0.065 }: Pad, place: Placement): BufferGeometry {
  const g = kit.refine(kit.bevelBox(w, h, d, { bevel: Math.min(round, w * 0.45, h * 0.45, d * 0.45), segments: 4, rim: 0 }), fine), flat = (t: number, size: number) => Math.max(0, 1 - ((2 * t) / size) ** 2);
  return kit.place(kit.deform(g, (p) => {
    const x = flat(p.x, w), y = flat(p.y, h), z = flat(p.z, d), dent = 0.006 * (kit.noise(p.x * 9 + seed, p.y * 9, p.z * 9) - 0.5);
    p.x += ((2 * p.x) / w) * (puff * y * z + dent); p.y += ((2 * p.y) / h) * (puff * x * z + dent); p.z += ((2 * p.z) / d) * (puff * x * y + dent);
  }), place);
}
const BACK = { at: [0, 0.71, -0.185] as V3, rotate: [-7, 0, 0] as V3 };
function cover(kit: Kit): BufferGeometry[] {
  const parts = [
    pad(kit, { size: [0.66, 0.17, 0.53], puff: 0.006 }, { at: [0, 0.215, 0.035] }),
    pad(kit, { size: [0.53, 0.13, 0.49], puff: 0.022, round: 0.045, seed: 3 }, { at: [0.004, 0.36, 0.07], rotate: [2, 1.5, 0] }),
    pad(kit, { size: [0.57, 0.74, 0.13], puff: 0.02, round: 0.05, seed: 7 }, BACK),
  ];
  for (const s of [-1, 1]) {
    parts.push(pad(kit, { size: [0.1, 0.33, 0.5], puff: 0.006, seed: s * 4 }, { at: [s * 0.33, 0.38, 0.045] }), pad(kit, { size: [0.13, 0.12, 0.51], puff: 0.006, round: 0.055, seed: s }, { at: [s * 0.334, 0.55, 0.05] }));
    parts.push(pad(kit, { size: [0.085, 0.44, 0.24], puff: 0.01, round: 0.04, seed: s * 9 }, { at: [s * 0.315, 0.8, -0.085], rotate: [-7, s * -9, s * -2] }));
  }
  const g = kit.merge(parts);
  kit.paint(g, { tone: 0.15, dirt: 0.15 });
  // Blank gesessen: Sitz, Lehne in Kopfhöhe, vorn auf den Armlehnen
  kit.paint(g, { wear: 0.75, tone: 0.75, where: ([x, y, z], n) => { const on = 0.35 + 0.9 * kit.noise(x * 9, y * 9, z * 9); return Math.max(n[1] > 0.4 && y < 0.5 ? 1.1 - Math.hypot(x, z - 0.1) / 0.24 : 0, n[2] > 0.5 ? 0.9 - Math.hypot(x, (y - 0.88) * 1.2) / 0.2 : 0, y > 0.56 && y < 0.68 && z > 0 ? 1 - Math.abs(z - 0.2) / 0.12 : 0) * on; } });
  return [own(kit.paint(g, { dirt: 0.6, tone: -0.4, where: ([, y]) => Math.max(0, 1 - (y - 0.12) / 0.12) * 0.7 }))];
}
/** Knöpfe in der Lehne, Kordel an den Armlehnen */
function trim(kit: Kit): BufferGeometry[] {
  const buttons = [[-0.14, 0.12], [0, 0.12], [0.14, 0.12], [-0.07, 0.24], [0.07, 0.24]].map(([x, y]): V3 => [x, y, 0.084]), tufts = kit.place(kit.rivets(buttons, { radius: 0.013, height: 0.008, segments: 10 }), BACK);
  const cords = [-1, 1].map((s) => kit.tube(kit.circle(0.043, 18).map(([x, y]): V3 => [s * 0.334 + x, 0.55 + y, 0.306]), 0.0055, { radial: 6, closed: true }));
  return [tufts, ...cords].map((g) => kit.paint(g, { tone: 0.8, wear: 0.5 }));
}
/** Flicken mit groben Stichen */
function patch(kit: Kit, w: number, h: number, place: Placement, seed: string): { cloth: BufferGeometry; thread: BufferGeometry[] } {
  const random = kit.rng(seed), thread: BufferGeometry[] = [], stitch = (x: number, y: number, dx: number, dy: number) => thread.push(kit.place(kit.tube([[x - dx, y - dy, 0.001], [x, y, 0.0062], [x + dx, y + dy, 0.001]], 0.0021, { radial: 4 }), place));
  for (let x = -w / 2 + 0.012; x < w / 2; x += 0.021) for (const s of [-1, 1]) stitch(x, s * (h / 2 - 0.002), (random() - 0.5) * 0.006, 0.009);
  for (let y = -h / 2 + 0.014; y < h / 2; y += 0.021) for (const s of [-1, 1]) stitch(s * (w / 2 - 0.002), y, 0.009, (random() - 0.5) * 0.006);
  return { cloth: kit.place(kit.bevelBox(w, h, 0.008, { bevel: 0.003, segments: 1 }), place), thread };
}
/** Decke: hinten hinunter, über die Lehne, vorn bis fast auf den Sitz */
function throwOver(kit: Kit): BufferGeometry {
  const top = 1.082, path = (s: number): [number, number] => {
    if (s < 0.3) return [top - 0.3 + s, -0.312 + s * 0.02];
    const a = ((s - 0.3) / 0.22) * Math.PI;
    if (s < 0.52) return [top + 0.022 * Math.sin(a), -0.212 - 0.1 * Math.cos(a)];
    return [top - (s - 0.52), -0.112 + (s - 0.52) * 0.125];
  };
  const g = cloth(48, 22, (v, u): V3 => {
    const s = v * 0.95, [y, z] = path(s), w = 0.27 + 0.03 * v, x = (u - 0.5) * w + 0.085 + 0.02 * v, hang = Math.min(1, Math.abs(s - 0.41) * 5), fold = hang * (0.011 * Math.sin(u * 17 + v * 3) + 0.006 * Math.sin(u * 31));
    return [x, y - 0.02 * hang * Math.sin(u * 5) * (s > 0.6 ? 1 : 0), z + 0.012 + (s > 0.41 ? fold : -fold)];
  }, 0.004);
  kit.paint(g, { tone: 0.3, dirt: 0.15 });
  kit.paint(g, { tone: -0.85, where: ([x, y, z]) => (z > -0.22 ? Math.max(0, Math.sin((y + 0.02 * Math.sin(x * 20)) * 46) - 0.45) * 3 : 0) });
  return own(g);
}
function legs(kit: Kit) {
  const own4 = [[-1, 1], [1, -1], [-1, -1]].map(([x, z]) => kit.place(kit.lathe([[0, 0], [0.016, 0], [0.02, 0.02], [0.03, 0.1], [0.034, 0.15], [0, 0.15]], { segments: 12, bevel: 0 }), { at: [x * 0.285, 0, 0.03 + z * 0.215], rotate: [z * -4, 0, x * 4] }));
  const foreign = kit.place(kit.lathe([[0, 0], [0.025, 0], [0.029, 0.014], [0.018, 0.03], [0.018, 0.036], [0.032, 0.055], [0.034, 0.068], [0.02, 0.09], [0.017, 0.1], [0.028, 0.11], [0.028, 0.15], [0, 0.15]], { segments: 18, bevel: 0 }), { at: [0.285, 0, 0.25] });
  const glue = bead(kit, Array.from({ length: 15 }, (_, i): V3 => { const a = (i / 14) * 6.2; return [0.285 + Math.cos(a) * 0.031, 0.131, 0.25 + Math.sin(a) * 0.031]; }), { r: 0.007, normal: [0, 1, 0], step: 0.012, seed: 5 });
  return { own4: walnut(kit, kit.merge(own4), 0), foreign: own(kit.paint(foreign, { tone: 0.85, wear: 0.6 })), glue };
}
export default defineAsset({
  id: "professor-sessel",
  budget: { triangles: 45000, size: [0.82, 1.11, 0.65], tolerance: 0.07 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.05, detail: 0.1 });
    const { own4, foreign, glue } = legs(kit), patches = [patch(kit, 0.13, 0.1, { at: [-0.13, 0.225, 0.309], rotate: [0, 0, 6] }, "flicken-1"), patch(kit, 0.1, 0.12, { at: [0.335, 0.36, 0.301], rotate: [0, 0, -8] }, "flicken-2")];
    return kit.group(kit.mesh(kit.merge(cover(kit)), "samt"), kit.mesh(kit.merge(trim(kit)), "samt"), kit.mesh(kit.paint(kit.merge(patches.map((p) => p.cloth)), { tone: 0.9, wear: 0.3 }), "stoff"), kit.mesh(kit.paint(kit.merge(patches.flatMap((p) => p.thread)), { tone: 0.6 }), "papier"),
      kit.mesh(throwOver(kit), "papier"), kit.mesh(own4, "holz-dunkel"), kit.mesh(foreign, "holz"), kit.mesh(kit.paint(glue, { tone: -0.1 }), "papier"));
  },
});
