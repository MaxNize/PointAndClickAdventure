// Kalkfahnen: Wo Wasser über den Putz sickert, bleibt ein heller Sinter stehen. Unter dem Wandbord rechts und um das Rohr, das hinter dem Becken in
// der Rückwand verschwindet. Flache Läufer dicht vor der Wand, sie folgen denselben Beulen wie die Hülle. Raumfest: Ursprung = Ecke hinten links.
import type { BufferGeometry } from "three";
import { layer } from "../kellerraum-becken/block.ts";
import { type Run, running } from "../kellerraum-becken/mud.ts";
import { VAULT } from "../kellerraum-huelle/index.ts";
import { BENCH } from "../kellerraum-wand/index.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { uneven } from "../zimmer-huelle/plaster.ts";

const CELL = [0.009, 0.018] as const, HIGH = 0.0035;
/** Läufer auf einer Wand in ihrer Ansicht (x nach rechts, Blick von innen). `wall` sind Länge und Saat ihrer Beulen in `kellerraum-huelle`. */
function streaks(kit: Kit, runs: readonly Run[], from: number, wall: { long: number; seed: number }, tone: number): BufferGeometry {
  const xs = runs.map(([at, wide]) => [at - wide * 3, at + wide * 3]).flat(), long = Math.max(...runs.map((r) => r[2])) + 0.02;
  const g = layer({ u: [Math.min(...xs), Math.max(...xs)], v: [0, long], cell: [...CELL], thick: (u, v) => running(runs, u, v, HIGH) - 0.0008, at: (u, v, high) => [u, from - v, high + 0.001], flip: true });
  const bent = uneven(kit, g, [wall.long, VAULT.spring + 0.4], wall.seed);
  kit.paint(bent, { tone, dirt: 0.05 });
  kit.paint(bent, { tone: tone - 0.35, dirt: 0.3, where: ([x, y]) => kit.noise(x * 22, y * 4, 5) * 1.4 - 0.5 });
  bent.userData.painted = true; bent.userData.uv = "wall";
  return bent;
}
/** Unter dem Bord: `at` ist die Tiefe im Raum, an den zwei Stützen läuft am meisten */
const SHELF: readonly Run[] = [[BENCH[2] - 0.43, 0.02, 0.46], [BENCH[2] - 0.31, 0.011, 0.2], [BENCH[2] + 0.12, 0.014, 0.3], [BENCH[2] + 0.4, 0.022, 0.58], [BENCH[2] + 0.5, 0.01, 0.24]];
/** Neben dem Rohr in der Rückwand */
const PIPE: readonly Run[] = [[4.955, 0.012, 0.13], [5.085, 0.015, 0.15]];

export default defineAsset({
  id: "kellerraum-kalk",
  budget: { triangles: 1500, size: [3.08, 1.18, 2.03], tolerance: 0.1 },
  build(kit) {
    const right = Object.assign(kit.place(streaks(kit, SHELF, 1.23, { long: VAULT.d, seed: 9.4 }, 1), { at: [VAULT.w, 0, 0] as V3, rotate: [0, -90, 0] }), { userData: { painted: true, uv: "wall" } });
    return kit.group(kit.mesh(right, "putz", { castShadow: false }), kit.mesh(streaks(kit, PIPE, 0.2, { long: VAULT.w, seed: 2 }, 0.95), "putz", { castShadow: false }));
  },
});
