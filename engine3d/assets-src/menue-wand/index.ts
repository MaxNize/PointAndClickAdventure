// Szene hinter dem Hauptmenü (Entwurf „Wand“): Steinwand mit dem vergoldeten Namen, davor ein langer Tisch mit einer Sanduhr. Die
// vordere Tischkante liegt im Bild genau auf der Lichtlinie. Ursprung: Mitte der Wand am Boden.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { carved } from "./carved.ts";
import { GLASS, PLATE, TABLE, WALL } from "./plan.ts";

/** Tischplatte aus drei Bohlen, vorn eine schwere Kante, darunter die Zarge */
function table(kit: Kit): Object3D[] {
  const { top, depth, width, thick } = TABLE, plank = depth / 3, rng = kit.rng("menue-tisch");
  const boards = [0, 1, 2].map((i) => kit.place(kit.bevelBox(width, thick, plank - 0.003, { bevel: 0.004 }), { at: [0, top - thick / 2 - rng() * 0.0015, plank * (i + 0.5)] }));
  const apron = kit.place(kit.bevelBox(width, 0.5, 0.03, { bevel: 0.003 }), { at: [0, top - thick - 0.25, depth - 0.05] });
  return [...boards.map((b) => kit.mesh(b, "holz-dunkel")), kit.mesh(apron, "holz-dunkel")];
}
/** Sanduhr: zwei Glaskolben zwischen Messingscheiben, drei gedrechselte Säulen. Der Sand steht still. */
function hourglass(kit: Kit): Object3D {
  const h = GLASS.half, bulb: V2[] = [[0.004, 0], [0.007, 0.008], [0.022, 0.026], [0.034, 0.05], [0.037, 0.068], [0.033, h - 0.016], [0.03, h - 0.012]];
  const wall: V2[] = [...[...bulb].reverse().map(([r, y]): V2 => [r, h - y]), ...bulb.slice(1).map(([r, y]): V2 => [r, h + y])];
  const plate = (y: number) => kit.place(kit.lathe([[0, 0], [0.047, 0], [0.05, 0.003], [0.05, 0.007], [0.045, 0.011], [0, 0.012]], { segments: 48 }), { at: [0, y, 0] });
  const post = (i: number) => { const a = (i / 3) * Math.PI * 2 + 0.5; return kit.place(kit.lathe([[0.003, 0.01], [0.0045, 0.02], [0.0028, 0.05], [0.0036, h * 0.7], [0.0052, h], [0.0036, h * 1.3], [0.0028, 2 * h - 0.05], [0.0045, 2 * h - 0.02], [0.003, 2 * h - 0.01]], { segments: 14 }), { at: [Math.cos(a) * 0.041, 0, Math.sin(a) * 0.041] }); };
  const heap = kit.lathe([[0, 0.013], [0.029, 0.013], [0.0315, 0.017], [0.034, 0.028], [0.02, 0.041], [0, 0.052]], { segments: 32 });
  const rest = kit.lathe([[0, h + 0.004], [0.0045, h + 0.006], [0.02, h + 0.0255], [0.0295, h + 0.043], [0.012, h + 0.038], [0, h + 0.032]], { segments: 32 });
  return kit.group(kit.mesh(kit.merge(plate(0), plate(2 * h - 0.012), post(0), post(1), post(2)), "messing"), kit.mesh(kit.merge(heap, rest), "papier"), kit.mesh(kit.lathe(wall, { segments: 40, bevel: 0 }), "glas", { castShadow: false }));
}

/** Rahmen der Tafel aus vier Steinleisten mit schräger Kante */
function frame(kit: Kit): Object3D {
  const { half, low, high, frame: f, deep } = PLATE, long = 2 * (half + f), tall = high - low, bar = (w: number, h: number, x: number, y: number) => kit.place(kit.bevelBox(w, h, deep, { bevel: 0.009 }), { at: [x, y, deep / 2 - 0.004] });
  return kit.mesh(kit.merge(bar(long, f, 0, low - f / 2), bar(long, f, 0, high + f / 2), bar(f, tall, -half - f / 2, (low + high) / 2), bar(f, tall, half + f / 2, (low + high) / 2)), "messing");
}
/** Eine Stufe des Goldes, `glow` stellt die Lampe */
function shade(kit: Kit, geometry: BufferGeometry, i: number): Object3D {
  const mesh = kit.mesh(geometry, "leuchten-gold", { castShadow: false });
  mesh.userData.glow = 0;
  return kit.pivot(`gold-${i}`, [0, 0, 0], mesh);
}

export default defineAsset({
  id: "menue-wand",
  budget: { triangles: 40000, size: [WALL.width, WALL.high - WALL.low, TABLE.depth + 0.02], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.03, ground: false, wall: false });
    const { wall, slate, gold } = carved(), glass = hourglass(kit);
    glass.position.set(GLASS.x, TABLE.top, GLASS.z);
    return kit.group(kit.mesh(wall, "stein"), kit.mesh(slate, "tafel"), frame(kit), ...gold.map((g, i) => shade(kit, g, i)), ...table(kit), glass);
  },
});
