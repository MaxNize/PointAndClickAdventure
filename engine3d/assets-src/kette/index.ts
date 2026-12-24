// Kette mit Lasthaken, hängt vorn rechts von der Decke. Ursprung auf dem Boden unter der Aufhängung.
// Für die Physik: `part:kette-glieder` ist ein InstancedMesh, Glied 0 hängt an der Öse, das letzte trägt `pivot:haken`.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset, type Kit, type Placement, type V2, type V3 } from "../kit/index.ts";
import { cast } from "../siegelpresse/parts.ts";
import { bolts } from "../wandzahnrad/mount.ts";
import { CHAIN, EYE_Y, HOOK_SCALE, HOOK_Y } from "./layout.ts";

/** Glieder einzeln verdreht und einen Hauch versetzt: Eine Kette hängt nie ganz gerade. */
function places(kit: Kit): Placement[] {
  const random = kit.rng("glieder");
  return Array.from({ length: CHAIN.links }, (_, i): Placement => ({ at: [0, EYE_Y - CHAIN.pitch * (i + 0.5), 0], rotate: [(random() - 0.5) * 3, (i % 2 ? 0 : 90) + (random() - 0.5) * 16, (random() - 0.5) * 3] }));
}

function ceiling(kit: Kit): Object3D[] {
  const plate = kit.place(kit.bevelBox(0.17, 0.016, 0.13, { bevel: 0.004, rim: 0 }), { at: [0, 4.391, 0] });
  const eye = kit.tube([[-0.034, 4.388, 0], [-0.034, 4.36, 0], [-0.026, 4.334, 0], [0, 4.322, 0], [0.026, 4.334, 0], [0.034, 4.36, 0], [0.034, 4.388, 0]], 0.0095, { radial: 8 });
  return [
    kit.mesh(cast(kit, plate, { wear: 0.5 }), "gusseisen", { fade: true }), kit.mesh(kit.paint(eye, { wear: 0.8, where: ([, y]) => (y < 4.34 ? 1 : 0.2) }), "nietenstahl", { fade: true }),
    kit.mesh(bolts(kit, [[-0.062, 4.384, -0.042], [0.062, 4.384, -0.042], [-0.062, 4.384, 0.042], [0.062, 4.384, 0.042]], 0.011, [0, -1, 0]), "nietenstahl", { fade: true }),
  ];
}

/** Geschmiedeter Haken: dick im Bogen, spitz am Ende, der Rücken leicht abgeflacht. */
function hook(kit: Kit): BufferGeometry {
  const path: V3[] = kit.curve([[0, -0.078], [0.002, -0.098], [0.024, -0.122], [0.046, -0.158], [0.04, -0.2], [0.006, -0.226], [-0.036, -0.22], [-0.062, -0.188], [-0.066, -0.158], [-0.074, -0.142]] as V2[], 5).map(([x, y]): V3 => [x, y, 0]);
  const g = kit.tube(path, 0, { profile: [[-0.0155, -0.013], [-0.006, -0.019], [0.006, -0.019], [0.0155, -0.013], [0.0175, 0], [0.0125, 0.014], [0, 0.0185], [-0.0125, 0.014], [-0.0175, 0]], normal: [1, 0, 0], taper: (t) => (0.74 + 0.5 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) - 1.35 * Math.max(0, t - 0.6)) * (t > 0.93 ? Math.sqrt(Math.max(0.03, 1 - ((t - 0.93) / 0.071) ** 2)) : 1) });
  // Blank, wo die Last hängt
  return kit.paint(kit.paintWear(g, { amount: 0.35 }), { wear: 1, where: ([x, y]) => Math.max(0, 1 - Math.hypot(x + 0.008, y + 0.196) / 0.045) });
}

