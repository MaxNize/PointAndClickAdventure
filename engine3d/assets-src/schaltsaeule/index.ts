// Hauptschalter: Messerschalter auf einer Gusssäule, mit Kontaktfedern, Sicherungen und Kontrolllampe. Dazu die drei
// Leitungen zu Pult, Decke und Schacht. Zustände stehen in world3d/maschinenraum/pult.json, Maße in layout.ts.
import { AnimationClip, VectorKeyframeTrack, type Object3D } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { hexes, stroke, studs, worn } from "../kit/switchgear.ts";
import { across, turned } from "../siegelpresse/parts.ts";
import { ARC, CASE, FROM_CEILING, FROM_CONSOLE, KNIFE, REST, TO_SHAFT } from "./layout.ts";

const sides = [-1, 1] as const, [, PY, PZ] = KNIFE.pivot, S = CASE.slate, top = CASE.y + CASE.h / 2, bottom = CASE.y - CASE.h / 2;
const box = (kit: Kit, w: number, h: number, d: number, at: V3, bevel = 0.003) => kit.place(kit.bevelBox(w, h, d, { bevel, segments: bevel > 0.005 ? 2 : 1, rim: 0 }), { at });

function column(kit: Kit): Object3D[] {
  const post = kit.lathe([[0, 0.12], [0.135, 0.12], [0.135, 0.14], [0.105, 0.17], [0.082, 0.24], [0.07, 0.62], [0.085, 0.665], [0.14, 0.7], [0.14, bottom + 0.004], [0, bottom + 0.004]], { segments: 22, bevel: 0.004, bevelSegments: 1 });
  const frame = kit.extrude({ outline: kit.rect(CASE.w, CASE.h, 0.045, 4), holes: [kit.rect(CASE.w - 0.076, CASE.h - 0.076, 0.022, 3)] }, { depth: CASE.front - CASE.back, bevel: 0.01, segments: 2, rim: 0 });
  const cap = kit.extrude([[-0.075, 0], [0.075, 0], [0.056, 0.042], [-0.056, 0.042]], { depth: 0.13, bevel: 0.005, segments: 1, rim: 0, center: true });
  return [
    kit.mesh(worn(kit.merge(box(kit, 0.5, 0.075, 0.4, [0, 0.0375, 0], 0.011), box(kit, 0.4, 0.06, 0.32, [0, 0.1, 0], 0.01)), { wear: 0.9 }), "gusseisen"),
    kit.mesh(worn(post, { wear: 0.8, tone: 0.05, axis: 1 }), "gusseisen"),
    kit.mesh(hexes(sides.flatMap((a) => sides.map((b): V3 => [a * 0.222, 0.076, b * 0.172])), 0.013, [0, 1, 0]), "nietenstahl"),
    kit.mesh(worn(kit.place(frame, { at: [0, CASE.y, CASE.back] }), { wear: 1, tone: 0.08 }), "gusseisen"),
    kit.mesh(worn(kit.place(kit.extrude(kit.rect(0.43, 0.93, 0.03, 2), { depth: 0.006, bevel: 0 }), { at: [0, CASE.y, CASE.back - 0.004] }), { wear: 0 }), "nietenstahl"),
    kit.mesh(studs(sides.flatMap((a) => sides.map((b): V3 => [a * 0.195, CASE.y + b * 0.445, CASE.back - 0.005])), 0.01, [0, 0, -1]), "nietenstahl"),
    kit.mesh(kit.paint(kit.place(kit.extrude(kit.rect(CASE.w - 0.07, CASE.h - 0.07, 0.022, 2), { depth: 0.02, bevel: 0 }), { at: [0, CASE.y, S - 0.02] }), { tone: -0.25 }), "tafel"),
    kit.mesh(studs(sides.flatMap((a) => sides.map((b): V3 => [a * 0.165, CASE.y + b * 0.415, S - 0.001])), 0.011), "messing"),
    kit.mesh(worn(kit.place(cap, { at: [0, top - 0.004, -0.03] }), { wear: 0.8 }), "gusseisen"),
  ];
}

