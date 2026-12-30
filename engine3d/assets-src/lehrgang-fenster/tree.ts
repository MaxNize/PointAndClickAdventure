// Der Baum vor dem Fenster des Lehrgangs. Ein Gerüst, je Jahreszeit eine Hülle, gezeichnet wird nur eine. Sein Stamm steht seitlich,
// die Äste greifen quer durch die obere Hälfte des Fensters, und ihr Schatten läuft den ganzen Gang entlang.
// Maße im Raster des Fensters: x nach draußen, z = 0 ist die Fenstermitte.
import { type BufferGeometry, type Object3D, Vector3 } from "three";
import { bark, Foliage, grow, leaves, type Skeleton, snowCaps, trunkAt } from "../kit/tree.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Zwischen Scheibe und Kulisse: Weiter links in der Welt liegt der nächste Raum. */
const keep = (p: Vector3): Vector3 => { p.y = Math.min(4.7, p.y); p.x = Math.min(3.4, Math.max(0.45, p.x)); p.z = Math.min(2.6, Math.max(-1.75, p.z)); return p; };
export function skeleton(kit: Kit): Skeleton {
  const trunk = grow(kit, { foot: [1.75, -0.3, 0.72], dir: [-0.05, 1, 0.02], length: 4.3, radius: 0.13, depth: 3, seed: "baum-lehrgang", keep });
  // Zwei starke Äste, die das Fenster queren: Ohne sie griffe der Baum nur hinter der Mauer in die Höhe.
  const arm = (y: number, dir: [number, number, number], length: number, seed: string) => grow(kit, { foot: trunkAt(trunk, y), dir, length, radius: 0.07, depth: 2, seed, keep });
  return [trunk, arm(1.72, [-0.12, 0.42, -1], 2.3, "ast-tief"), arm(2.05, [-0.1, 0.6, 0.9], 1.9, "ast-rechts")].reduce((a, b) => ({ limbs: [...a.limbs, ...b.limbs], tips: [...a.tips, ...b.tips] }));
}
type Rgb = [number, number, number];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as Rgb;
/** Welkes Kupfer unter Silberlicht: Warm leuchten im Gang nur Lampen. */
const AUTUMN: Rgb[] = [[172, 104, 82], [204, 146, 108], [136, 78, 80], [220, 178, 138]];

/** Farben der Blüte: Blatt im Schatten und im Licht, Mitte, junges Laub. Kapitel 1 kühl unter Silber, Kapitel 2 Creme bis Ocker unter dem gelben Himmel. */
const SILVER = { dim: [172, 158, 206], lit: [252, 240, 250], heart: [214, 150, 176], young: [[112, 140, 120], [176, 198, 170]] } satisfies Bloom;
const CREAM = { dim: [204, 164, 104], lit: [255, 243, 212], heart: [198, 124, 58], young: [[126, 122, 66], [190, 182, 112]] } satisfies Bloom;
type Bloom = { dim: Rgb; lit: Rgb; heart: Rgb; young: [Rgb, Rgb] };

