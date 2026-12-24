// Tragwerk: Pfeiler mit gusseisernen Konsolen, Hauptbalken vor der Rückwand, drei Balken quer darüber mit Bügeln.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { BEAM, FRONT, JOISTS, ROOM } from "./measures.ts";

const LOW = ROOM.h - JOISTS.height;
/** Pfeiler an den Seitenwänden: teilen die großen Ziegelflächen und tragen das Rähm. */
export const SIDE_POSTS = { z: 3.36, depth: 0.12, width: 0.16 } as const;

/** Geschwungene Konsole: oben am Balken, unten am Pfeiler. Ursprung in der Ecke, Arm entlang +X. */
function bracket(kit: Kit, long: number, tall: number, thick: number): BufferGeometry {
  const o: V2[] = [[0, 0], [long, 0], [long, -0.045]], steps = 9;
  for (let i = 1; i < steps; i++) { const a = (i / steps) * (Math.PI / 2); o.push([long - (long - 0.045) * Math.sin(a), -tall + (tall - 0.045) * Math.cos(a)]); }
  o.push([0.045, -tall], [0, -tall]);
  return kit.extrude(o, { depth: thick, bevel: 0.006, segments: 1, rim: 0, center: true });
}

/** Nimmt einem Balken das Kopfende zur Kamera. Von schräg oben stünde es sonst als schwarzer Klotz vor dem Fenster. */
function openEnd(g: BufferGeometry): BufferGeometry {
  const p = g.attributes.position, index = g.index!.array, at = (i: number, k: number) => p.getComponent(index[i], k), kept: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const u = [0, 1, 2].map((k) => at(i + 1, k) - at(i, k)), v = [0, 1, 2].map((k) => at(i + 2, k) - at(i, k)), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n[2] < 0.05 * Math.hypot(...n)) kept.push(index[i], index[i + 1], index[i + 2]);
  }
  g.setIndex(kept);
  return g;
}

