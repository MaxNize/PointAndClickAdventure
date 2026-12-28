// Gegenstand „Mondtau“ (K1-R06): bauchiges Glas aus dem Materiallager mit Wachsdeckel. Unten steht eine kleine Lache, der Rest hängt als
// Tropfen an der Wand, denn er verfliegt. Zettel wörtlich aus item.json, Schauseite +Z. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { bottle, type Vessel } from "../kit/bottle.ts";
import { feather } from "../kit/feather.ts";
import { defineAsset } from "../kit/index.ts";
import { sheet, wrapAround } from "../kit/ink.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const NOTE = ["Verfliegt schnell.", "Spät hinein."] as const;
const LINE: V2[] = [[0.03, 0], [0.041, 0.002], [0.055, 0.014], [0.0625, 0.036], [0.0625, 0.058], [0.0555, 0.08], [0.041, 0.096], [0.0325, 0.104], [0.0315, 0.112], [0.0315, 0.12]];
const NECK = 0.0315, TOP = 0.126, LABEL = 0.047;

/** Tropfen an der Innenwand, unten schwerer als oben. Hinter dem Zettel bleiben sie weg. */
function dew(kit: Kit, { inner }: Vessel): BufferGeometry[] {
  const random = kit.rng("tau");
  return Array.from({ length: 74 }, (_, i) => {
    const a = i * 2.4 + random() * 0.5, y = 0.034 + 0.072 * ((i + random()) / 74), r = (0.0012 + 0.0026 * random() ** 2) * (1.25 - (y - 0.03) * 4), q = inner(y) - r * 0.35;
    if (Math.sin(a) > 0.55 && y < 0.072) return undefined;
    const drop = kit.lathe([[0, -r * 1.15], [r * 0.75, -r * 0.8], [r, -r * 0.1], [r * 0.62, r * 0.8], [0, r * 1.7]], { segments: 9, bevel: 0, crease: 80 });
    return kit.place(drop, { at: [Math.cos(a) * q, y, Math.sin(a) * q] });
  }).filter((g): g is BufferGeometry => !!g);
}

/** Über den Korken gegossen, mit Nasen über die Lippe und dem Abdruck eines Daumens */
function wax(kit: Kit): BufferGeometry {
  const cap = kit.deform(kit.refine(kit.lathe(kit.curve([[0, 0.143], [0.016, 0.1425], [0.029, 0.1395], [0.0365, 0.133], [0.0385, 0.126], [0.0375, 0.119], [0.0335, 0.1165]], 4), { segments: 48, bevel: 0, crease: 70 }), 0.006), (p) => {
    const a = Math.atan2(p.z, p.x), press = Math.exp(-(((p.x - 0.004) / 0.012) ** 2) - ((p.z - 0.002) / 0.015) ** 2);
    p.y += -0.0042 * press * (p.y > 0.135 ? 1 : 0) + 0.0012 * Math.sin(a * 3 + 1) * Math.min(1, Math.hypot(p.x, p.z) / 0.03);
  });
  const drips = [[0.3, 0.02], [1.25, 0.034], [1.9, 0.015], [2.75, 0.027], [3.6, 0.017], [4.4, 0.038], [5.5, 0.022]].map(([a, long], k) => kit.tube(Array.from({ length: 12 }, (_, i): V3 => {
    const t = i / 11, y = 0.127 - long! * t, on = y > 0.117 ? 0.0375 : Math.max(0.0335, 0.0335 + (y < 0.104 ? (0.104 - y) * 1.15 : 0)), bend = a! + 0.05 * Math.sin(t * 4 + k);
    return [Math.cos(bend) * on, y, Math.sin(bend) * on];
  }), 0.0032, { radial: 10, bend: 0, taper: (t) => 0.85 - 0.3 * Math.sin(Math.PI * t * 0.8) + 0.55 * Math.exp(-(((t - 0.93) / 0.09) ** 2)) }));
  return kit.merge(cap, ...drips);
}

export default defineAsset({
  id: "mondtau",
  budget: { triangles: 26000, size: [0.127, 0.143, 0.127], tolerance: 0.01 },
  build(kit) {
    kit.ambient({ distance: 0.03, dirt: 0, ground: false, wall: false });
    const jar = bottle(kit, { line: LINE, neck: NECK, top: TOP, level: 0.03 }), around = wrapAround(jar.outer(LABEL) + 0.0004), lay = (g: BufferGeometry) => kit.deform(g, (p) => { p.y += LABEL; around(p); });
    const paper = kit.paint(lay(sheet(0.083, 0.04, 0.0007, 18, 4)), { tone: 0.7, dirt: 0.1 });
    kit.paint(paper, { tone: -0.1, dirt: 0.6, where: ([x, y]) => Math.max(0, kit.noise(x * 60, y * 60, 3) - 0.45) + 0.7 * Math.max(0, (Math.abs(y - LABEL) - 0.016) / 0.004) });
    paper.userData.painted = true;
    const text = NOTE.flatMap((line, i) => feather(kit, line, [0, 0.0055 - i * 0.0142], { size: 0.0056, wide: 0.0005, seed: `tau-${i}`, align: "center", narrow: 0.86 }).map((g) => lay(kit.place(g, { at: [0, 0, 0.00085] }))));
    const pool = kit.mesh(jar.drink, "leuchten-eis"), drops = kit.mesh(kit.merge(...dew(kit, jar)), "leuchten-eis");
    pool.userData.glow = 0.5; drops.userData.glow = 0.75;
    return kit.group(
      kit.mesh(jar.glass, "glas"), pool, drops, kit.mesh(wax(kit), "wachs"), kit.mesh(paper, "papier"),
      kit.pivot("schrift", [0, 0, 0], kit.mesh(kit.merge(...text), "tafel", { castShadow: false })),
    );
  },
});
