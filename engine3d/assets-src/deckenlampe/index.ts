// Deckenlampe über dem Pult: dunkler Emailschirm am Querträger, Fassung mit Kühlrippen, Birne im Drahtkäfig. Ursprung am Boden
// unter der Birne.
import type { Object3D } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { cast, nuts } from "../kit/fittings.ts";
import { CROSS_WIDTH, GIRDER } from "../maschinenraum-huelle/layout.ts";
import { BULB, RIM } from "./layout.ts";

/** Unterkante des Querträgers. */
const BEAM = GIRDER.top;
/** Außenhaut des Schirms, von der Fassung zum Rand. */
const DOME: V2[] = [[0.046, 3.417], [0.078, 3.409], [0.128, 3.381], [0.175, 3.335], [0.208, 3.28], [RIM.r - 0.007, 3.246]];

function cage(kit: Kit): Object3D {
  const wire = 0.0042, low = BULB - 0.115, top = 3.255, hoop = (r: number, y: number) => kit.tube(kit.ring(r, 14, { axis: "y" }).map(([x, , z]): V3 => [x, y, z]), wire, { closed: true, radial: 4 });
  const rib = kit.tube([[0.074, top, 0], [0.086, BULB + 0.01, 0], [0.068, low + 0.03, 0], [0.014, low, 0]], wire, { bend: 0.03, bendSegments: 2, radial: 4 });
  const cap = kit.place(kit.lathe([[0, -0.006], [0.018, -0.006], [0.018, 0.004], [0, 0.007]], { segments: 10, bevel: 0 }), { at: [0, low, 0] });
  return kit.mesh(kit.merge(...Array.from({ length: 6 }, (_, i) => kit.place(rib, { rotate: [0, i * 60, 0] })), hoop(0.074, top), hoop(0.084, BULB - 0.012), cap), "gusseisen", { castShadow: false });
}

function shade(kit: Kit): Object3D[] {
  const skin = kit.curve(DOME, 2), rim: V2[] = [[RIM.r - 0.001, RIM.y + 0.009], [RIM.r, RIM.y + 0.004], [RIM.r - 0.003, RIM.y], [RIM.r - 0.012, RIM.y + 0.004]];
  const outer = kit.lathe([...skin, ...rim], { segments: 28, bevel: 0, crease: 50 });
  // Email: dunkel bis auf den gebördelten Rand und wenige Stoßstellen darüber
  const chips = ([x, y, z]: V3) => Math.max(0, kit.noise(x * 11 + 4, y * 11, z * 11) * 3.4 - 2.05) * Math.max(0, 1 - (y - RIM.y) * 9);
  kit.paint(outer, { tone: -0.25 });
  kit.paint(outer, { wear: 1, where: (p) => (Math.hypot(p[0], p[2]) > RIM.r - 0.0075 ? 0.55 + kit.noise(p[0] * 14, p[1] * 14, p[2] * 14) * 0.5 : chips(p)) });
  outer.userData.painted = true;
  // Innen weiß emailliert: Es fängt das Licht der Birne, deshalb schwach leuchtend statt auf ein Raumlicht angewiesen
  const inside = kit.mesh(kit.lathe([[RIM.r - 0.0115, RIM.y + 0.0045], ...kit.curve(DOME.map(([r, y]): V2 => [r - 0.005, y - 0.005]), 1).reverse(), [0, 3.41]], { segments: 28, bevel: 0, crease: 50 }), "leuchten-gold", { castShadow: false });
  inside.userData.glow = 0.95;
  return [kit.mesh(outer, "gusseisen"), inside];
}

export default defineAsset({
  id: "deckenlampe",
  budget: { triangles: 4000, size: [2 * RIM.r, BEAM - BULB + 0.158, 2 * RIM.r], tolerance: 0.02 },
  build(kit): Object3D {
    kit.ambient({ distance: 0.12, growth: 0.03, ground: false, wall: false });
    const fins = [3.45, 3.48, 3.51].flatMap((y): V2[] => [[0.038, y - 0.008], [0.054, y - 0.003], [0.054, y + 0.003], [0.038, y + 0.008]]);
    const holder = kit.lathe([[0, 3.405], [0.052, 3.405], [0.052, 3.426], [0.038, 3.434], ...fins, [0.036, 3.528], [0.022, 3.552], [0, 3.552]], { segments: 15, bevel: 0, crease: 35 });
    const bulb = kit.mesh(kit.lathe([[0, BULB - 0.055], [0.024, BULB - 0.049], [0.045, BULB - 0.026], [0.052, BULB], [0.045, BULB + 0.028], [0.026, BULB + 0.056], [0.019, BULB + 0.085], [0, BULB + 0.085]], { segments: 18, bevel: 0 }), "leuchten-mond", { castShadow: false });
    bulb.userData.glow = 1.5;
    // Klemmplatte am Unterflansch, zwei Haken greifen um dessen Kanten
    const edge = CROSS_WIDTH / 2 + 0.013, block = (w: number, h: number, d: number, at: V3) => kit.place(kit.bevelBox(w, h, d, { bevel: 0.003, segments: 1, rim: 0 }), { at });
    const clamp = kit.merge(block(2 * edge + 0.02, 0.014, 0.1, [0, BEAM - 0.009, 0]), ...[-1, 1].map((s) => block(0.018, 0.05, 0.06, [s * edge, BEAM + 0.012, 0])),
      kit.place(kit.lathe([[0, -0.034], [0.016, -0.034], [0.034, -0.014], [0.034, 0], [0, 0]], { segments: 14, bevel: 0 }), { at: [0, BEAM - 0.015, 0] }));
    const bolts = nuts([-1, 1].flatMap((i) => [-1, 1].map((j): V3 => [i * 0.055, BEAM - 0.015, j * 0.03])), 0.012, [0, -1, 0]);
    // Zuleitung windet sich um das Pendelrohr und verschwindet in der Fassung
    const feed = kit.tube(Array.from({ length: 29 }, (_, i): V3 => { const t = i / 28, a = t * Math.PI * 7; return [Math.cos(a) * 0.0165, 3.545 + t * (BEAM - 3.585), Math.sin(a) * 0.0165]; }), 0.0055, { radial: 4 });
    return kit.group(
      ...shade(kit), cage(kit), bulb,
      kit.mesh(cast(kit.merge(clamp, kit.tube([[0, 3.53, 0], [0, BEAM - 0.03, 0]], 0.0105, { radial: 10 })), { wear: 0.5 }), "gusseisen"),
      kit.mesh(kit.merge(holder, kit.lathe([[0, BULB + 0.06], [0.026, BULB + 0.06], [0.028, 3.406], [0, 3.406]], { segments: 14, bevel: 0 }), bolts), "messing"),
      kit.mesh(feed, "gummi", { castShadow: false }),
      // Unter dem Rand: Der Schirm wirft seinen Schatten an die Decke
      kit.marker("light", "deckenlampe", [0, BULB - 0.02, 0], [0, -1, 0]),
    );
  },
});
