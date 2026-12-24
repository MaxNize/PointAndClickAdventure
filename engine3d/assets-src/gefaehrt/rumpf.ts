// Der Rumpf: unten beplankt wie ein Boot, oben ein Panzer aus gesickten Blechen, dazwischen die eiserne Bordkante.
import type { BufferGeometry, Object3D } from "three";
import { cast } from "../kit/fittings.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { lineOn, on, rivetsOn, skin, span, wrap, type Surface } from "./flaechen.ts";
import { belly, deck, HALF, hull, RAIL } from "./masse.ts";

const SIDES = [1, -1] as const, TIP = 1.44;
const side = (s: 1 | -1): Surface => (z, u) => hull(z, u, s);
/** Spanten und Bänder über dem Panzer */
const RIBS = [-1.24, -0.72, -0.2, 0.32, 0.84, 1.26];

/** Planken vom Kiel bis zur Bordkante, jede mit eigenem Ton, an den Rändern gerundet, dazwischen eine tiefe Fuge */
function planks(kit: Kit, s: 1 | -1): BufferGeometry[] {
  const count = 7, random = kit.rng(`planken-${s}`);
  return Array.from({ length: count }, (_, i) => {
    const from = -1 + i / count, to = from + 1 / count, tone = -0.1 + random() * 0.9;
    const swell = (_z: number, u: number) => { const t = Math.min(u - from, to - u) * count; return 0.014 * Math.min(1, t * 7) ** 0.5 + 0.006 * Math.min(1, t * 2.5); };
    const board = kit.paint(skin(side(s), [-TIP, TIP], [from, to], [44, 10], { out: swell, crease: 50 }), { tone });
    return kit.paint(kit.paintWear(board, { amount: 0.5, radius: 0.012, dirt: 0.7 }), { dirt: 0.8, where: (p) => Math.max(0, 1 - (p[1] - belly(p[2])) * 5) });
  });
}

/** Sicken wie auf den Flügeldecken eines Käfers, dazwischen glattes Blech an den Bändern */
const bead = (z: number, u: number): number => {
  const calm = Math.min(1, Math.min(...RIBS.map((r) => Math.abs(z - r))) / 0.055), ends = Math.min(1, (TIP - Math.abs(z)) / 0.1);
  const wave = Math.max(0, Math.cos(u * Math.PI * 13)) ** 2;
  return 0.011 * wave * Math.min(1, Math.max(0, u - 0.05) * 14) * calm ** 2 * Math.max(0, ends);
};
const shell = (kit: Kit, s: 1 | -1) => {
  const g = skin(side(s), [-TIP, TIP], [0.03, 1], [104, 53], { out: bead, crease: 60 });
  return kit.paint(kit.paintWear(g, { amount: 0.5, radius: 0.012, dirt: 0.6 }), { dirt: 0.5, where: (p) => Math.max(0, 1 - (p[1] - RAIL) * 9) });
};

/** Flacheisen quer über Panzer und Planken, mit Nieten */
function band(kit: Kit, s: 1 | -1, z: number): { iron: BufferGeometry; heads: BufferGeometry } {
  const strap = kit.bevelBox(0.036, 1.9, 0.008, { bevel: 0 });
  return {
    iron: cast(wrap(kit, kit.place(strap, { at: [z, 0, 0.018] }), side(s), { max: 0.13 }), { wear: 0.6 }),
    heads: rivetsOn(side(s), span(-0.9, 0.92, 17).map((u): V2 => [z, u]), 0.0075, 0.022),
  };
}

/** Umlaufende Bordkante: Gusseisen mit einer Messingleiste darüber */
function rail(kit: Kit): Object3D[] {
  const line = (out: number, y: number): V3[] => {
    const half = span(-1.462, 1.462, 41).map((z): V3 => { const [x, , w] = on(side(1), z, 0, out).at; return [x, y, w]; });
    return [...half, ...half.map(([x, , w]): V3 => [-x, y, w]).reverse()];
  };
  const bolts = SIDES.map((s) => rivetsOn(side(s), span(-1.4, 1.4, 34).map((z): V2 => [z, -0.012]), 0.009, 0.03));
  return [
    kit.mesh(cast(kit.tube(line(0.012, RAIL - 0.004), 0.03, { closed: true, profile: kit.rect(0.036, 0.064, 0.008), normal: [0, 1, 0] }), { wear: 0.8 }), "gusseisen"),
    kit.mesh(kit.tube(line(0.022, RAIL + 0.037), 0.008, { closed: true, radial: 8 }), "messing"),
    kit.mesh(kit.merge(...bolts), "messing"),
  ];
}

/** Naht der beiden Flügeldecken hinten und Haube vorn */
function seams(kit: Kit): Object3D[] {
  const top = (from: number, to: number): V3[] => span(from, to, 14).map((z) => [0, deck(z) + 0.006, z]);
  const rear = top(-TIP, -1.0), front = top(1.0, TIP);
  const hinges = [-1.14, -1.24, -1.34].map((z) => kit.place(kit.bevelBox(0.09, 0.014, 0.045, { rim: 0 }), { at: [0, deck(z) + 0.01, z] }));
  return [kit.mesh(cast(kit.merge(kit.tube(rear, 0.012, { radial: 8 }), kit.tube(front, 0.012, { radial: 8 }), ...hinges), { wear: 0.9 }), "messing")];
}

/** Kappen an Bug und Heck, wo alle Planken zusammenlaufen */
function caps(kit: Kit): Object3D[] {
  const cap = (z: number) => kit.place(kit.lathe([[0, 0.1], [0.07, 0.092], [0.15, 0.06], [0.205, 0.01], [0.215, -0.03], [0.2, -0.04], [0, -0.03]], { segments: 36 }), { at: [0, 1.345, z], rotate: [z > 0 ? 90 : -90, 0, 0], scale: [1.35, 1, 0.86] });
  const ring = (z: number) => kit.rivets(kit.ring(0.186, 14).map(([x, y]): V3 => [x * 1.35, 1.345 + y * 0.86, z]), { radius: 0.008, up: [0, 0, Math.sign(z)] });
  return [kit.mesh(cast(kit.merge(cap(HALF - 0.08), cap(-HALF + 0.08)), { wear: 0.2, dirt: 0.6 }), "gusseisen"), kit.mesh(kit.merge(ring(HALF - 0.05), ring(-HALF + 0.05)), "messing")];
}

export function rumpf(kit: Kit): Object3D[] {
  const bands = SIDES.flatMap((s) => RIBS.map((z) => band(kit, s, z)));
  return [
    kit.mesh(kit.merge(...SIDES.flatMap((s) => planks(kit, s))), "holz"),
    ...SIDES.map((s) => kit.mesh(shell(kit, s), "nietenstahl")),
    kit.mesh(kit.merge(...bands.map((b) => b.iron)), "gusseisen"), kit.mesh(kit.merge(...bands.map((b) => b.heads)), "messing"),
    ...rail(kit), ...seams(kit), ...caps(kit),
  ];
}
/** Punkte auf der Bordwand für andere Teile */
export const rubRail = (s: 1 | -1, zs: readonly number[], u: number, out: number): V3[] => lineOn(side(s), zs.map((z): V2 => [z, u]), out);