/** Kontaktfedern: je Klinge zwei federnde Kupferbleche, oben auseinandergebogen, auf einem Messingsockel. */
function contacts(kit: Kit): Object3D[] {
  const jy = PY + KNIFE.jaw, leaf = (s: number): V2[] => [[s * 0.007, 0], [s * 0.007, 0.03], [s * 0.005, 0.048], [s * 0.011, 0.066], [s * 0.014, 0.065], [s * 0.0085, 0.047], [s * 0.011, 0.03], [s * 0.011, 0]];
  const springs = sides.flatMap((a) => sides.map((s) => kit.place(kit.extrude(leaf(s), { depth: 0.05, bevel: 0, center: true }), { at: [a * KNIFE.x, jy, S + 0.012], rotate: [90, 0, 0] })));
  const horns = sides.map((a) => kit.tube([[a * KNIFE.x, jy + 0.03, S + 0.02], [a * KNIFE.x, jy + 0.062, S + 0.045], [a * KNIFE.x, jy + 0.082, S + 0.09]], 0.005, { bend: 0.02, bendSegments: 2, radial: 6, taper: (t) => 1 - t * 0.4 }));
  const cheeks = sides.flatMap((a) => sides.map((s) => box(kit, 0.007, 0.05, 0.056, [a * KNIFE.x + s * 0.01, PY, S + 0.03])));
  const fuses = sides.flatMap((a) => [0.88, 1.0].map((y) => kit.place(kit.lathe([[0, -0.018], [0.02, -0.018], [0.02, 0.018], [0, 0.018]], { segments: 12, bevel: 0.002, bevelSegments: 1 }), { at: [a * 0.135, y, S + 0.026] })));
  return [
    kit.mesh(kit.merge(...springs, ...sides.map((a) => box(kit, 0.022, 0.13, 0.006, [a * KNIFE.x, jy + 0.1, S + 0.004], 0)),
      // Schienen vom Drehlager zu den Sicherungen und nach unten hinaus
      ...sides.map((a) => box(kit, 0.022, 0.1, 0.006, [a * KNIFE.x, PY - 0.06, S + 0.004], 0)), ...sides.map((a) => box(kit, 0.09, 0.022, 0.006, [a * 0.106, PY - 0.12, S + 0.005], 0)), ...sides.map((a) => box(kit, 0.022, 0.29, 0.005, [a * 0.135, 0.93, S + 0.0035], 0))), "kupfer"),
    kit.mesh(kit.merge(...sides.map((a) => box(kit, 0.05, 0.056, 0.012, [a * KNIFE.x, jy, S + 0.006])), ...cheeks, ...sides.map((a) => box(kit, 0.05, 0.06, 0.012, [a * KNIFE.x, PY, S + 0.006])), ...horns, ...fuses,
      kit.place(across(kit, [[0, -0.1], [0.008, -0.1], [0.008, 0.1], [0, 0.1]], 8), { at: [0, PY, PZ] })), "messing"),
    kit.mesh(hexes(sides.map((a): V3 => [a * KNIFE.x, jy + 0.14, S + 0.007]), 0.009), "messing"),
    kit.mesh(kit.merge(...sides.map((a) => kit.place(kit.lathe([[0, 0], [0.0155, 0], [0.0155, 0.1], [0, 0.1]], { segments: 12, bevel: 0 }), { at: [a * 0.135, 0.89, S + 0.026] }))), "papier"),
    // Blitzzeichen
    kit.mesh(kit.place(kit.extrude(stroke([[0.018, 0.062], [-0.03, 0.004], [0.028, 0.006], [-0.02, -0.062]], 0.019), { depth: 0.008, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, 1.605, S - 0.001] }), "gold"),
  ];
}