export function timber(kit: Kit): { wood: BufferGeometry[]; iron: BufferGeometry[]; bolts: BufferGeometry[] } {
  const wood: BufferGeometry[] = [], iron: BufferGeometry[] = [], heads: { at: V3; up: V3 }[] = [];
  const random = kit.rng("tragwerk"), tint = (g: BufferGeometry, tone: number, dirt = 0) => kit.paint(g, { tone, ...(dirt && { dirt }) });
  const block = (w: number, h: number, d: number, at: V3, bevel = 0.007) => { iron.push(kit.place(kit.bevelBox(w, h, d, { bevel, segments: 1, rim: 0 }), { at })); };

  // Hauptbalken, vorn mit Trockenriss: zwei Hölzer mit Schräglasche über dem Fenster gestoßen
  for (const [a, b, dy] of [[-0.02, 5.32, 0], [5.324, ROOM.w + 0.02, 0.003]]) wood.push(kit.place(tint(kit.board(b - a, BEAM.height, BEAM.depth, { bevel: 0.013 }), -0.15), { at: [(a + b) / 2, BEAM.bottom + BEAM.height / 2 + dy, BEAM.z] }));
  block(0.34, 0.1, 0.012, [5.32, BEAM.bottom + 0.12, BEAM.z + BEAM.depth / 2 + 0.005], 0.003);
  for (const x of [5.2, 5.28, 5.36, 5.44]) heads.push({ at: [x, BEAM.bottom + 0.12, BEAM.z + BEAM.depth / 2 + 0.011], up: [0, 0, 1] });

  // Querbalken, mit Bügeln am Hauptbalken aufgehängt
  JOISTS.at.forEach((x, i) => {
    wood.push(kit.place(tint(openEnd(kit.board(JOISTS.width, JOISTS.height, FRONT - 0.01, { bevel: 0.012 })), [-0.55, -0.35, -0.6][i], 0.15), { at: [x + (random() - 0.5) * 0.01, ROOM.h - JOISTS.height / 2, FRONT / 2 - 0.004] }));
    const z = BEAM.z + BEAM.depth / 2 + 0.05;
    for (const s of [-1, 1]) block(0.012, JOISTS.height + 0.012, 0.055, [x + s * (JOISTS.width / 2 + 0.011), ROOM.h - JOISTS.height / 2, z], 0.003);
    block(JOISTS.width + 0.034, 0.012, 0.055, [x, LOW - 0.006, z], 0.003);
    for (const s of [-1, 1]) for (const y of [LOW + 0.07, ROOM.h - 0.07]) heads.push({ at: [x + s * (JOISTS.width / 2 + 0.016), y, z], up: [s, 0, 0] });
  });

  // Eckpfeiler: Fuß, Kopf, Konsole seitlich und nach vorn unter den Hauptbalken
  for (const [x, inward] of [[0.1, 1], [ROOM.w - 0.1, -1]]) {
    wood.push(kit.place(tint(kit.board(0.2, ROOM.h - 0.02, 0.2, { bevel: 0.013 }), -0.2), { at: [x, ROOM.h / 2 + 0.01, 0.1] }));
    block(0.27, 0.15, 0.25, [x + inward * 0.012, 0.075, 0.125], 0.01);
    block(0.235, 0.03, 0.225, [x + inward * 0.008, 0.165, 0.113], 0.006);
    block(0.24, 0.085, 0.24, [x + inward * 0.01, BEAM.bottom - 0.05, 0.12], 0.008);
    const arm = bracket(kit, 0.44, 0.4, 0.075);
    iron.push(kit.place(inward > 0 ? arm : kit.place(arm, { rotate: [0, 180, 0] }), { at: [x + inward * 0.1, BEAM.bottom - 0.002, 0.075] }));
    iron.push(kit.place(bracket(kit, 0.34, 0.4, 0.075), { at: [x, BEAM.bottom - 0.002, 0.2], rotate: [0, -90, 0] }));
    for (const y of [0.042, 0.108]) for (const o of [-0.08, 0.08]) heads.push({ at: [x + inward * 0.012 + o, y, 0.25], up: [0, 0, 1] });
  }

  // Seitenwände: Rähm unter der Decke, je ein Pfeiler mit Konsole
  for (const [x, inward] of [[0, 1], [ROOM.w, -1]]) {
    const { z, depth, width } = SIDE_POSTS;
    wood.push(kit.place(tint(openEnd(kit.board(0.14, 0.2, FRONT - 0.56, { bevel: 0.011 })), -0.6, 0.2), { at: [x + inward * 0.068, ROOM.h - 0.1, 0.55 + (FRONT - 0.56) / 2] }));
    wood.push(kit.place(tint(kit.board(depth, ROOM.h - 0.2, width, { bevel: 0.011 }), -0.35), { at: [x + inward * (depth / 2 - 0.002), (ROOM.h - 0.2) / 2, z] }));
    block(depth + 0.04, 0.14, width + 0.05, [x + inward * (depth / 2 + 0.018), 0.07, z], 0.009);
    for (const s of [-1, 1]) iron.push(kit.place(bracket(kit, 0.36, 0.36, 0.06), { at: [x + inward * 0.06, ROOM.h - 0.202, z + s * (width / 2)], rotate: [0, s > 0 ? -90 : 90, 0] }));
    for (const o of [-0.06, 0.06]) heads.push({ at: [x + inward * (depth + 0.038), 0.07, z + o], up: [inward, 0, 0] });
  }

  const bolt = kit.head({ radius: 0.0135, height: 0.011, style: "round", segments: 7 });
  const aim: Record<string, V3> = { "0,0,1": [90, 0, 0], "1,0,0": [0, 0, -90], "-1,0,0": [0, 0, 90] };
  return { wood, iron, bolts: heads.map(({ at, up }) => kit.place(bolt, { at, rotate: aim[up.join()] })) };
}

/** Rechteck mit Blick nach +Z. */
export const plate = (kit: Kit, w: number, h: number): BufferGeometry => kit.place(quad(w, h), {});
const quad = (w: number, h: number) => finish({ points: [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], index: [0, 1, 2, 0, 2, 3] });
