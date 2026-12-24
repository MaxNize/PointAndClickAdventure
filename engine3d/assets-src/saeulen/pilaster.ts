// Wandpfeiler unter den Rippen: Sockel, Schaft mit drei Kanneluren, Kapitell mit zwei Schnecken, verkröpftes Gebälk.
// Gebaut mit Blick von innen, z = 0 ist die Wandfläche. Vorn, zwischen Kamera und Raum, ist er eine flache Lisene.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { CORNICE, PLINTH } from "../foyer-huelle/plan.ts";
import { grid, range } from "../foyer-huelle/surface.ts";
import { volute } from "./column.ts";

const HALF = 0.165, PROUD = 0.115, BACK = -0.06, FOOT = 0.42, HEAD = 4.6;

/** Profil [Vorsprung über den Schaft, Höhe] um drei Seiten gezogen. */
const around = (profile: V2[]): BufferGeometry => grid(profile.map(([o, y]): V3[] => [[-HALF - o, y, BACK], [-HALF - o, y, PROUD + o], [HALF + o, y, PROUD + o], [HALF + o, y, BACK]]), { crease: 35 });

function shaft(kit: Kit): BufferGeometry {
  const cut: V2[] = [[0, 0], [0.18, 0.75], [0.5, 1], [0.82, 0.75], [1, 0]], wide = 0.07, gap = (2 * HALF - 3 * wide) / 4;
  const front = [[-HALF, 0] as V2, ...range(3).flatMap((i) => cut.map(([a, d]): V2 => [-HALF + gap + i * (wide + gap) + a * wide, d])), [HALF, 0] as V2];
  const heights: V2[] = [[FOOT, 0], [FOOT + 0.09, 0], [FOOT + 0.13, 0.7], [FOOT + 0.17, 1], [2.5, 1], [HEAD - 0.17, 1], [HEAD - 0.13, 0.7], [HEAD - 0.09, 0], [HEAD, 0]];
  const g = grid(heights.map(([y, full]): V3[] => [[-HALF, y, BACK], ...front.map(([x, d]): V3 => [x, y, PROUD - d * full * 0.017]), [HALF, y, BACK]]), { crease: 38 });
  return kit.paint(kit.paint(g, { tone: -0.14 }), { wear: 0.5, where: ([x, y, z]) => (z > PROUD - 0.001 ? 0.4 + 0.6 * kit.noise(x * 4, y * 1.2, 0) : 0) });
}

export function pilaster(kit: Kit): BufferGeometry[] {
  const foot = around([[0.04, -0.08], [0.04, 0.27], [0.03, 0.285], [0.03, 0.3], [0.045, 0.32], [0.045, 0.35], [0.012, 0.375], [0.012, 0.395], [0, FOOT]]);
  const head = around([[0, HEAD], [0.014, HEAD + 0.006], [0.014, HEAD + 0.026], [0, HEAD + 0.032], [0, HEAD + 0.13], [0.04, HEAD + 0.2], [0.04, HEAD + 0.235], [0.06, HEAD + 0.25], [0.06, HEAD + 0.29], [0.02, HEAD + 0.3], [0.02, CORNICE.bottom + 0.1], [0.032, CORNICE.bottom + 0.11], [0.032, CORNICE.soffit], [0.05, CORNICE.soffit + 0.05]]);
  const scrolls = [-1, 1].map((s) => kit.place(volute(kit, 0.068, s as 1 | -1, 14, 4), { at: [s * (HALF - 0.02), HEAD + 0.145, PROUD + 0.03] }));
  return [shaft(kit), ...[foot, head].map((g) => kit.paint(kit.paint(g, { tone: -0.16 }), { wear: 0.5, where: ([x, y]) => (y > 0.3 && y < 0.36 ? 0.7 : y > HEAD + 0.24 && y < HEAD + 0.3 ? 0.8 : Math.abs(Math.abs(x) - HALF) < 0.05 && y < 0.3 ? 0.2 : 0.05) })), ...scrolls.map((g) => kit.paint(g, { tone: -0.1, wear: 0.45 }))];
}

/** Lisene ohne Seitenflächen, siehe `FRONT` in foyer-huelle/plan.ts. */
export const lesene = (kit: Kit): BufferGeometry[] => [kit.paint(grid([PLINTH - 0.36, 2.6, CORNICE.bottom + 0.06].map((y): V3[] => [[-0.28, y, -0.004], [-0.14, y, 0.026], [0.14, y, 0.026], [0.28, y, -0.004]]), { crease: 20 }), { tone: -0.14, wear: 0.1 })];
