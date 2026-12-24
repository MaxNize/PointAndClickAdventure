// Siegelschacht: Gussrahmen in der Wand, Klappe an Federscharnieren, darüber der Elektromagnet, der sie freigibt, innen
// das Siegel über einem Dorn. Zustände stehen in world3d/maschinenraum/pult.json, Maße in layout.ts.
import type { Object3D } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { coil, hexes, studs, worn } from "../kit/switchgear.ts";
import { seal } from "../siegel/seal.ts";
import { axle, facetStar, scallops } from "../siegelpresse/parts.ts";
import { BOLT, FLAP, FRAME, HOLE, SEAL_AT } from "./layout.ts";

const sides = [-1, 1] as const, midY = (FRAME.bottom + FRAME.top) / 2;
const box = (kit: Kit, w: number, h: number, d: number, at: V3, bevel = 0.003) => kit.place(kit.bevelBox(w, h, d, { bevel, segments: bevel > 0.005 ? 2 : 1, rim: 0 }), { at });
const shift = (points: V2[], x: number, y: number) => points.map(([u, v]): V2 => [u + x, v + y]);

/** Fenster über der Öffnung, darin sitzt der Magnet. Der Schiefer steht 34 mm vor, dahinter liegen Bleche und Nieten der Wand. */
const HEAD = { y: 1.09, w: 0.56, h: 0.36 } as const;

function frame(kit: Kit): Object3D[] {
  const h = FRAME.top - FRAME.bottom, hy = (HOLE.y0 + HOLE.y1) / 2;
  const holes = [shift(kit.rect(HOLE.w, HOLE.y1 - HOLE.y0, 0.02, 2), 0, hy - midY), shift(kit.rect(HEAD.w, HEAD.h, 0.03, 2), 0, HEAD.y - midY)];
  const casting = kit.extrude({ outline: kit.rect(FRAME.w, h, 0.03, 2), holes }, { depth: FRAME.depth, bevel: 0.009, segments: 1, rim: 0 });
  const plate = kit.place(kit.extrude(kit.rect(HEAD.w + 0.01, HEAD.h + 0.01, 0.03, 2), { depth: 0.032, bevel: 0 }), { at: [0, HEAD.y, 0.002] });
  const corners = sides.flatMap((a) => [FRAME.bottom + 0.032, 0.868, FRAME.top - 0.032].map((y): V3 => [a * 0.318, y, FRAME.depth - 0.001]));
  return [
    kit.mesh(worn(kit.place(casting, { at: [0, midY, 0] }), { wear: 0.8, tone: 0.08 }), "gusseisen"),
    kit.mesh(kit.paint(plate, { tone: -0.25 }), "tafel"),
    kit.mesh(hexes(corners, 0.014), "messing"),
  ];
}

/** Futter: Blechkasten in der Wand, zieht sich nach hinten zu. Hinten vernietet, unten eine Lederauflage. */
function lining(kit: Kit): Object3D[] {
  const w = HOLE.w / 2 + 0.004, k = 0.88, y0 = HOLE.y0 - 0.004, y1 = HOLE.y1 + 0.004, my = (y0 + y1) / 2, d = HOLE.deep, t = 0.012;
  const shrink = (g: ReturnType<Kit["bevelBox"]>) => kit.deform(g, (p) => { const f = 1 + (k - 1) * Math.min(1, Math.max(0, (0.02 - p.z) / d)); p.x *= f; p.y = my + (p.y - my) * f; });
  const wall = (bw: number, bh: number, x: number, y: number) => shrink(kit.place(kit.bevelBox(bw, bh, d + 0.02, { bevel: 0 }), { at: [x, y, 0.01 - d / 2 + 0.01] }));
  const back = kit.place(kit.bevelBox(w * 2 * k + 0.02, (y1 - y0) * k + 0.02, t, { bevel: 0 }), { at: [0, my, 0.02 - d] });
  const at = sides.flatMap((a) => [-1, 1].map((b): V3 => [a * w * k * 0.86, my + b * (y1 - y0) * k * 0.4, 0.0265 - d]));
  return [
    kit.mesh(worn(kit.merge(wall(t, y1 - y0 + t * 2, -w - t / 2, my), wall(t, y1 - y0 + t * 2, w + t / 2, my), wall(w * 2, t, 0, y1 + t / 2), wall(w * 2, t, 0, y0 - t / 2), back), { wear: 0, tone: 0.15 }), "gusseisen"),
    kit.mesh(studs(at, 0.009), "nietenstahl"),
    kit.mesh(kit.paint(shrink(box(kit, HOLE.w - 0.05, 0.006, 0.2, [0, y0 + 0.003, -0.1], 0)), { tone: -0.5, wear: 0.1 }), "leder"),
  ];
}

