// Setzkasten auf der schrägen Platte: Fächer verschiedener Breite, darin Häufchen aus Bleilettern. Dazu Winkelhaken und Schiff.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

export const CASE = { wide: 1.14, deep: 0.46, high: 0.045 } as const;
/** Fachbreiten je Reihe in Anteilen, vorn die großen Fächer für häufige Buchstaben */
const ROWS: readonly (readonly number[])[] = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1, 1, 1],
  [1, 2, 1.5, 2.5, 2, 1.5, 1.5, 1, 1], [1.5, 1.5, 2, 2.5, 2.5, 2, 1, 1],
];
const DEEP = [0.8, 0.8, 1, 1.2, 1.2], own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const lead = (kit: Kit, g: BufferGeometry, tone: number): BufferGeometry => own(kit.paint(g, { tone: -0.3 + tone, dirt: 0.25 }));

type Cell = { x: number; z: number; w: number; d: number };
/** Fächer in der Ebene der Platte, Mitte (0, 0), vorn ist +z */
export function cells(): Cell[] {
  const inner = CASE.wide - 0.03, depth = CASE.deep - 0.03, sumD = DEEP.reduce((a, b) => a + b, 0), out: Cell[] = [];
  let z = -depth / 2;
  ROWS.forEach((row, j) => {
    const d = (DEEP[j]! / sumD) * depth, sum = row.reduce((a, b) => a + b, 0);
    let x = -inner / 2;
    for (const share of row) { const w = (share / sum) * inner; out.push({ x: x + w / 2, z: z + d / 2, w, d }); x += w; }
    z += d;
  });
  return out;
}
/** Häufchen: flacher Hügel, darauf einzelne Lettern in allen Richtungen */
function heap(kit: Kit, { x, z, w, d }: Cell, random: () => number): BufferGeometry[] {
  const full = random();
  if (full < 0.08) return [];
  const high = 0.006 + 0.012 * full, hill = kit.place(kit.lathe([[1, 0], [0.62, 0.7], [0, 1]], { segments: 6, bevel: 0, crease: 5 }), { scale: [w * 0.5, high, d * 0.5], rotate: [0, random() * 40, 0], at: [x, 0.004, z] });
  const loose = Array.from({ length: 6 + Math.round(7 * full * Math.min(1.5, w / 0.08)) }, () => {
    const u = (random() - 0.5) * 0.62, v = (random() - 0.5) * 0.56, y = 0.007 + high * (1 - 1.3 * Math.max(Math.abs(u), Math.abs(v)));
    return lead(kit, kit.place(kit.bevelBox(0.0078, 0.0078, 0.026, { bevel: 0 }), { at: [x + u * w, y, z + v * d], rotate: [(random() - 0.5) * 36, random() * 180, random() * 90] }), (random() - 0.4) * 0.5);
  });
  return [own(kit.paint(hill, { tone: -0.85, dirt: 0.8 })), ...loose];
}

/** Der Kasten liegt in der Ebene y = 0 der Platte */
export function typeCase(kit: Kit): Goods {
  const { wide, deep, high } = CASE, random = kit.rng("kasten"), list = cells(), wood: BufferGeometry[] = [];
  const slat = (w: number, h: number, d: number, at: V3, tone = -0.1) => wood.push(own(kit.paint(kit.place(kit.board(w, h, d, { bevel: h > 0.03 ? 0.003 : 0, rim: 0 }), { at }), { tone: tone + random() * 0.2, dirt: 0.3, wear: 0.2 })));
  slat(wide, 0.006, deep, [0, 0.001, 0], -0.7);
  for (const s of [-1, 1]) { slat(wide, high, 0.015, [0, high / 2, s * (deep / 2 - 0.0075)], 0.2); slat(0.015, high, deep - 0.03, [s * (wide / 2 - 0.0075), high / 2, 0], 0.2); }
  let row = Number.NaN;
  for (const c of list) {
    const first = c.z !== row; row = c.z;
    if (first && c.z - c.d / 2 > -deep / 2 + 0.03) slat(wide - 0.03, high * 0.72, 0.005, [0, high * 0.36, c.z - c.d / 2]);
    if (!first) slat(0.0045, high * 0.68, c.d - 0.004, [c.x - c.w / 2, high * 0.34, c.z]);
  }
  return { holz: wood, "eisen-matt": list.flatMap((c) => heap(kit, c, random)) };
}
/** Winkelhaken: Blechwinkel mit Schieber, darin eine angefangene Zeile. Liegt quer, offene Seite nach vorn */
export function stick(kit: Kit): Goods {
  const long = 0.26, random = kit.rng("winkelhaken"), steel = [kit.place(kit.bevelBox(long, 0.0025, 0.05, { bevel: 0 }), { at: [0, 0.0013, 0] }), kit.place(kit.bevelBox(long, 0.02, 0.0025, { bevel: 0 }), { at: [0, 0.01, -0.025] }), kit.place(kit.bevelBox(0.004, 0.02, 0.05, { bevel: 0 }), { at: [-long / 2, 0.01, 0] }), kit.place(kit.bevelBox(0.02, 0.019, 0.044, { bevel: 0.002, rim: 0, segments: 1 }), { at: [0.05, 0.0105, 0] })];
  const letters = Array.from({ length: 15 }, (_, i) => lead(kit, kit.place(kit.bevelBox(0.0062, 0.0225 + random() * 0.0015, 0.024, { bevel: 0 }), { at: [-long / 2 + 0.007 + i * 0.0068, 0.0138, -0.011] }), (random() - 0.5) * 0.4));
  return { "stahl-blank": steel.map((g) => own(kit.paint(g, { tone: -0.35, dirt: 0.25, wear: 0.3 }))), "eisen-matt": letters };
}
