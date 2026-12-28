// Gegenstand „Nasser Brief“ (K1-R07): Umschlag, der im Regen lag. Er ist gewellt und fleckig, im roten Siegel steckt ein Zweig Thymian. Klappe und
// Siegel zeigen nach +Z, die Anschrift nach −Z: „Nur für dich. Eilt.“ wörtlich aus item.json, darunter ist der Name zerlaufen.
// Er steht aufrecht wie der Leihzettel, so sieht man ihn im Fach und bei der Übergabe. Ursprung unten in der Mitte.
import type { BufferGeometry } from "three";
import { nothing, sprig, sprigMeshes } from "../heilkraut/sprig.ts";
import { feather } from "../kit/feather.ts";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const ADDRESS = "Nur für dich. Eilt.";
const WIDE = 0.19, HIGH = 0.12, HALF = WIDE / 2, DEEP = 0.0042, FRONT = DEEP / 2, SEAL: V2 = [0, 0.052];

/** Nasses Papier trocknet in Wellen, am Rand stärker als in der Mitte */
const wave = (p: { x: number; y: number; z: number }): void => {
  const rim = Math.min(1, Math.max(Math.abs(p.x) / HALF, Math.abs(p.y - HIGH / 2) / (HIGH / 2))) ** 3;
  p.z += (0.0012 + 0.0034 * rim) * Math.sin(p.x * 52 + 0.8) * Math.cos(p.y * 31) + 0.0022 * rim * Math.sin(p.y * 78 + p.x * 20);
  p.y += 0.0014 * rim * Math.sin(p.x * 64);
};

/** Umschlag mit drei geklebten Laschen und der Klappe darüber, ihre Spitze liegt unter dem Siegel */
function envelope(kit: Kit): BufferGeometry[] {
  const [sx, sy] = SEAL, body = kit.place(kit.bevelBox(WIDE, HIGH, DEEP, { bevel: 0.0011, segments: 1, rim: 0 }), { at: [0, HIGH / 2, 0] });
  const lap = (points: V2[], z: number, depth: number) => kit.place(kit.extrude(points, { depth, bevel: 0.0002, segments: 1, rim: 0 }), { at: [0, 0, z] }), e = 0.0015;
  const side = (s: 1 | -1): V2[] => { const o: V2[] = [[s * (HALF - e), e], [s * 0.012, sy - 0.001], [s * (HALF - e), HIGH - e]]; return s > 0 ? [...o].reverse() : o; };
  return [body, lap(side(1), FRONT - 0.0002, 0.0007), lap(side(-1), FRONT - 0.0002, 0.0007), lap([[-HALF + e, e], [HALF - e, e], [0.006, sy + 0.004], [-0.006, sy + 0.004]], FRONT + 0.0004, 0.0008), lap([[HALF - e, HIGH - e], [-HALF + e, HIGH - e], [sx - 0.008, sy - 0.008], [sx, sy - 0.0115], [sx + 0.008, sy - 0.008]], FRONT + 0.0012, 0.0011)];
}

/** Wasserränder: hell in der Mitte, dunkler Saum */
const STAINS: readonly (readonly [number, number, number])[] = [[-0.058, 0.03, 0.026], [0.066, 0.094, 0.031], [0.05, 0.015, 0.018], [-0.075, 0.108, 0.017]];
const stained = (kit: Kit, g: BufferGeometry): BufferGeometry => {
  const away = (x: number, y: number) => Math.min(...STAINS.map(([a, b, r]) => (Math.hypot(x - a, y - b) - r - 0.005 * kit.noise(x * 60, y * 60, r * 90)) / 0.0035));
  kit.paint(g, { tone: 0.75, dirt: 0.05 });
  kit.paint(g, { tone: -0.15, dirt: 0.3, where: ([x, y]) => (away(x, y) < 0 ? 0.75 : 0) });
  kit.paint(g, { tone: -0.6, dirt: 0.75, where: ([x, y]) => 0.85 * Math.exp(-(away(x, y) ** 2)) });
  g.userData.painted = true;
  return g;
};

/** Siegel mit unrundem Wulst und dem Ring des Stempels */
function seal(kit: Kit): BufferGeometry {
  const disc = kit.deform(kit.lathe([[0, 0], [0.0195, 0], [0.0205, 0.002], [0.0185, 0.0046], [0.0158, 0.0052], [0.0144, 0.0043], [0.0102, 0.0043], [0.0097, 0.0049], [0.009, 0.0049], [0.0085, 0.0043], [0, 0.0046]], { segments: 52, bevel: 0, crease: 60 }), (p) => { const a = Math.atan2(p.z, p.x), r = Math.hypot(p.x, p.z), k = r > 0.0145 ? 1 + 0.06 * Math.sin(a * 2 + 0.6) + 0.045 * Math.sin(a * 5 + 1) : 1; p.x *= k; p.z *= k; });
  return kit.place(disc, { at: [SEAL[0], SEAL[1], FRONT + 0.0018], rotate: [90, 0, 0] });
}

