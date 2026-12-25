// Was Vita an Büchern besitzt: zwei Schulbücher, noch steif, und obenauf ihr erstes Alchemiebuch. Es ist zerlesen, Zettel
// stecken darin, auf dem Deckel sitzt das Zeichen des Bleis: Damit fängt jede Alchemistin an. Es liegt in einem eigenen Knoten,
// weil sie es in Kapitel 1 weggeben kann. Ursprung: Mitte der Standfläche, der Rücken zeigt nach +Z.
import type { BufferGeometry } from "three";
import { sign } from "../fenster-rund/signs.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lyingBook, placeBook } from "./book.ts";

const FIRST = 0.082, THICK = 0.044, HALF: V2 = [0.106, 0.0775];
const own = (g: BufferGeometry) => { g.userData.painted = true; return g; };

/** Zeichen und Ecken des Alchemiebuchs, flach auf dem Deckel. Eine Ecke fehlt. */
function fittings(kit: Kit): BufferGeometry[] {
  const flat = (g: BufferGeometry, x: number, z: number, turn = 0) => kit.place(g, { at: [x, THICK + 0.0003, z], rotate: [-90, turn, 0] });
  const corner = () => kit.extrude([[0, 0], [0.026, 0], [0.013, 0.013], [0, 0.026]], { depth: 0.0014, bevel: 0.0005, segments: 1, rim: 0 });
  return [flat(sign(kit, "blei", 0.075), 0, 0), ...([[-1, 1, 0], [1, 1, 90], [1, -1, 180]] as const).map(([x, z, turn]) => flat(corner(), x * HALF[0], z * HALF[1], turn))];
}

/** Zettel ragen hinten aus dem Schnitt und hängen etwas durch */
function slips(kit: Kit): BufferGeometry[] {
  return ([[-0.05, 0.03, 9, 0.8], [0.012, 0.036, -6, 0.2], [0.052, 0.022, 4, 0.6]] as const).map(([x, out, skew, tone], i) => {
    const slip = kit.deform(kit.refine(kit.bevelBox(0.016, 0.0006, 0.06, { bevel: 0, rim: 0 }), 0.012), (p) => { p.y -= 0.9 * Math.max(0, p.z) ** 1.6; });
    return kit.paint(kit.place(slip, { at: [x, 0.017 + i * 0.006, -HALF[1] - out + 0.03], rotate: [0, 180 + skew, 0] }), { tone });
  });
}

export default defineAsset({
  id: "buecherstapel",
  budget: { triangles: 26000, size: [0.27, 0.14, 0.21], tolerance: 0.04 },
  build(kit) {
    kit.ambient({ distance: 0.08, growth: 0.05, detail: 0.05, ground: true, wall: false });
    const low = placeBook(kit, lyingBook(kit, { size: [0.25, 0.18, 0.044], tone: -0.3, worn: 0.1, seed: "schule1" }), [0, 0, 0], 3), middle = placeBook(kit, lyingBook(kit, { size: [0.23, 0.165, 0.036], tone: 0.15, worn: 0.1, bands: 3, seed: "schule2" }), [0.006, 0.0445, 0.002], -5);
    const at: V3 = [-0.004, FIRST, 0], first = lyingBook(kit, { size: [2 * HALF[0], 2 * HALF[1], THICK], tone: 0.6, worn: 0.95, bands: 5, seed: "alchemie" }), up = (g: BufferGeometry) => kit.place(g, { rotate: [0, 13, 0] });
    const ribbon = kit.tube([[0.03, 0.03, 0.06], [0.031, 0.024, 0.0845], [0.036, -0.012, 0.09], [0.031, -0.045, 0.0935]], 0.0022, { radial: 6 });
    return kit.group(
      kit.mesh(own(kit.merge(low.cover, middle.cover)), "leder"), kit.mesh(own(kit.merge(low.pages, middle.pages)), "papier"),
      kit.pivot("alchemiebuch", at, kit.mesh(own(up(first.cover)), "leder"), kit.mesh(own(up(kit.merge(first.pages, ...slips(kit)))), "papier"), kit.mesh(up(kit.merge(fittings(kit))), "messing", { castShadow: false }), kit.mesh(up(ribbon), "samt", { castShadow: false })),
    );
  },
});
