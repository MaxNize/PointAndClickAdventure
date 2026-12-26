// Honors Blei (K1-R02): flache Zinnschale mit Bleistücken. Je Stand des Versuchs ein Teil: trübes Klärwasser, der verklebte Klumpen,
// am Ende blankes Zinn. Ursprung: Mitte der Standfläche auf dem Tisch.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const nugget = (kit: Kit, [x, y, z]: V3, [w, h, d]: V3, seed: number): BufferGeometry => kit.place(kit.deform(kit.refine(kit.bevelBox(w, h, d, { bevel: h * 0.35, segments: 2, rim: 0 }), 0.012), (p) => { p.multiplyScalar(0.8 + 0.42 * kit.noise(p.x * 34 + seed, p.y * 34, p.z * 34)); }), { at: [x, y, z], rotate: [seed * 7, seed * 57, seed * 5] });

export default defineAsset({
  id: "r02-schale",
  budget: { triangles: 12000, size: [0.3, 0.16, 0.25], tolerance: 0.04 },
  build(kit) {
    kit.ambient({ distance: 0.06, wall: false, ground: true });
    const dish = kit.place(kit.lathe([[0, 0], [0.08, 0], [0.084, 0.004], [0.11, 0.024], [0.125, 0.044], [0.143, 0.05], [0.145, 0.053], [0.142, 0.055], [0.122, 0.05], [0.105, 0.028], [0.078, 0.008], [0, 0.007]], { segments: 56, bevel: 0.0008 }), { scale: [1, 1, 0.84] });
    const lead = [nugget(kit, [-0.035, 0.03, 0.01], [0.07, 0.042, 0.05], 1), nugget(kit, [0.038, 0.028, 0.022], [0.055, 0.036, 0.045], 4), nugget(kit, [0.012, 0.027, -0.038], [0.05, 0.034, 0.04], 7)].map((g) => kit.paint(g, { tone: -0.4, dirt: 0.35, wear: 0.2 }));
    const water = kit.paint(kit.place(kit.deform(kit.lathe([[0, 0.043], [0.06, 0.043], [0.118, 0.0435], [0.121, 0.042], [0, 0.035]], { segments: 40, bevel: 0 }), (p) => { p.y += 0.0012 * (kit.noise(p.x * 50, 1, p.z * 50) - 0.5); }), { scale: [1, 1, 0.84] }), { tone: 0.15, dirt: 0.7, where: ([x, , z]) => 0.45 + 0.55 * kit.noise(x * 26, 2, z * 26) });
    const clot = kit.merge([[0, 0.066, 0, 0.095, 0.07, 0.085, 2], [-0.045, 0.05, 0.024, 0.06, 0.042, 0.05, 5], [0.05, 0.05, -0.014, 0.055, 0.04, 0.05, 9]].map(([x, y, z, w, h, d, s]) => nugget(kit, [x!, y!, z!], [w!, h!, d!], s!))), glue = kit.place(kit.deform(kit.lathe([[0, 0.05], [0.05, 0.046], [0.076, 0.0415], [0.09, 0.0385], [0, 0.034]], { segments: 44, bevel: 0 }), (p) => { const a = Math.atan2(p.z, p.x), k = 1 + 0.3 * (kit.noise(Math.cos(a) * 1.6, Math.sin(a) * 1.6, 5) - 0.5); p.x *= k; p.z *= k * 0.84; }), {});
    // Trüb: Das Klärwasser leuchtet nicht mehr, es ist milchig und steht hoch in der Schale, darin Flocken und Späne, die absinken
    const random = kit.rng("flocken"), flakes = Array.from({ length: 34 }, () => { const a = random() * 2 * Math.PI, q = 0.02 + 0.082 * Math.sqrt(random()), r = 0.0018 + 0.0042 * random() ** 2; return kit.place(kit.deform(kit.lathe([[0, 0.0012], [r, 0], [0, -0.0012]], { segments: 7, bevel: 0 }), (p) => { p.x *= 1 + random() * 0.6; }), { at: [Math.cos(a) * q, 0.0372, Math.sin(a) * q * 0.84], rotate: [0, random() * 180, 0] }); });
    // Zinn als gegossenes Stück mit Eingusszapfen, blank und hell
    const tin = [kit.place(kit.extrude([[-0.075, -0.032], [0.075, -0.032], [0.066, 0.032], [-0.066, 0.032]], { depth: 0.036, bevel: 0.006, segments: 3, rim: 0 }), { at: [0, 0.074, 0.006], rotate: [-90, 24, 0] }), kit.place(kit.extrude([[-0.075, -0.032], [0.075, -0.032], [0.066, 0.032], [-0.066, 0.032]], { depth: 0.036, bevel: 0.006, segments: 3, rim: 0 }), { at: [0.008, 0.106, -0.004], rotate: [-90, -12, 0], scale: 0.86 })].map((g) => kit.paint(cast(g, { wear: 0.9, dirt: 0 }), { wear: 0.95, tone: 0.6 }));
    return kit.group(
      kit.part("r02-schale", kit.mesh(cast(dish, { wear: 0.6, dirt: 0.35, tone: -0.3 }), "eisen-matt"), kit.mesh(kit.merge(lead), "gusseisen")),
      kit.part("r02-trueb", kit.mesh(water, "papier", { castShadow: false }), kit.mesh(kit.paint(kit.place(kit.merge(flakes), { at: [0, 0.007, 0] }), { tone: -0.9, dirt: 0.5 }), "gusseisen", { castShadow: false })),
      kit.part("r02-klumpen", kit.mesh(kit.paint(clot, { tone: -0.9, dirt: 0.6, wear: 0.15 }), "gusseisen"), kit.mesh(kit.paint(glue, { tone: -0.5, dirt: 0.35 }), "wachs")), kit.part("r02-zinn", kit.mesh(kit.merge(tin), "eisen-matt")),
      kit.hotspot("hotspot-blei", kit.place(kit.bevelBox(0.3, 0.09, 0.25, { bevel: 0 }), { at: [0, 0.045, 0] })),
    );
  },
});