/** Wirbel, Haken und Sicherungsklappe mit Feder. Ursprung: dort, wo das letzte Glied anfasst. */
function tackle(kit: Kit): Object3D {
  const bow = kit.tube(kit.curve([[-0.021, -0.034], [-0.021, -0.012], [-0.0145, 0.003], [0, 0.0095], [0.0145, 0.003], [0.021, -0.012], [0.021, -0.034]], 2).map(([x, y]): V3 => [x, y, 0]), 0.0075, { radial: 8 });
  const body = kit.lathe([[0, -0.054], [0.02, -0.054], [0.028, -0.048], [0.03, -0.036], [0.022, -0.028], [0, -0.028]], { segments: 18, bevel: 0 }), collar = kit.lathe([[0, -0.084], [0.016, -0.084], [0.019, -0.079], [0.019, -0.063], [0.0145, -0.059], [0.0145, -0.05], [0, -0.05]], { segments: 14, bevel: 0 });
  // Klappe: Blech mit umgebogenen Wangen, liegt innen an der Spitze an
  const from: V2 = [0.026, -0.128], to: V2 = [-0.0645, -0.153], l = Math.hypot(to[0] - from[0], to[1] - from[1]), deg = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
  const latch = kit.merge(kit.place(kit.bevelBox(l, 0.0035, 0.021, { bevel: 0.001, rim: 0 }), { at: [l / 2, 0, 0] }), ...[-1, 1].map((s) => kit.place(kit.extrude([[-0.012, -0.014], [0.014, -0.014], [l * 0.5, 0], [l * 0.5, 0.0035], [0, 0.0035], [-0.012, -0.002]], { depth: 0.0025, bevel: 0 }), { at: [0, 0, s * 0.0195 - 0.00125] })));
  const coil = kit.place(kit.spring({ radius: 0.0062, height: 0.026, turns: 4, wire: 0.0015, radial: 4 }), { at: [from[0], from[1] - 0.006, -0.013], rotate: [90, 0, 0] });
  const g = kit.pivot("haken", [0, HOOK_Y, 0],
    kit.mesh(kit.paint(kit.merge(bow, body, collar), { wear: 0.45 }), "nietenstahl", { fade: true }),
    kit.mesh(hook(kit), "nietenstahl", { fade: true }),
    kit.pivot("haken-sicherung", [from[0], from[1], 0], kit.mesh(kit.paint(kit.place(latch, { rotate: [0, 0, deg] }), { wear: 0.6 }), "messing", { fade: true })),
    kit.mesh(kit.merge(kit.paint(coil, { wear: 0.8 }), ...[-1, 1].map((s) => bolts(kit, [[from[0], from[1] - 0.006, s * 0.0215]], 0.0068, [0, 0, s]))), "stahl-blank", { fade: true }),
    kit.marker("anchor", "haken-maul", [-0.008, -0.2, 0], [0, 1, 0]),
  );
  g.scale.setScalar(HOOK_SCALE);
  return g;
}

export default defineAsset({
  id: "kette",
  budget: { triangles: 6000, size: [0.19, 1.85, 0.13] },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.08, ground: false, wall: false });
    const { link } = kit.chainLinks({ path: [[0, 0, 0], [0, 1, 0]], length: CHAIN.length, width: CHAIN.width, wire: CHAIN.wire });
    // Innen an den Bögen reiben die Glieder aneinander, außen sitzt Rost
    kit.paint(link, { wear: 0.9, where: ([, y]) => Math.max(0, (Math.abs(y) - CHAIN.length * 0.3) / (CHAIN.length * 0.2)) }); kit.paint(link, { dirt: 0.45, where: ([x]) => (Math.abs(x) > CHAIN.width * 0.42 ? 0.8 : 0.2) });
    link.userData.painted = true;
    return kit.group(...ceiling(kit), kit.part("kette-glieder", kit.instances(link, "nietenstahl", places(kit), { fade: true })), tackle(kit), kit.marker("anchor", "kette-oben", [0, EYE_Y, 0], [0, -1, 0]));
  },
});
