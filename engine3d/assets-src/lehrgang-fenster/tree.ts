// Der Baum vor dem Fenster des Lehrgangs. Ein Gerüst, je Jahreszeit eine Hülle, gezeichnet wird nur eine. Sein Stamm steht seitlich,
// die Äste greifen quer durch die obere Hälfte des Fensters, und ihr Schatten läuft den ganzen Gang entlang.
// Maße im Raster des Fensters: x nach draußen, z = 0 ist die Fenstermitte.
import type { Object3D, Vector3 } from "three";
import { bark, grow, leaves, type Skeleton, snowCaps, trunkAt } from "../kit/tree.ts";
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
const AUTUMN: Rgb[] = [[214, 92, 30], [240, 142, 44], [186, 62, 28], [250, 176, 72]];

export function tree(kit: Kit): Object3D[] {
  const frame = skeleton(kit), far = { castShadow: false };
  const glowing = leaves(kit, frame, { seed: "laub-hell", share: 0.72, per: 4, size: 0.085, spread: 0.15, tint: (random) => mix(AUTUMN[Math.floor(random() * 4)], [120, 40, 24], random() * 0.55) });
  // Dieselbe Krone im Gegenlicht: Sie wirft die Schatten, denn `bild` wirft keine. Am Abend bleibt nur sie.
  const dark = leaves(kit, frame, { seed: "laub-dunkel", share: 0.6, per: 3, size: 0.095, spread: 0.14, tint: () => [255, 40, 40], alpha: 200 });
  const snow = snowCaps(kit, frame, [236, 242, 252], [150, 168, 204]);
  return [
    kit.pivot("baum", [0, 0, 0], kit.mesh(kit.paint(bark(kit, frame), { tone: -0.6, dirt: 0.2 }), "holz-dunkel")),
    kit.part("laub-hell", kit.mesh(glowing, "bild", far)), kit.part("laub-dunkel", kit.mesh(dark, "holz-dunkel")), kit.part("schnee-baum", kit.mesh(snow, "bild", far)),
  ];
}
