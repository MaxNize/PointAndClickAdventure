// Gegenstand „Schlüssel zum Lager“: alter Hohlschlüssel mit Dreipass als Griff, aus fünf Stücken geklebt. Kein Stück sitzt ganz
// gerade auf dem nächsten, aus den vier Nähten quoll Leim. Der Bart ist schlicht und steht nach
// hinten. Ursprung: unter seiner Mitte.
import type { BufferGeometry } from "three";
import { bead, crack, EVEN, oldBrass, runs, shaft, slanted } from "../abgebrochener-schluessel/schaft.ts";
import { defineAsset } from "../kit/index.ts";
import { finer } from "../kit/finer.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const R = 0.0072, BORE = 0.004, SEAMS = [0.027, 0.054, 0.079, 0.105], TOP = 0.122, TURN = -40;
const edges = SEAMS.map((_, i) => crack(i * 1.7 + 0.6, 0.0019));
/** So schief sitzt jedes Stück auf dem darunter: Versatz und Neigung in Grad */
const SKEW: readonly { at: V2; lean: V2 }[] = [{ at: [0, 0], lean: [0, 0] }, { at: [0.0007, -0.0004], lean: [0.8, -1.6] }, { at: [-0.0008, 0.0005], lean: [-1, 1.4] }, { at: [0.0004, 0.0006], lean: [0.6, -1.2] }, { at: [-0.0005, 0], lean: [-0.8, 2] }];
const RINGS: readonly V2[][] = [[], [], [[0.067, 0.0108]], [], [[0.1122, 0.0114], [0.1185, 0.0102]]];

const skewed = (kit: Kit, g: BufferGeometry, i: number): BufferGeometry => {
  const { at, lean } = SKEW[i]!, foot = i ? SEAMS[i - 1]! : 0;
  return kit.place(kit.place(g, { at: [0, -foot, 0] }), { rotate: [lean[0], 0, lean[1]], at: [at[0], foot, at[1]] });
};

/** Dreipass: drei Ringe um eine Mitte, an ihrem Fuß der Hals */
function bow(kit: Kit): BufferGeometry[] {
  const y = TOP + 0.0275, loops = [90, 210, 330].map((deg) => {
    const x = Math.cos((deg * Math.PI) / 180) * 0.0172, up = Math.sin((deg * Math.PI) / 180) * 0.0172;
    return kit.tube(kit.circle(0.0136, 44).map(([a, b]): V3 => [a + x, y + up + b, 0]), 0.0041, { closed: true, radial: 12 });
  });
  const neck = kit.lathe([[0, TOP - 0.001], [R, TOP - 0.001], [0.0082, TOP + 0.003], [0.0054, TOP + 0.008], [0.0042, TOP + 0.0135], [0, TOP + 0.0135]], { segments: 32, bevel: 0.0005 });
  const boss = kit.place(kit.lathe([[0, -0.0048], [0.005, -0.004], [0.0074, 0], [0.005, 0.004], [0, 0.0048]], { segments: 24, bevel: 0.0008 }), { at: [0, y, 0], rotate: [90, 0, 0] });
  return [...loops, neck, boss];
}

/** Kleiner, schlichter Bart nach hinten */
function bit(kit: Kit): BufferGeometry {
  const slot = (y: number) => kit.place(kit.bevelBox(0.02, 0.0024, 0.0045, { bevel: 0 }), { at: [0, y, -0.0125] });
  return kit.csg.cut(kit.place(kit.bevelBox(0.0042, 0.0135, 0.0125, { bevel: 0.0007, segments: 2, rim: 0 }), { at: [0, 0.0125, -0.0112] }), [slot(0.019), slot(0.006)]);
}

export default defineAsset({
  id: "lagerschluessel",
  budget: { triangles: 21000, size: [0.129, 0.151, 0.029], tolerance: 0.012 },
  build(kit) {
    kit.ambient({ distance: 0.012, growth: 0.1, ground: false, wall: false });
    const pieces = RINGS.map((rings, i) => skewed(kit, shaft(kit, { from: i ? SEAMS[i - 1]! : 0, to: SEAMS[i] ?? TOP, radius: R, bore: BORE, low: edges[i - 1] ?? EVEN, high: edges[i] ?? EVEN, rings }), i));
    const metal = kit.merge(...pieces, bit(kit), ...bow(kit).map((g) => skewed(kit, g, 4)));
    const drops = [[1.2, 0.0105], [2, 0.007], [0.7, 0.012], [1.6, 0.0085]] as const;
    const glue = kit.merge(...SEAMS.flatMap((y, i) => [bead(kit, y, R + 0.0003, edges[i]!, 0.0019, i * 1.9), ...runs(kit, y, R + 0.0003, edges[i]!, [{ angle: drops[i]![0], long: drops[i]![1], thick: 0.0015 }, { angle: drops[i]![0] + 2.9, long: 0.008, thick: 0.0014 }])]));
    const at: V3 = [-0.055, 0.008, 0], crust = kit.mesh(slanted(kit, glue, TURN, at), "leuchten-orange");
    crust.userData.glow = 0.24;
    return kit.group(finer(kit, "schluessel", 3, kit.mesh(slanted(kit, oldBrass(kit, metal), TURN, at), "messing"), crust));
  },
});
