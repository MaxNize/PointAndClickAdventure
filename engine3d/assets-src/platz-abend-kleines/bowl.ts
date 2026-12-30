// Kalte Feuerschale: dieselbe Form wie die brennenden auf dem alten Platz. Statt Glut liegen Asche und ein paar verkohlte Scheite darin.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { Body, Heap, leaning } from "../platz-mulde/body.ts";
import { lay } from "../platz-abend-bruestung/stones.ts";
import { bend } from "./offerings.ts";

const ring = (many: number, turn: number) => Array.from({ length: many }, (_, i) => (i / many) * 2 * Math.PI + turn);
const at = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];

export function bowl(kit: Kit): BufferGeometry {
  const pan = kit.lathe([[0, 0.8], [0.13, 0.79], [0.33, 0.89], [0.47, 1.04], [0.475, 1.06], [0.52, 1.062], [0.525, 1.11], [0.455, 1.112], [0.44, 1.05], [0.3, 0.95], [0, 0.93]], { segments: 28, bevel: 0.004, bevelSegments: 1 });
  const stem = kit.lathe([[0, 0.12], [0.1, 0.13], [0.055, 0.2], [0.05, 0.42], [0.085, 0.45], [0.085, 0.5], [0.05, 0.53], [0.055, 0.7], [0.15, 0.8], [0, 0.81]], { segments: 16, bevel: 0 });
  const legs = ring(3, 0.5).flatMap((a) => [kit.tube([at(a, 0.05, 0.3), at(a, 0.17, 0.27), at(a, 0.28, 0.1), at(a, 0.37, 0.03)], 0.026, { radial: 7 }), kit.place(kit.bevelBox(0.11, 0.035, 0.11, { bevel: 0.008, rim: 0 }), { at: at(a, 0.37, 0.018), rotate: [0, -(a * 180) / Math.PI, 0] })]);
  const straps = ring(6, 0).map((a) => kit.tube([at(a, 0.15, 0.785), at(a, 0.345, 0.882), at(a, 0.488, 1.035), at(a, 0.53, 1.085)], 0.012, { radial: 5 }));
  return kit.merge(pan, stem, ...legs, ...straps);
}
/** Aschehaufen mit Scheiten. `spill`: ausgeschüttet auf dem Boden statt in der Schale */
export function ashes(kit: Kit, spill: boolean): BufferGeometry {
  const roll = kit.rng(spill ? "asche-boden" : "asche"), heap = new Heap(), wide = spill ? 0.46 : 0.41, high = spill ? 0.055 : 0.06, y = spill ? 0.004 : 1.015;
  const dome = bend(kit, kit.lathe([[0, 0], ...[1, 0.82, 0.6, 0.38, 0.18].map((r) => [r * wide, high * (1 - r * r)] as const), [0, high]], { segments: 26, bevel: 0 }), ([px, py, pz]) => { const a = Math.atan2(pz, px), k = spill ? 1.1 + 0.55 * (kit.noise(Math.cos(a) * 1.7, Math.sin(a) * 1.7, 5) - 0.4) : 1; return [px * k * (spill ? 1.2 : 1), py * (0.5 + kit.noise(px * 7, pz * 7, 3)) + y, pz * k]; });
  for (let i = 0; i < 9; i++) { const size: V3 = [0.05 + 0.07 * roll(), 0.02 + 0.012 * roll(), 0.022 + 0.012 * roll()], a = roll() * 7, r = wide * 0.75 * Math.sqrt(roll()); lay(heap, Body.box(...size).chipped(roll, size, 5, 0.4), leaning([Math.cos(a) * r, y + high * (1 - (r / wide) ** 2) + 0.012, Math.sin(a) * r], roll() * 7, [0.5 * (roll() - 0.5), 1, 0.5 * (roll() - 0.5)]), () => ({ tone: -1, dirt: 1 })); }
  return kit.uv(kit.merge(kit.paint(dome, { tone: spill ? -0.9 : -0.6, dirt: spill ? 0.4 : 0.15 }), kit.uv(heap.done(), "wall")), "wall");
}
