// Der Weg zurück: ein niedriger Bogen in der Querwand links, davor eine ausgetretene Schwelle, dahinter ist es dunkel. Der Boden der Hülle liegt
// hier geschlossen auf Höhe 0, deshalb führen keine Stufen hinab. Raumfest, Ursprung = Ecke hinten links wie in base.json.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { Masonry } from "../platz-ring/masonry.ts";
import { WALL } from "../wachgang-huelle/plan.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { GATE, gate, STEP, tread } from "./gate.ts";

const rise = (v: number) => Math.max(0, Math.min(1, v));
/** Schwarzer Raum hinter dem Bogen, etwas weiter als die Öffnung, dazu eine dichte Haut hinter den Fugen. Gemalt, also ohne Licht. */
function dark(kit: Kit): BufferGeometry[] {
  const back = GATE.face - GATE.deep, near = back - 0.005, far = back - 1.1, [z0, z1] = [GATE.mid - GATE.half - 0.12, GATE.mid + GATE.half + 0.12], high = 2.62, deep = near - far, wide = z1 - z0, mid = (near + far) / 2;
  const wall = (from: number, to: number, low: number, top: number) => kit.place(plate(kit, to - from, top - low), { at: [near, (low + top) / 2, (from + to) / 2], rotate: [0, 90, 0] });
  return [
    kit.place(plate(kit, wide, high), { at: [far, high / 2, GATE.mid], rotate: [0, 90, 0] }), kit.place(plate(kit, deep, wide), { at: [mid, 0.012, GATE.mid], rotate: [-90, 0, 0] }), kit.place(plate(kit, deep, wide), { at: [mid, high, GATE.mid], rotate: [90, 0, 0] }),
    kit.place(plate(kit, deep, high), { at: [mid, high / 2, z0] }), kit.place(plate(kit, deep, high), { at: [mid, high / 2, z1], rotate: [0, 180, 0] }),
    wall(GATE.from, z0, 0, WALL.top), wall(z0, GATE.to, high, WALL.top),
  ].map((g) => kit.paintColor(g, "#0b080a"));
}
/** Alter Stein wie in der Hülle: unten feucht, an der Laibung von Schultern blank */
function weather(kit: Kit, g: BufferGeometry): BufferGeometry {
  const { noise } = kit;
  g.userData.uv = "wall";
  kit.paint(g, { tone: -0.9, dirt: 0.2, where: ([x, y, z]) => rise(1.1 - y / (0.35 + 0.6 * noise(x, z * 1.4, 3))) * 0.8 });
  kit.paint(g, { tone: -0.8, dirt: 0.15, where: ([, y, z]) => rise((noise(z * 2.6, y * 0.5, 7) - 0.5) * 3.2) * rise((y - 1.2) / 2) });
  return kit.paint(g, { tone: 0.4, wear: 0.25, where: ([x, y, z]) => rise(1 - Math.abs(Math.abs(z - GATE.mid) - GATE.half) / 0.12) * rise(1 - Math.abs(y - 1.15) / 0.6) * rise((x - 0.3) / 0.15) });
}
function threshold(kit: Kit): BufferGeometry {
  const { front, back } = STEP, z0 = GATE.mid - GATE.half - 0.05, wide = 2 * GATE.half + 0.1, top = 0.8;
  const slab = cloth(30, 14, (u, v): V3 => { const z = z0 + wide * u, x = back + (front - back) * Math.min(1, v / top), low = Math.max(0, (v - top) / (1 - top)); return [x + 0.004 * low, tread(x, z) * (1 - low) + 0.004 * (kit.noise(x * 14, z * 14, 5) - 0.5) * (1 - low), z]; }, 0);
  kit.paint(slab, { tone: -0.3, dirt: 0.15 });
  return kit.paint(slab, { tone: 0.45, wear: 0.35, where: ([x, , z]) => Math.exp(-(((z - GATE.mid) / 0.3) ** 2)) * rise((x - 0.25) / 0.2) });
}

export default defineAsset({
  id: "wachgang-ausgang",
  budget: { triangles: 14000, size: [1.58, 5.61, 4.17], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const wall = new Masonry();
    gate(wall, kit.rng("ausgang"));
    return kit.group(
      kit.mesh(weather(kit, wall.done()), "putz"), kit.mesh(threshold(kit), "stein", { castShadow: false }), ...dark(kit).map((g) => kit.mesh(g, "bild", { castShadow: false })),
      kit.hotspot("hotspot-ausgang", kit.place(kit.bevelBox(0.24, 2.4, 2 * GATE.half, { bevel: 0 }), { at: [GATE.face, 1.2, GATE.mid] })),
    );
  },
});
