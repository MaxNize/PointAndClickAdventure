// Bettgestell der Akademie: gedrechselte Pfosten, geschwungene Häupter. Beide Betten im Zimmer sind gleich gebaut.
// Ursprung: Mitte der Standfläche, das Kopfende steht bei +X, die Wand bei −Z.
import type { BufferGeometry } from "three";
import { panel, spindle } from "../kit/joinery.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const HEAD = 0.82, SIDE = 0.43;
/** Pfosten: unten vierkant, darüber gedrechselt, oben ein Knauf */
function post(kit: Kit, x: number, z: number, tall: number): BufferGeometry[] {
  const profile: V2[] = [[0, 0], [0.026, 0], [0.03, 0.012], [0.022, 0.03], [0.026, 0.06], [0.021, tall - 0.62], [0.029, tall - 0.6], [0.019, tall - 0.575], [0.014, tall - 0.56], [0.031, tall - 0.525], [0.033, tall - 0.5], [0.02, tall - 0.468], [0, tall - 0.46]];
  return [kit.place(kit.board(0.058, 0.44, 0.058, { bevel: 0.006 }), { at: [x, 0.29, z] }), kit.place(spindle(kit, [[0, 0], [0.016, 0], [0.024, 0.03], [0.019, 0.055], [0.026, 0.072], [0, 0.072]]), { at: [x, 0, z] }), kit.place(spindle(kit, profile.map(([r, y]): V2 => [r, Math.max(0, y)]), 20), { at: [x, 0.51, z] })];
}

/** Haupt mit geschwungener Oberkante und zwei Füllungen, `s` sagt, wohin die Schauseite zeigt */
function board(kit: Kit, x: number, top: number, s: 1 | -1): BufferGeometry[] {
  const crest: V2[] = [[-SIDE, 0], [SIDE, 0], [SIDE, top - 0.52], ...Array.from({ length: 21 }, (_, i): V2 => { const t = 1 - i / 10; return [t * SIDE, top - 0.52 + 0.1 * Math.cos((t * Math.PI) / 2) ** 1.4]; }), [-SIDE, top - 0.52]];
  const rail = kit.place(kit.extrude(crest, { depth: 0.034, bevel: 0.008, segments: 2, rim: 0, center: true }), { at: [x, 0.44, 0], rotate: [0, 90, 0] });
  const fields = [-0.21, 0.21].flatMap((z) => { const { frame, field } = panel(kit, 0.36, top - 0.56, { deep: 0.012, grain: "x", seed: `haupt${x}${z}` }); return [frame, field].map((g) => kit.place(g, { at: [x + s * 0.0225, 0.45 + (top - 0.56) / 2, z], rotate: [0, s * 90, 0] })); });
  return [rail, ...fields];
}

/** Alle Hölzer, noch ohne Tönung */
export function bedstead(kit: Kit): BufferGeometry[] {
  const wood = [...[-1, 1].flatMap((z) => [...post(kit, HEAD, z * SIDE, 0.98), ...post(kit, -HEAD, z * SIDE, 0.78)]), ...board(kit, HEAD, 0.92, -1), ...board(kit, -HEAD, 0.68, -1)];
  for (const z of [-1, 1]) wood.push(kit.place(kit.board(2 * HEAD - 0.05, 0.16, 0.032, { bevel: 0.007 }), { at: [0, 0.235, z * SIDE] }));
  return wood;
}
