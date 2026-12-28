// Hülle des Platzes am Incendium: der Boden aus großen Platten, die Klickkörper und alle Orte für Feuer, Funken und Atem.
// Mauer, Himmel, Stein, Mulde, Brüstung und Wachen sind eigene Modelle (platz-*), die Maße dafür stehen in plan.ts.
import { defineAsset, type V3 } from "../kit/index.ts";
import { type Frame, Masonry } from "../platz-ring/masonry.ts";
import { slab, tracesOf } from "./floor.ts";
import { BREATH, BREATH_WAY, CHILD_BREATH, EXIT, HEARTHS, MID, POSTS, RAIL, RING_Z, smooth, TORCH } from "./plan.ts";

/** Der Boden reicht unter die Flügel. Im Tor läuft er als Gang weiter. */
const FLOOR = { from: -9, to: 49, passage: [16.8, 23] } as const;

export default defineAsset({
  id: "platz-huelle",
  budget: { triangles: 60000, size: [60, 0.2, 25], tolerance: 1 },
  build(kit) {
    const roll = kit.rng("platten"), floor = new Masonry(), up: Frame = (u, v, w) => [u, w, -v];
    // Platten in Reihen, jede Reihe versetzt und kaum merklich uneben. Zur Brüstung hin sind sie blank gelaufen.
    for (let row = 0, z = 0.35 - 2 * 1.2; z < RING_Z + 7; row++, z += 1.2) {
      const [from, to] = z > RING_Z ? FLOOR.passage : [FLOOR.from - (row % 2) * 0.8, FLOOR.to];
      for (let x: number = from; x < to; ) {
        const wide = 1.35 + 0.7 * roll(), worn = smooth(6, 1.4, z) * smooth(7.5, 3, Math.abs(x + wide / 2 - MID));
        // Neben der Brüstung ragt der Boden noch ein Stück über die Mulde, dort stehen Schalen und Wachen.
        const ends: [number, number][] = z < 0.3 ? [[x, Math.min(x + wide, RAIL.from)], [Math.max(x, RAIL.to), x + wide]] : [[x, x + wide]];
        for (const [a, b] of ends) {
          const sunk = -0.014 * roll(), look = { tone: 0.5 * roll() - 0.95 + 0.3 * worn, dirt: 0.3 * roll() * (1 - worn), wear: 0.18 * worn }, near = z > 8.5 && b > 14 && a < 26;
          floor.block(up, [a + 0.012, b - 0.012], [-z - 1.19, -z - 0.005], { from: -0.14, to: sunk, edge: 0.016, rub: -0.1, open: near, ...look });
          if (near) slab(floor, kit.noise, [a + 0.028, z + 0.021, b - 0.028, z + 1.174], sunk, look);
        }
        x += wide;
      }
    }
    floor.quad([[FLOOR.from, -0.12, 0.3], [FLOOR.to, -0.12, 0.3], [FLOOR.to, -0.12, RING_Z + 7], [FLOOR.from, -0.12, RING_Z + 7]], [0, 1, 0], { tone: -1, dirt: 0.8 });
    kit.ambient(false);
    const traces = tracesOf(kit, FLOOR.passage);
    const body = (id: string, size: V3, at: V3) => kit.hotspot(id, kit.place(kit.bevelBox(...size, { bevel: 0 }), { at }));
    return kit.group(
      kit.mesh(floor.done(), "putz"), kit.mesh(traces.cracks, "bild", { castShadow: false }), kit.mesh(traces.straw, "papier", { castShadow: false }),
      body("hotspot-incendium", [26, 24, 0.4], [MID, 14, -21]),
      body("hotspot-bruestung", [4, 0.3, RAIL.deep + 0.1], [MID - 0.8, 0.7, RAIL.z - RAIL.deep / 2]),
      body("hotspot-inschrift", [2.5, 0.46, 0.2], [MID - 0.7, 0.32, RAIL.z + 0.04]),
      body("hotspot-wache", [0.9, 2.1, 0.8], [POSTS[2].guard[0] - 0.1, 1.05, POSTS[2].guard[2]]),
      body("hotspot-bogengang", [2.1, 3.1, 0.3], [EXIT.x, 1.6, EXIT.z]),
      ...[...POSTS.map((p) => p.fire), ...HEARTHS.slice(0, 2)].map(([x, y, z], i) => kit.marker("emit", `feuer-${i + 1}`, [x, y + 1.06, z], [0, 1, 0])),
      kit.marker("emit", "fackel", [TORCH[0], TORCH[1] - 0.1, TORCH[2]], [0, 1, 0]),
      ...Object.entries(BREATH).map(([who, at]) => kit.marker("emit", `atem-${who}`, [...at], BREATH_WAY[who as keyof typeof BREATH] ?? [0, -0.15, -1])),
      ...Object.entries(CHILD_BREATH).map(([who, at], i) => kit.marker("emit", `atem-${who}`, [...at], [i ? -1 : 1, -0.1, 0])),
      ...([[14, -3.2, -12], [22, -3.6, -16], [27, -3.4, -11]] as V3[]).map((at, i) => kit.marker("emit", `funken-${i + 1}`, at, [0, 1, 0])),
    );
  },
});
