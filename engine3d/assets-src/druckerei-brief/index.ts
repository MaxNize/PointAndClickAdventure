// Brief unter der Tür: ein Bogen, zweimal gefaltet und flach durch den Spalt geschoben. Das obere Blatt steht ein wenig auf, außen steht nichts.
// Ursprung: Mitte der Standfläche, die lange Seite liegt in X.
import { defineAsset } from "../kit/index.ts";
import { paper } from "../kit/paper.ts";
import type { Goods } from "../kit/stores.ts";
import { put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

const W = 0.285, D = 0.2;
/** Ein Blatt, liegend. Der Falz ist hinten bei −Z, dort hebt es sich, `open` ist die Höhe der freien Kante vorn. */
function leaf(kit: Kit, seed: string, high: number, y: number, open: number, tone: number): Goods {
  const curl = (x: number, v: number) => { const t = 1 - v / high; return open * t ** 1.4 * (0.75 + 0.5 * (x / W)) + 0.0014 * Math.sin(x * 21 + v * 9); };
  const { page } = paper(kit, { wide: W, high, seed, tone, step: 0.045, worn: 0.5, curl, folds: { x: [[0.01, 0.0018]] }, torn: { right: 0.004 } });
  return put(kit, { papier: [page] }, { at: [0, y, D / 2], rotate: [-90, 0, 0] });
}
export default defineAsset({
  id: "druckerei-brief",
  budget: { triangles: 900, size: [0.29, 0.03, 0.21], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.05, ground: true, wall: false });
    const fold = kit.tube([[-W / 2, 0.0035, -D / 2], [0, 0.0045, -D / 2 - 0.001], [W / 2, 0.0035, -D / 2]], 0.0028, { radial: 5, bend: 0 });
    fold.userData.painted = true;
    const letter = stack(leaf(kit, "brief/unten", D, 0.0025, 0.001, 0.7), leaf(kit, "brief/mitte", D * 0.985, 0.0045, 0.006, 0.8), leaf(kit, "brief/oben", D * 0.95, 0.0062, 0.021, 0.92), { papier: [kit.paint(fold, { tone: 0.6, dirt: 0.2 })] });
    return kit.group(kit.part("brief", ...shelve(kit, put(kit, letter, { rotate: [0, 7, 0] })), kit.hotspot("hotspot-brief", kit.place(kit.bevelBox(0.3, 0.03, 0.22, { bevel: 0 }), { at: [0, 0.015, 0] }))));
  },
});
