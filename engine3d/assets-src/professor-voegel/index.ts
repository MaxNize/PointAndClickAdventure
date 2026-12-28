// Drei Vögel an Fäden unter der Decke. Sie drehen sich langsam um den Faden (`motions` in werktisch.json). Raumfest, Ursprung = Ecke hinten links.
// Sie hängen über und neben dem Licht aus dem Bogenfenster, nie darin: Sonst wanderte ihr Schatten über die Fundorte.
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { ROOM } from "../professorenzimmer-huelle/measures.ts";
import { folded, shavings, swallow } from "./birds.ts";

type Hung = { name: string; build: (kit: Kit, up: number) => Goods; at: V3; turn: number; /** Neigung im Flug */ bank: number; scale: number };
export const BIRDS: readonly Hung[] = [
  { name: "schwalbe", build: swallow, at: [1.62, 2.86, 1.5], turn: -32, bank: -24, scale: 1.1 }, { name: "spanvogel", build: shavings, at: [2.4, 2.99, 2.1], turn: 24, bank: 21, scale: 1.05 }, { name: "faltvogel", build: folded, at: [7.3, 2.86, 1.7], turn: 205, bank: -20, scale: 1.05 },
];
/** Alles außer dem Faden, der bleibt senkrecht */
const flying = (bird: Goods): Goods => Object.fromEntries(Object.entries(bird).filter(([name]) => name !== "stoff"));
export default defineAsset({
  id: "professor-voegel",
  budget: { triangles: 25000, size: [6.3, 1, 1.35], tolerance: 0.25 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.1, ground: false, wall: false });
    const hook = { gusseisen: [kit.tube([[0, 0.03, 0], [0, 0.008, 0], [0.012, -0.004, 0], [0, -0.014, 0], [-0.01, -0.006, 0]], 0.0028, { radial: 6, bend: 0.006, bendSegments: 2 })] };
    return kit.group(...shelve(kit, stack(...BIRDS.map(({ at }) => put(kit, hook, { at: [at[0], ROOM.h, at[2]] })))), ...BIRDS.map(({ name, build, at, turn, bank, scale }) => {
      const bird = build(kit, (ROOM.h - 0.01 - at[1]) / scale);
      // `sway` dreht um Z. Die Achse steht hier senkrecht, der Vogel liegt darin wieder gerade.
      const upright = { rotate: [90, 0, 0] as V3 }, axis = kit.pivot(name, [0, 0, 0], ...shelve(kit, put(kit, put(kit, flying(bird), { rotate: [bank, turn, 0], scale }), upright)), ...shelve(kit, put(kit, put(kit, { stoff: bird.stoff! }, { rotate: [0, turn, 0], scale }), upright)));
      const frame = kit.group(axis); frame.position.set(...at); frame.rotation.x = -Math.PI / 2;
      return frame;
    }));
  },
});