/** Der Name: Die Tinte ist zu Flecken verlaufen und nach unten geronnen, dazwischen stehen nur Reste der Züge. Kein Buchstabe ist zu lesen. */
function washes(kit: Kit): BufferGeometry[] {
  const random = kit.rng("lachen"), flat = (g: BufferGeometry, z: number) => kit.place(g, { at: [0, 0, z], scale: [1, 1, 0.03] });
  return Array.from({ length: 12 }, (_, i) => {
    const x = -0.05 + i * 0.0091, y = 0.05 + 0.009 * random(), r = 0.0045 + 0.0075 * random(), k = 5 * random();
    const pool = kit.place(kit.deform(kit.lathe([[0, 0], [r, 0], [r * 0.9, 0.004], [0, 0.004]], { segments: 26, bevel: 0 }), (p) => { const a = Math.atan2(p.z, p.x), q = 1 + 0.16 * Math.sin(a * 3 + k) + 0.1 * Math.sin(a * 5 - k); p.x *= q * 1.1; p.z *= q; }), { at: [x, y, 0], rotate: [90, 0, 0] });
    const long = 0.008 + 0.032 * random() ** 2, run = kit.tube(Array.from({ length: 8 }, (_, n): V3 => [x + 0.0012 * Math.sin(n * 0.9 + i), y - (n / 7) * long, 0]), 0.0011 + 0.001 * random(), { radial: 6, bend: 0, taper: (t) => 1.3 - 0.9 * t + 0.4 * Math.exp(-(((t - 0.95) / 0.1) ** 2)) });
    return random() < 0.45 ? [flat(pool, 0)] : [flat(pool, 0), flat(run, 0.00002)];
  }).flat();
}
function washed(kit: Kit): BufferGeometry[] {
  const random = kit.rng("name");
  return Array.from({ length: 8 }, (_, i) => {
    const x = -0.047 + i * 0.0122 + 0.003 * random(), y = 0.049 + 0.004 * random(), high = 0.004 + 0.015 * random(), loop: V3[] = [[x, y, 0], [x + 0.0035, y + high, 0], [x + 0.0012, y + high * 1.1, 0], [x + 0.002, y + high * 0.35, 0], [x + 0.0055, y, 0]];
    return kit.place(kit.tube(kit.curve(loop.map(([a, b]): V2 => [a, b]), 5).map(([a, b]): V3 => [a, b, 0]), 0.0007, { radial: 5, bend: 0, taper: (t) => 0.35 + 0.8 * Math.sin(Math.PI * t) }), { at: [0, 0, 0.0002], scale: [1, 1, 0.12] });
  });
}

export default defineAsset({
  id: "brief-kranke-mutter",
  budget: { triangles: 34000, size: [0.19, 0.12, 0.022], tolerance: 0.014 },
  build(kit) {
    kit.ambient({ distance: 0.02, dirt: 0, ground: false, wall: false });
    const paper = stained(kit, kit.merge(...envelope(kit).map((g) => kit.refine(g, 0.0085)))), behind = (g: BufferGeometry) => kit.place(g, { at: [0, 0, -FRONT - 0.00015], rotate: [0, 180, 0] }), flat = { castShadow: false };
    const hand = feather(kit, ADDRESS, [0, 0.083], { size: 0.0093, wide: 0.00085, seed: "mutter", align: "center", narrow: 0.95 }).map(behind);
    const name = kit.mesh(kit.deform(kit.merge(...washed(kit).map(behind)), wave), "tafel", flat), wash = kit.mesh(kit.paint(kit.deform(kit.merge(...washes(kit).map(behind)), wave), { tone: -0.85, dirt: 0.6 }), "papier", flat), twig = nothing(), z = FRONT + 0.0076;
    wash.geometry.userData.painted = true;
    sprig(kit, [[-0.03, 0.036, z - 0.003], [-0.008, 0.0475, z], [0.012, 0.0585, z + 0.001], [0.046, 0.083, z + 0.002]], { seed: "siegelzweig", pairs: 13, leaf: 0.0155, stem: 0.0015, bare: 0.1, bloom: 7 }, twig);
    // Ein zweiter Tropfen Wachs hält den Stiel
    const drop = kit.place(kit.lathe([[0, 0], [0.0058, 0], [0.005, 0.0016], [0.0028, 0.0028], [0, 0.0031]], { segments: 22, bevel: 0, crease: 70 }), { at: [-0.002, 0.051, FRONT + 0.0062], rotate: [90, 0, 0] });
    return kit.group(
      finer(kit, "umschlag", 2.4, kit.mesh(kit.deform(paper, wave), "papier")), kit.mesh(kit.merge(seal(kit), drop), "wachs"),
      kit.pivot("schrift", [0, 0, 0], kit.mesh(kit.deform(kit.merge(...hand), wave), "tafel", flat), name, wash), kit.pivot("zweig", [0, 0, 0], ...sprigMeshes(kit, twig)),
    );
  },
});