/** Magnet mit Kupferwicklung. Sein Anker zieht den Riegel hoch, dann drücken die Federn die Klappe auf. */
function release(kit: Kit): Object3D[] {
  const y = 1.115, z = 0.082, turns = Array.from({ length: 7 }, (_, i): V2[] => { const v = -0.057 + i * 0.019; return [[0.042, v - 0.009], [0.048, v]]; }).flat();
  const cheek = (dy: number) => kit.place(kit.extrude(kit.rect(0.12, 0.085, 0.012, 2), { depth: 0.012, bevel: 0, center: true }), { at: [0, y + dy, z], rotate: [90, 0, 0] });
  const bolt = kit.merge(kit.place(kit.lathe([[0, 0.07], [0.009, 0.07], [0.009, 0.235], [0, 0.235]], { segments: 10, bevel: 0 }), { at: [0, 0, z] }), box(kit, 0.05, 0.085, 0.016, [0, 0.0425, BOLT.z], 0.003), box(kit, 0.028, 0.03, 0.03, [0, 0.074, 0.083], 0));
  return [
    kit.mesh(kit.place(kit.lathe([[0.012, -0.07], [0.043, -0.07], ...turns, [0.043, 0.07], [0.012, 0.07]], { segments: 12, bevel: 0, crease: 70 }), { at: [0, y, z] }), "kupfer"),
    kit.mesh(kit.merge(cheek(0.074), cheek(-0.074), kit.place(kit.lathe([[0, 0], [0.022, 0], [0.022, 0.012], [0, 0.018]], { segments: 6, bevel: 0 }), { at: [0, y + 0.08, z] }), ...sides.map((s) => box(kit, 0.012, 0.03, 0.05, [s * 0.034, 0.93, 0.058], 0))), "messing"),
    kit.mesh(worn(kit.merge(box(kit, 0.012, 0.16, 0.05, [-0.064, y, 0.056], 0), box(kit, 0.012, 0.16, 0.05, [0.064, y, 0.056], 0)), { wear: 0.8 }), "gusseisen"),
    // Zuleitung: kommt links aus der Wand (Hauptschalter), läuft zur Wicklung
    kit.mesh(kit.merge(...[0, 1].map((i) => kit.tube([[-0.275, 0.95 + i * 0.012, 0.041], [-0.19, 0.95 + i * 0.012, 0.041], [-0.15 + i * 0.012, 1.0, 0.041], [-0.15 + i * 0.012, y + 0.03 - i * 0.07, 0.043], [-0.07, y + 0.03 - i * 0.07, 0.056]], 0.0045, { bend: 0.025, bendSegments: 1, radial: 4 }))), "gummi"),
    kit.mesh(hexes(sides.flatMap((a) => [0.96, 1.22].map((v): V3 => [a * 0.235, v, 0.033])), 0.008), "messing"),
    kit.pivot("riegel", [0, BOLT.y, 0], kit.mesh(bolt, "stahl-blank")),
  ];
}

/** Klappe, geschlossen gebaut, Drehachse im Ursprung. Außen Stern im Siegelring, innen Rippen. */
function flap(kit: Kit): Object3D[] {
  const { w, h, thick: t } = FLAP, cy = h * 0.47, panel = kit.extrude(shift(kit.rect(w, h - 0.012, 0.018, 2), 0, h / 2 + 0.006), { depth: t, bevel: 0.004, segments: 1, rim: 0, center: true });
  const rib = (grow: number): V2[] => shift(kit.rect(w - 0.11 + grow, h - 0.11 + grow, 0.02, 2), 0, h / 2 + 0.004), border = (depth: number, bevel: number) => kit.extrude({ outline: rib(0.018), holes: [rib(0)] }, { depth, bevel, segments: 1, rim: 0 });
  const ring = kit.extrude({ outline: scallops(0.118, 16, 0.007, 2), holes: [kit.circle(0.1, 20)] }, { depth: 0.008, bevel: 0.002, segments: 1, rim: 0 });
  const handle = kit.tube([[-0.085, 0, 0], [-0.085, 0, 0.034], [0.085, 0, 0.034], [0.085, 0, 0]], 0.0085, { bend: 0.022, bendSegments: 2, radial: 7 });
  const rivetAt = sides.flatMap((a) => [0.04, h - 0.035].map((y): V3 => [a * (w / 2 - 0.03), y, t / 2 - 0.001]));
  const knuckles = sides.flatMap((a) => [0.1, 0.235].map((x) => kit.place(kit.lathe([[0, -0.016], [0.0125, -0.016], [0.0125, 0.016], [0, 0.016]], { segments: 8, bevel: 0 }), { at: [a * x, 0, 0], rotate: [0, 0, 90] })));
  return [
    kit.mesh(worn(kit.merge(panel, kit.place(border(0.005, 0), { at: [0, 0, t / 2 - 0.001] }), kit.place(border(0.012, 0.003), { at: [0, 0, -t / 2 + 0.001], rotate: [0, 180, 0] })), { wear: 0.9, tone: 0.22 }), "gusseisen"),
    kit.mesh(kit.merge(kit.place(ring, { at: [0, cy, t / 2 - 0.001] }), kit.place(handle, { at: [0, h - 0.062, t / 2 - 0.003] })), "messing"),
    kit.mesh(kit.place(kit.extrude(kit.circle(0.102, 20), { depth: 0.002, bevel: 0 }), { at: [0, cy, t / 2 - 0.0005] }), "tafel"),
    kit.mesh(kit.place(facetStar(0.074, 0.013), { at: [0, cy, t / 2 + 0.001] }), "messing"),
    kit.mesh(kit.merge(studs(rivetAt, 0.011), studs(rivetAt.map(([x, y]): V3 => [x, y, -t / 2 + 0.001]), 0.009, [0, 0, -1])), "messing"),
    kit.mesh(worn(kit.merge(...knuckles, ...sides.map((a) => box(kit, 0.2, 0.034, 0.006, [a * 0.168, 0.026, t / 2 + 0.002], 0))), { wear: 0, tone: 0.35 }), "gusseisen"),
  ];
}

