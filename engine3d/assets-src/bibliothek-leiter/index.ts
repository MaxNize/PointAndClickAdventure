// Rollleiter vor den Regalen der Rückwand. Sie hängt an einer Messingschiene und endet zwei Böden zu tief. Eine Sprosse hat jemand mit
// Bindfaden geflickt. Ursprung: Boden, Mitte der Leiter, 25 cm vor der Mitte der Regale, vorn ist +Z.
import type { BufferGeometry } from "three";
import { RACK } from "../bibliothek-huelle/measures.ts";
import { own } from "../bibliothek-huelle/pen.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { plankOf } from "../lehrsaal-huelle/slab.ts";

/** Schiene vor der Kante des achten Bodens, darüber stehen noch zwei Reihen */
export const RAIL = { y: RACK.levels[7] - RACK.board / 2, z: -0.012, from: -1.8, to: 3.46 } as const;
export const LADDER = { high: 2.98, half: 0.24, rungs: 8, first: 0.33, step: 0.335, mended: 3 } as const;
const FOOT = 0.085;
/** Die Leiter lehnt nach hinten: Mitte der Holme in dieser Höhe */
const lean = (y: number): number => FOOT + ((RAIL.z + 0.045 - FOOT) * y) / RAIL.y;

function rungs(kit: Kit): { wood: BufferGeometry[]; twine: BufferGeometry[] } {
  const wood: BufferGeometry[] = [], twine: BufferGeometry[] = [], turned = (long: number) => kit.uv(kit.lathe([[0, 0], [0.013, 0], [0.0165, long * 0.3], [0.0165, long * 0.7], [0.013, long], [0, long]], { segments: 9, bevel: 0 }), "grain", { along: "y" });
  for (let i = 0; i < LADDER.rungs; i++) {
    const y = LADDER.first + i * LADDER.step, z = lean(y), long = LADDER.half * 2 - 0.03, at = (x: number, dy = 0): V3 => [x, y + dy, z];
    if (i !== LADDER.mended) { wood.push(kit.paint(kit.place(turned(long), { at: at(-long / 2), rotate: [0, 0, -90] }), { tone: -0.5 })); continue; }
    // Zwei Hälften, die sich in der Mitte treffen und dort ein wenig durchhängen
    for (const s of [-1, 1]) wood.push(kit.paint(kit.place(turned(long / 2 + 0.03), { at: at((s * long) / 2), rotate: [0, 0, s * 93.5] }), { tone: -0.35 }));
    const wraps: V2[] = [[0.0155, -0.052]];
    for (let k = 0; k < 13; k++) wraps.push([0.0205, -0.05 + k * 0.0078], [0.0235, -0.0465 + k * 0.0078], [0.0205, -0.043 + k * 0.0078]);
    twine.push(kit.paint(kit.place(kit.lathe([...wraps, [0.0155, 0.053]], { segments: 12, bevel: 0 }), { at: at(0.004, -0.012), rotate: [0, 0, -90] }), { tone: -0.5, dirt: 0.3 }));
    twine.push(kit.paint(kit.tube([at(0.03, -0.03), [0.036, y - 0.06, z + 0.02], [0.03, y - 0.1, z + 0.014], [0.041, y - 0.125, z + 0.018]], 0.0022, { radial: 5, bend: 0.02 }), { tone: -0.5, dirt: 0.3 }));
  }
  return { wood, twine };
}
function stiles(kit: Kit): BufferGeometry[] {
  const tilt = (Math.atan2(lean(0) - lean(1), 1) * 180) / Math.PI;
  return [-1, 1].map((s) => {
    const g = kit.place(plankOf(kit, 0.036, LADDER.high, 0.062, { rows: 16, bevel: 0.006, hewn: s + 5, tone: -0.55 }), { at: [s * LADDER.half, LADDER.high / 2 + 0.05, lean(LADDER.high / 2 + 0.05)], rotate: [-tilt, 0, 0] });
    // Blank, wo man hingreift
    return kit.paint(g, { wear: 0.45, where: ([, y]) => Math.max(0, 1 - Math.abs(y - 1.35) / 0.5) * kit.noise(y * 9, s, 2) });
  });
}
/** Rollen unten, Haken mit Rollen oben, Schiene mit Haltern an den Pfosten der Regale */
function metal(kit: Kit): { brass: BufferGeometry[]; iron: BufferGeometry[] } {
  const wheel = (r: number, wide: number, at: V3) => kit.place(kit.lathe([[0, 0], [r, 0], [r, wide], [0, wide]], { segments: 16, bevel: 0.003, bevelSegments: 1 }), { at: [at[0] - wide / 2, at[1], at[2]], rotate: [0, 0, -90] });
  const brass: BufferGeometry[] = [kit.place(kit.lathe([[0, 0], [0.011, 0], [0.011, RAIL.to - RAIL.from], [0, RAIL.to - RAIL.from]], { segments: 10, bevel: 0 }), { at: [RAIL.from, RAIL.y, RAIL.z], rotate: [0, 0, -90] })], iron: BufferGeometry[] = [];
  for (const x of [RAIL.from, RAIL.to]) brass.push(kit.place(kit.lathe([[0, -0.022], [0.014, -0.016], [0.02, 0], [0.014, 0.016], [0, 0.022]], { segments: 12, bevel: 0 }), { at: [x, RAIL.y, RAIL.z] }));
  for (const x of [-1.76, 0.02, 1.75, 3.42]) iron.push(kit.tube([[x, RAIL.y - 0.045, -0.07], [x, RAIL.y - 0.04, RAIL.z - 0.02], [x, RAIL.y - 0.013, RAIL.z]], 0.006, { radial: 6, bend: 0.012 }), kit.place(kit.bevelBox(0.03, 0.09, 0.008, { bevel: 0, rim: 0 }), { at: [x, RAIL.y - 0.03, -0.066] }));
  for (const s of [-1, 1]) {
    const x = s * LADDER.half, z = lean(RAIL.y), side = x + s * 0.026;
    brass.push(wheel(0.026, 0.016, [side, RAIL.y + 0.036, RAIL.z]));
    iron.push(kit.tube([[side, RAIL.y - 0.1, z], [side, RAIL.y + 0.05, z], [side, RAIL.y + 0.062, RAIL.z + 0.01], [side, RAIL.y + 0.036, RAIL.z]], 0.0065, { radial: 6, bend: 0.014 }));
    iron.push(wheel(0.04, 0.022, [x, 0.04, FOOT]), kit.place(kit.bevelBox(0.044, 0.07, 0.03, { bevel: 0, rim: 0 }), { at: [x, 0.085, FOOT] }));
  }
  return { brass, iron };
}

export default defineAsset({
  id: "bibliothek-leiter",
  budget: { triangles: 6000, size: [5.3, 3.04, 0.22], tolerance: 0.08 },
  build(kit) {
    const { wood, twine } = rungs(kit), { brass, iron } = metal(kit);
    return kit.group(
      kit.mesh(own(kit.merge([...stiles(kit), ...wood])), "holz-dunkel"), kit.mesh(own(kit.merge(twine)), "papier"),
      kit.mesh(own(kit.paint(kit.merge(brass), { tone: -0.5, dirt: 0.6 })), "messing"), kit.mesh(kit.merge(iron), "gusseisen"),
    );
  },
});