/** Blüten in Büscheln: fünf Blätter um eine Mitte, die meisten schauen zum Fenster. Dazwischen erstes, helles Laub. */
function blossom(kit: Kit, { limbs, tips }: Skeleton, colors: Bloom): BufferGeometry {
  const random = kit.rng("bluete"), out = new Foliage(true), off = (k: number) => (random() - 0.5) * 2 * k;
  const flower = (c: Vector3, r: number, lit: number) => {
    const face = new Vector3(-1, off(0.8), off(0.9)).normalize(), u = new Vector3().crossVectors(face, new Vector3(0, 1, 0.01)).normalize(), v = new Vector3().crossVectors(face, u), own = random() * 2;
    const at = (a: number, k: number, lift = 0) => c.clone().addScaledVector(u, Math.cos(a) * k * r).addScaledVector(v, Math.sin(a) * k * r).addScaledVector(face, lift * r);
    for (let i = 0; i < 5; i++) { const a = own + (i * 2 * Math.PI) / 5; out.face([at(a, 0.08), at(a - 0.5, 0.82, 0.2), at(a, 1.02, 0.28), at(a + 0.5, 0.82, 0.2)], mix(colors.dim, colors.lit, lit * (0.8 + 0.2 * random())), 0); }
    out.face([0, 1, 2, 3].map((i) => at(own + i * 1.571, 0.17, 0.12)), colors.heart, 0);
  };
  // Entlang der dünnen Zweige, nicht nur an den Enden: So zeichnen die Blüten den Baum nach.
  const twigs = limbs.filter((l) => l.depth < 3).flatMap(({ points, depth }) => points.slice(depth > 1 ? 2 : 1).flatMap((q, i, list) => { const before = list[i - 1] ?? q; return [q, [(q[0] + before[0]) / 2, (q[1] + before[1]) / 2, (q[2] + before[2]) / 2] as V3]; }));
  for (const [x, y, z] of [...twigs, ...tips.map((t) => t.at)]) {
    if (random() > 0.55) continue;
    for (let i = 0; i < 2; i++) flower(new Vector3(x + off(0.08), y + off(0.07), z + off(0.08)), 0.03 + random() * 0.018, random() ** 0.6);
    if (random() < 0.12) out.leaf([x, y, z], 0.05, random, mix(...colors.young, random()), 0);
  }
  return out.done();
}

export function tree(kit: Kit): Object3D[] {
  const frame = skeleton(kit), far = { castShadow: false };
  const glowing = leaves(kit, frame, { seed: "laub-hell", share: 0.72, per: 4, size: 0.085, spread: 0.15, tint: (random) => mix(AUTUMN[Math.floor(random() * 4)], [84, 62, 84], random() * 0.55) });
  // Dieselbe Krone im Gegenlicht: Sie wirft die Schatten, denn `bild` wirft keine. Am Abend bleibt nur sie.
  const dark = leaves(kit, frame, { seed: "laub-dunkel", share: 0.6, per: 3, size: 0.095, spread: 0.14, tint: () => [255, 40, 40], alpha: 200 });
  const last = leaves(kit, frame, { seed: "restlaub", share: 0.075, per: 1, size: 0.1, spread: 0.04, tint: (random) => mix(AUTUMN[Math.floor(random() * 3)], [80, 60, 80], 0.25 + random() * 0.4) });
  // Im Mondlicht: wenige Blätter silberblau, die meisten fast schwarz
  const night = leaves(kit, frame, { seed: "laub-hell", share: 0.8, per: 4, size: 0.09, spread: 0.16, tint: (random) => mix([26, 34, 72], [88, 110, 172], random() ** 3), inward: true });
  const shade = leaves(kit, frame, { seed: "bluete-dunkel", share: 0.3, per: 2, size: 0.06, spread: 0.07, tint: () => [255, 40, 40], alpha: 200 });
  const bloom = (palette: string, colors: Bloom) => kit.palette(palette, kit.mesh(blossom(kit, frame, colors), "bild", far));
  const snow = snowCaps(kit, frame, [236, 242, 252], [150, 168, 204]);
  return [
    kit.pivot("baum", [0, 0, 0], kit.mesh(kit.paint(bark(kit, frame), { tone: -0.6, dirt: 0.2 }), "holz-dunkel")),
    kit.part("laub-hell", kit.mesh(glowing, "bild", far)), kit.part("laub-dunkel", kit.mesh(dark, "holz-dunkel")), kit.part("restlaub", kit.mesh(last, "bild", far)),
    kit.part("laub-nacht", kit.mesh(night, "bild", far)), kit.part("bluete", bloom("albedo", SILVER), bloom("citrinitas", CREAM), kit.palette("nigredo")), kit.part("bluete-dunkel", kit.mesh(shade, "papier")), kit.part("schnee-baum", kit.mesh(snow, "bild", far)),
  ];
}