/** Zwei Klingen, durch einen Isoliersteg verbunden, daran der rote Griff. Gebaut nach unten hängend, dann nach vorn gedreht. */
function knife(kit: Kit): Object3D[] {
  const hang = (g: Parameters<Kit["place"]>[0]) => kit.place(g, { rotate: [-REST, 0, 0] }), { x, blade, grip } = KNIFE;
  const bar = kit.extrude([[-0.017, 0.016], [-0.017, -blade + 0.03], [-0.008, -blade], [0.017, -blade], [0.017, 0.016]], { depth: 0.009, bevel: 0.0015, segments: 1, rim: 0, center: true });
  const handle = across(kit, [[0, -0.142], [0.022, -0.142], [0.033, -0.13], [0.035, -0.1], [0.031, 0], [0.035, 0.1], [0.033, 0.13], [0.022, 0.142], [0, 0.142]], 15);
  return [
    kit.mesh(hang(kit.paint(kit.paintWear(kit.merge(...sides.map((s) => kit.place(bar, { at: [s * x, 0, 0], rotate: [0, 90, 0] }))), { amount: 0.4 }), { wear: 0.9, where: ([, y]) => (y < -0.17 && y > -0.23 ? 0.8 : 0) })), "kupfer"),
    kit.mesh(hang(worn(box(kit, x * 2 + 0.036, 0.034, 0.03, [0, -blade + 0.012, 0], 0.005), { wear: 0.4 })), "holz-dunkel"),
    // Schaltarm in der Mitte, trägt den Griff
    kit.mesh(hang(kit.paint(box(kit, 0.032, grip + 0.012, 0.012, [0, -grip / 2 + 0.006, 0], 0.004), { tone: -0.15, dirt: 0.25 })), "stahl-blank"),
    kit.mesh(hang(turned(kit, [[0, -0.012], [0.03, -0.012], [0.03, 0.01], [0.022, 0.016], [0.01, 0.017], [0, 0.022]], 16)), "messing"),
    kit.mesh(hang(kit.merge(across(kit, [[0, -0.148], [0.013, -0.148], [0.013, 0.148], [0, 0.148]], 8).translate(0, -grip, 0))), "messing"),
    kit.mesh(hang(kit.place(kit.paintWear(handle, { amount: 0.3 }), { at: [0, -grip, 0] })), "lack-rot"),
  ];
}

function signalLamp(kit: Kit): Object3D[] {
  const y = top + 0.036, at = (g: Parameters<Kit["place"]>[0]) => kit.place(g, { at: [0, y, -0.03] });
  const cage = [0, 45, 90, 135].map((a) => kit.place(kit.tube(Array.from({ length: 9 }, (_, i): V3 => { const t = (i / 8) * Math.PI; return [Math.cos(t) * 0.052, 0.03 + Math.sin(t) * 0.066, 0]; }), 0.0028, { radial: 4 }), { rotate: [0, a, 0] }));
  return [
    kit.mesh(at(kit.lathe([[0, 0], [0.056, 0], [0.058, 0.004], [0.058, 0.022], [0.05, 0.032], [0, 0.032]], { segments: 22, bevel: 0 })), "messing"),
    kit.mesh(at(kit.merge(...cage)), "messing"),
    kit.mesh(at(kit.lathe([[0, 0.03], [0.044, 0.03], [0.045, 0.05], [0.037, 0.074], [0.02, 0.087], [0, 0.09]], { segments: 18, bevel: 0, crease: 60 })), "glas", { castShadow: false }),
    kit.part("kontrolllampe", kit.mesh(at(kit.lathe([[0, 0.032], [0.026, 0.032], [0.034, 0.05], [0.028, 0.068], [0, 0.077]], { segments: 16, bevel: 0, crease: 60 })), "leuchten-gruen", { castShadow: false })),
  ];
}

