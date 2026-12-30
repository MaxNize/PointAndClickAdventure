// Der Schirm: überlappende Bretter auf zwei Leisten, davor drei Stangen für die Decke. Zwischen den Brettern ist kein Spalt, sonst fiele der
// Schein der Risse in Streifen in das Versteck.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { plank } from "../kisten/crate.ts";
import { BAR, crest, SCREEN } from "./plan.ts";

const BOARDS = 7, WIDE = 0.18, THICK = 0.022;
const [dx, dz] = [SCREEN.right[0] - SCREEN.left[0], SCREEN.right[1] - SCREEN.left[1]], LONG = Math.hypot(dx, dz), TURN = (-Math.atan2(dz, dx) * 180) / Math.PI;

/** Aus der Ebene des Schirms (quer, Höhe, nach vorn) in den Raum */
const lean = (kit: Kit, g: BufferGeometry) => kit.place(kit.place(g, { rotate: [(-Math.atan(SCREEN.lean / SCREEN.high) * 180) / Math.PI, 0, 0] }), { at: [SCREEN.left[0], 0, SCREEN.left[1]], rotate: [0, TURN, 0] });

export function screen(kit: Kit): { wood: BufferGeometry[]; nails: BufferGeometry } {
  const roll = kit.rng("schirm"), step = (LONG - WIDE) / (BOARDS - 1), heads: V3[] = [];
  const boards = Array.from({ length: BOARDS }, (_, i) => {
    const mid = WIDE / 2 + i * step, long = crest(SCREEN.left[0] + mid * (dx / LONG)) - 0.05 - 0.05 * roll(), at: V3 = [mid, long / 2, (i % 2) * THICK];
    for (const y of [0.42, 1.55]) heads.push([at[0] + 0.03 * (roll() - 0.5), y + 0.03 * (roll() - 0.5), 1.5 * THICK + 0.024]);
    return kit.place(plank(kit, long, WIDE, THICK, -0.75, roll), { at, rotate: [0, 0, 90 + 0.5 * (roll() - 0.5)] });
  });
  const rails = [0.42, 1.55].map((y) => kit.place(plank(kit, LONG - 0.05, 0.085, 0.024, -0.6, roll), { at: [LONG / 2, y, 1.5 * THICK + 0.012], rotate: [0, 0, 0.7 * (roll() - 0.5)] }));
  return { wood: [...boards, ...rails].map((g) => lean(kit, g)), nails: lean(kit, kit.rivets(heads, { radius: 0.007, segments: 6 })) };
}
/** Zwei Stützen und zwei Querstangen aus krummem Rundholz */
export function poles(kit: Kit): BufferGeometry[] {
  const { z, r } = BAR, [x0, x1] = [SCREEN.left[0], SCREEN.right[0]], beam = (x: number) => crest(x) - 0.05, y = beam(x0), y1 = beam(x1), lines: V3[][] = [
    [[x0 + 0.02, 0, z], [x0 + 0.004, 0.9, z - 0.006], [x0 + 0.012, y + 0.03, z]], [[x1 - 0.03, 0, z + 0.01], [x1 - 0.018, 1.1, z + 0.004], [x1 - 0.03, y1 + 0.04, z]],
    [[x0 - 0.05, y, z], [14.1, beam(14.1), z], [x1 + 0.05, y1 - 0.01, z]], [[x0 + 0.012, y - 0.01, 0.92], [x0 + 0.012, y, z + 0.03]],
  ];
  return lines.map((path, i) => kit.paint(kit.tube(path, r - 0.002 * (i % 2), { radial: 8 }), { tone: -0.35, wear: 0.25 }));
}
