// Zwei Blenden für die Bögen in den Seitenwänden des Kellerflügels: zugemauert und gekalkt, 4 cm hinter der Wandfläche. Links deckt sie die
// Tür zu, rechts die Nische samt Mondschacht. Raumfest wie die Hülle. Die Ränder stecken in den Steinen des Bogens, dort liegt keine Fuge offen.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { KALK, limewash } from "../kit/kalk.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { ARCH, archOver, BLEND, FRONT, GROOVE, RECESS, SHAFT, STAND } from "../kellerfluegel-huelle/measures.ts";
import { shaftRect } from "../kellerfluegel-huelle/ceiling.ts";
import { groove } from "../kellerfluegel-huelle/walls.ts";
import { type Patch, plaster } from "../zimmer-huelle/plaster.ts";

/** So weit steckt der Rand im Stein der Laibung, so weit reicht die Mauer in den Boden */
const INTO = 0.04, SUNK = 0.05;
const wall = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, uv: "wall", painted: true } });
type Side = "left" | "right";
const FLAKES: Record<Side, readonly Patch[]> = { left: [{ at: [0.22, 1.72], r: [0.2, 0.16], seed: "blende-l1" }, { at: [-0.3, 0.42], r: [0.22, 0.16], seed: "blende-l2" }], right: [{ at: [-0.18, 0.5], r: [0.26, 0.18], seed: "blende-r1" }, { at: [0.3, 1.5], r: [0.16, 0.24], seed: "blende-r2" }] };

function infill(kit: Kit, side: Side) {
  const half = ARCH.half + INTO, low: V2[] = [[-half, -SUNK], [half, -SUNK], [half, GROOVE.lo], [-half, GROOVE.lo]], high: V2[] = [[-half, GROOVE.hi], [half, GROOVE.hi], ...archOver(ARCH, INTO).reverse()];
  const parts = [low, high].map((outline, i) => plaster(kit, outline, [], FLAKES[side].filter(({ at: [, y] }) => (i ? y > GROOVE.hi : y < GROOVE.lo)), 0.16));
  const put = (g: BufferGeometry) => { const from = kit.place(g, { at: [side === "left" ? FRONT - RECESS.z : RECESS.z, 0, -BLEND] }); from.userData = { ...g.userData }; return kit.place(from, STAND[side]); };
  // Der Kalk läuft in den Laibungen dunkel aus, wie Schmutz im Winkel: So fällt auch ein anderer Lichtton neben dem Bogen nicht auf
  const lime = limewash(kit, kit.merge(parts.map((p) => p.face)), { size: [40, 3.4], seed: side === "left" ? 31 : 47 });
  kit.paint(lime, { tone: -0.9, dirt: 0.8, where: ([x, y]) => Math.max(0, 1 - (ARCH.half - (y > ARCH.spring ? Math.hypot(x, y - ARCH.spring) : Math.abs(x))) / 0.16) * 0.9 });
  return [
    kit.mesh(wall(put(wall(kit.merge([lime, ...parts.flatMap((p) => p.edges)])))), "putz", { castShadow: false }),
    kit.mesh(wall(put(wall(kit.merge(parts.flatMap((p) => p.bricks).map((g) => kit.paint(g, KALK.brick)))))), "ziegel", { castShadow: false }),
    kit.mesh(put(groove(kit, -half, half)), "stein", { castShadow: false }),
  ];
}
/** Deckel des Mondschachts: Bohlen auf zwei Leisten, ein Stück über der Decke */
function lid(kit: Kit): BufferGeometry {
  const random = kit.rng("keller-deckel"), [x0, x1, z0, z1] = shaftRect(0.03), count = 5, w = (x1 - x0) / count;
  const plank = (i: number) => kit.place(kit.board(w - 0.004, 0.04, z1 - z0, { bevel: 0.005, segments: 1, tone: -0.7 + random() * 0.3 }), { at: [x0 + w * (i + 0.5), SHAFT.lid + random() * 0.006, (z0 + z1) / 2] });
  return kit.merge([...Array.from({ length: count }, (_, i) => plank(i)), ...[-0.32, 0.32].map((dz) => kit.place(kit.board(x1 - x0, 0.05, 0.09, { bevel: 0.006, segments: 1, tone: -0.6 }), { at: [SHAFT.x, SHAFT.lid - 0.045, SHAFT.z + dz] }))]);
}
export default defineAsset({
  id: "kellerfluegel-blenden",
  budget: { triangles: 6000, size: [9.08, 3.7, 1.5], tolerance: 0.25 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.05, detail: 0.16, ground: false, wall: false });
    return kit.group(kit.part("blende-links", ...infill(kit, "left")), kit.part("blende-rechts", ...infill(kit, "right"), kit.mesh(lid(kit), "holz-dunkel")));
  },
});
