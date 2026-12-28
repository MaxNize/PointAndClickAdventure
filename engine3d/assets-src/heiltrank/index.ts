// Gegenstand „Heiltrank“ (Rezept der Heilkunde): kleine kugelige Flasche, bernsteinfarben wie Honig. Am Hals hängt eine getrocknete
// Ringelblume, denn daraus und aus Honig ist er gebraut. Nicht Gold: Gold heißt in dieser Welt „leere Seele“. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { bottle, cork, type Vessel } from "../kit/bottle.ts";
import { strand } from "../kit/cloth.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const LINE: V2[] = [[0.026, 0], [0.035, 0.002], [0.0475, 0.0145], [0.0525, 0.036], [0.0475, 0.0575], [0.034, 0.0725], [0.0205, 0.081], [0.0165, 0.088], [0.016, 0.1]];
const NECK = 0.016, TOP = 0.106, TIE = 0.0885;

/** Honig lief über die Lippe und blieb am Bauch hängen */
function honey(kit: Kit, { outer }: Vessel): BufferGeometry[] {
  return [[2.35, 0.062], [0.62, 0.043], [4.3, 0.054]].map(([a, long], k) => kit.tube(Array.from({ length: 16 }, (_, i): V3 => {
    const t = i / 15, y = TOP - 0.001 - long! * t, on = y > 0.099 ? NECK + 0.0048 : outer(y) + 0.0008, bend = a! + 0.06 * Math.sin(t * 4 + k);
    return [Math.cos(bend) * on, y, Math.sin(bend) * on];
  }), 0.0027, { radial: 10, bend: 0, taper: (t) => 0.75 - 0.25 * Math.sin(Math.PI * t * 0.8) + 0.75 * Math.exp(-(((t - 0.94) / 0.07) ** 2)) }));
}

/** Ringelblume: zwei Kränze schmaler Blütenblätter um eine krause Mitte, Schauseite +Z, Radius rund 15 mm */
function marigold(kit: Kit): { petals: BufferGeometry[]; heart: BufferGeometry[] } {
  const random = kit.rng("ringelblume"), petals = [[17, 0.0155, 0.001], [13, 0.0112, 0.0032]].flatMap(([many, long, up], ring) => Array.from({ length: many! }, (_, i) => {
    const a = ((i + ring * 0.5 + (random() - 0.5) * 0.3) / many!) * 2 * Math.PI, l = long! * (0.86 + 0.24 * random()), x = Math.cos(a), y = Math.sin(a), curl = (random() - 0.35) * 0.004;
    return strand([[x * 0.002, y * 0.002, up!], [x * l * 0.55, y * l * 0.55, up! + 0.0022], [x * l, y * l, up! + curl]], { width: 0.0042, thick: 0.0007, face: [-x * 0.3, -y * 0.3, 1], belly: 0.62, segments: 6, sides: 6, blunt: 0.5 });
  }));
  const heart = Array.from({ length: 24 }, (_, i) => { const a = i * 2.4, q = 0.0044 * Math.sqrt(i / 24), r = 0.0011; return kit.place(kit.lathe([[0, -r], [r, 0], [0, r * 1.5]], { segments: 6, bevel: 0, crease: 80 }), { at: [Math.cos(a) * q, Math.sin(a) * q, 0.0058 - q * 0.25], rotate: [90, 0, 0] }); });
  return { petals, heart };
}

export default defineAsset({
  id: "heiltrank",
  budget: { triangles: 20000, size: [0.107, 0.125, 0.107], tolerance: 0.015 },
  build(kit) {
    kit.ambient({ distance: 0.025, dirt: 0, ground: false, wall: false });
    const flask = bottle(kit, { line: LINE, neck: NECK, top: TOP, level: 0.0655 }), { petals, heart } = marigold(kit), hang = (g: BufferGeometry[]) => kit.place(kit.merge(...g), { at: [0.006, 0.0665, 0.0475], rotate: [-38, 6, 12] });
    const band = kit.tube(Array.from({ length: 66 }, (_, i): V3 => { const a = i * 0.29; return [Math.cos(a) * 0.0176, TIE - 0.003 + i * 0.00009, Math.sin(a) * 0.0176]; }), 0.0011, { radial: 6, bend: 0 });
    const ends = [[0.006, 0.0665, 0.046], [-0.017, 0.062, 0.0445]].map(([x, y, z]) => kit.tube([[0, TIE, 0.018], [x! * 0.5, TIE - 0.007, 0.0265], [x!, y!, z!]] as V3[], 0.0011, { radial: 6, bend: 0.01 }));
    const knot = kit.place(kit.lathe([[0, -0.0028], [0.0026, 0], [0, 0.0028]], { segments: 10, bevel: 0, crease: 80 }), { at: [0, TIE, 0.0186] });
    const glow = (g: BufferGeometry, name: "leuchten-glut" | "leuchten-flamme" | "leuchten-erde", strength: number) => { const m = kit.mesh(g, name); m.userData.glow = strength; return m; };
    return kit.group(
      kit.mesh(flask.glass, "glas"), glow(flask.drink, "leuchten-glut", 0.3), kit.mesh(cork(kit, { r: 0.0135, y: TOP - 0.001, high: 0.0145, sunk: 0.012, seed: "heil" }), "papier"),
      glow(kit.merge(...honey(kit, flask)), "leuchten-glut", 0.12), kit.mesh(kit.merge(band, knot, ...ends), "samt"), kit.pivot("bluete", [0, 0, 0], glow(hang(petals), "leuchten-flamme", 0.09), glow(hang(heart), "leuchten-erde", 0.05)),
    );
  },
});