/** Achse und Drehfedern: je Seite eine Wicklung um den Bolzen, ihr Schenkel drückt gegen den Rahmen. */
function hinge(kit: Kit): Object3D[] {
  const { y, z } = FLAP, pin = kit.place(kit.lathe([[0, -0.29], [0.006, -0.29], [0.006, 0.29], [0, 0.29]], { segments: 8, bevel: 0 }), { at: [0, y, z], rotate: [0, 0, 90] });
  const springs = sides.map((a) => kit.merge(kit.place(coil(0.0125, 0.088, 5, 0.0028, 6), { at: [a * 0.168 + 0.044, y, z], rotate: [0, 0, 90] }), kit.tube([[a * 0.168 + a * 0.044, y - 0.0125, z], [a * 0.168 + a * 0.044, y - 0.03, z - 0.008]], 0.0028, { radial: 3 })));
  return [
    kit.mesh(kit.merge(pin, ...springs), "stahl-blank"),
    kit.mesh(worn(kit.merge(...[-0.275, -0.035, 0.035, 0.275].map((x) => box(kit, 0.022, 0.03, 0.03, [x, y - 0.004, z - 0.009], 0))), { wear: 0.9 }), "gusseisen"),
  ];
}

/** Dorn mit leuchtendem Kranz, darüber das Siegel: hebt und senkt sich und pendelt um die Hochachse. */
function prize(kit: Kit): Object3D[] {
  const { y, z, radius, tip } = SEAL_AT, floor = HOLE.y0, body = kit.group(seal(kit, { radius, seed: "maschinenraum", ribbons: false, back: false }));
  body.rotation.x = Math.PI / 2;
  const spike = kit.lathe([[0, 0], [0.058, 0], [0.058, 0.008], [0.05, 0.014], [0.026, 0.016], [0.014, 0.026], [0.009, 0.045], [0.002, tip - floor], [0, tip - floor]], { segments: 12, bevel: 0 });
  const halo = kit.lathe([[0.03, 0.014], [0.046, 0.0135], [0.046, 0.017], [0.03, 0.019]], { segments: 14, bevel: 0 });
  return [
    kit.mesh(kit.place(spike, { at: [0, floor, z] }), "messing"),
    kit.part("dorn-schein", kit.mesh(kit.place(halo, { at: [0, floor, z] }), "leuchten-gold", { castShadow: false })),
    kit.part("siegel", kit.pivot("siegel-hoehe", [0, y, z], axle(kit, "siegel-drehung", [0, 0, 0], [-90, 0, 0], body))),
    kit.marker("light", "siegel-im-schacht", [0, y + 0.06, z + 0.13], [0, 0, -1]), kit.marker("anchor", "siegel-griff", [0, y, z + 0.03], [0, 0, 1]),
  ];
}

export default defineAsset({
  id: "schacht",
  // Geschlossen gemessen. Offen reicht die Klappe 47 cm vor die Wand.
  budget: { triangles: 8000, size: [0.72, 0.96, 0.4] },
  build(kit) {
    kit.ambient({ growth: 0.02, wall: false });
    return kit.group(
      ...frame(kit), ...lining(kit), ...release(kit), ...hinge(kit), ...prize(kit),
      kit.pivot("klappe", [0, FLAP.y, FLAP.z], ...flap(kit)),
      kit.hotspot("hotspot-schacht", kit.place(kit.bevelBox(0.78, 1.02, 0.5, { bevel: 0 }), { at: [0, 0.85, 0.2] })),
    );
  },
});