function cables(kit: Kit): Object3D[] {
  const hanging = kit.curve(FROM_CONSOLE, 4).map(([x, y], i, all): V3 => [x, y, 0.05 - 0.06 * (i / (all.length - 1))]);
  const clampAt: [V3, V3][] = [[[-0.11, 2.4, -0.29], [0, 0, 90]], [[-0.11, 3.2, -0.29], [0, 0, 90]], [[0.27, 0.95, -0.468], [0, 0, 0]], [[0.42, 0.95, -0.468], [0, 0, 0]]];
  const gland = kit.lathe([[0, 0], [0.034, 0], [0.034, 0.014], [0.026, 0.02], [0.024, 0.045], [0, 0.045]], { segments: 10, bevel: 0 });
  return [
    kit.mesh(kit.tube(hanging, 0.018, { radial: 8 }), "gummi"),
    kit.mesh(worn(kit.merge(kit.tube(FROM_CEILING, 0.018, { bend: 0.1, bendSegments: 4, radial: 10 }), kit.tube(TO_SHAFT, 0.02, { bend: 0.07, bendSegments: 4, radial: 10 })), { wear: 0, tone: 0.1 }), "gusseisen"),
    kit.mesh(kit.merge(kit.place(gland, { at: [-0.165, bottom + 0.002, -0.01], up: [0, -1, 0] }), kit.place(gland, { at: [-0.11, top - 0.002, -0.04] }), kit.place(gland, { at: [0.16, 0.95, CASE.back - 0.004], up: [0, 0, -1] })), "messing"),
    // Schellen halten beide Leitungen an der Wand
    kit.mesh(kit.merge(...clampAt.map(([at, rotate]) => kit.place(kit.merge(box(kit, 0.026, 0.05, 0.05, [0, 0, 0], 0), box(kit, 0.026, 0.088, 0.006, [0, 0, -0.026], 0)), { at, rotate }))), "nietenstahl"),
  ];
}

export default defineAsset({
  id: "schaltsaeule",
  // Säule 0,50 × 1,90 × 0,40 m wie im Grundriss, der Rest sind die Leitungen zu Pult, Decke und Schacht
  budget: { triangles: 9000, size: [1.3, 3.57, 0.72] },
  build(kit) {
    kit.ambient({ growth: 0.02 });
    // Lichtbogen: liegt in Ruhe unsichtbar klein in den Federn, der Clip lässt ihn überspringen
    const jag = (s: number, k: number): V3[] => Array.from({ length: 6 }, (_, i): V3 => [s * KNIFE.x + s * i * 0.004 + (i % 2 ? 0.014 : -0.014) * k * (i % 5 ? 1 : 0), i * 0.011 * k, 0.02 + i * 0.02]);
    const spark = kit.mesh(kit.merge(...sides.flatMap((s) => [kit.tube(jag(s, 1), 0.0045, { radial: 5 }), kit.tube(jag(s, -1), 0.003, { radial: 4 })])), "leuchten-eis", { castShadow: false }), flash = kit.group(spark);
    spark.userData.glow = 3;
    flash.name = "lichtbogen"; flash.position.set(0, PY + KNIFE.jaw + 0.03, S + 0.03); flash.scale.setScalar(0.001);
    return kit.group(
      ...column(kit), ...contacts(kit), ...signalLamp(kit), ...cables(kit), flash,
      kit.pivot("messer", [...KNIFE.pivot], ...knife(kit), kit.marker("anchor", "griff-schalter", [0, -KNIFE.grip * Math.cos((REST * Math.PI) / 180), KNIFE.grip * Math.sin((REST * Math.PI) / 180)], [0, 0, 1])),
      kit.marker("light", "schalter-an", [0, top + 0.1, 0.12]), kit.marker("anchor", "schalter-blick", [0, PY + 0.1, S]),
      kit.hotspot("hotspot-schalter", kit.place(kit.bevelBox(0.54, 1.26, 0.46, { bevel: 0 }), { at: [0, 1.3, 0.03] })),
    );
  },
  clips() {
    const { from, to, length } = ARC, off = [0.001, 0.001, 0.001], n = 6, times = [0, from - 0.005], values = [...off, ...off];
    // Flackert in sechs Stufen, jede anders groß, danach reißt er ab. Halbe Drehung statt Spiegelung: Für gespiegelte Meshes
    // baut die Grafik ein eigenes Programm, mitten in der Szene.
    for (let i = 0; i <= n; i++) { const k = [0.7, 1.15, 0.6, 1.3, 0.8, 1.1, 0.5][i]; times.push(from + ((to - from) * i) / n); const s = i % 2 ? k : -k; values.push(s, s, k); }
    times.push(to + 0.02, length); values.push(...off, ...off);
    return [new AnimationClip("lichtbogen", length, [new VectorKeyframeTrack("lichtbogen.scale", times, values)])];
  },
});
