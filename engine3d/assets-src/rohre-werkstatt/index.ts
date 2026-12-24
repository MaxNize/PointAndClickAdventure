// Dampfleitung der Werkstatt: kommt aus der Rückwand, läuft unter dem Hauptbalken, fällt in die Presse. Raumfest.
// Der Grundriss legt sie auf 3,75 bis 3,89 m, dort liefe sie quer vor dem Fensterscheitel. Sie liegt deshalb wie in der
// Stilprobe direkt unter dem Balken (Unterkante 4,00 m).
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";

const R = 0.046, HEIGHT = 3.95, BACK = 0.135, START = 0.74;
/** Presse: Mitte und Rohrflansch: lokal 0 / 2,408 / −0,125, vier Schrauben auf 7,15 cm. */
const PRESS = { x: 7, z: 0.475, top: 2.41, bolts: 0.0715, radius: 0.085 } as const;
const JOINTS = [2.35, 5.72], CLAMPS = [1.28, 3.28, 4.62, 6.36], GAUGE: V3 = [PRESS.x + 0.155, 3.08, PRESS.z + 0.035], VALVE = 3.5;

export default defineAsset({
  id: "rohre-werkstatt",
  budget: { triangles: 8000, size: [6.6, 1.66, 0.65], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.02, ground: false, wall: true });
    const copper: BufferGeometry[] = [], iron: BufferGeometry[] = [], brass: BufferGeometry[] = [], nuts: { at: V3; up: V3 }[] = [];
    const lying: V3 = [0, 0, 90], along = (g: BufferGeometry, x: number) => kit.place(g, { at: [x, HEIGHT, BACK], rotate: lying }), falling = (g: BufferGeometry, y: number) => kit.place(g, { at: [PRESS.x, y, PRESS.z] });
    const sleeve = (r: number, half: number, segments = 15) => kit.lathe([[R - 0.004, -half], [R + r, -half], [R + r, half], [R - 0.004, half]], { segments, bevel: 0 });

    copper.push(kit.tube([[START, HEIGHT, -0.03], [START, HEIGHT, BACK], [PRESS.x, HEIGHT, BACK], [PRESS.x, HEIGHT, PRESS.z], [PRESS.x, PRESS.top, PRESS.z]], R, { bend: 0.125, bendSegments: 7, radial: 15 }));
    // Oben liegt Staub, um die Muffen ist es angelaufen
    kit.paint(copper[0], { tone: -0.55 });
    kit.paint(copper[0], { dirt: 0.32, where: ([, y], n) => (y > HEIGHT - 0.1 ? Math.max(0, n[1]) : 0.15) });
    kit.paint(copper[0], { wear: 0.35, where: ([, y], n) => (y < HEIGHT - 0.12 ? Math.max(0, n[2]) : Math.max(0, n[2] - n[1])) * 0.8 });
    copper[0].userData.painted = true;

    // Wandrosette und Flanschpaare mit Schrauben
    iron.push(kit.place(kit.lathe([[R, 0], [0.098, 0], [0.098, 0.012], [R + 0.018, 0.03], [R, 0.03]], { segments: 20, bevel: 0 }), { at: [START, HEIGHT, 0.001], rotate: [90, 0, 0] }));
    for (const x of JOINTS) {
      for (const s of [-1, 1]) iron.push(along(kit.lathe([[0.078, 0], [0.08, 0.002], [0.08, 0.013], [0.078, 0.015], [R + 0.012, 0.019], [R + 0.008, 0.04], [R - 0.004, 0.041]].map(([r, y]): V2 => [r, s * y])[s > 0 ? "slice" : "reverse"]() as V2[], { segments: 20, bevel: 0 }), x + s * -0.0015));
      for (const p of kit.ring(0.065, 4, { axis: "x", center: [x, HEIGHT, BACK], start: 20 })) for (const s of [-1, 1]) nuts.push({ at: [p[0] + s * 0.0165, p[1], p[2]], up: [s, 0, 0] });
    }
    // Schellen: Wandplatte, Steg, geteilter Ring
    for (const x of CLAMPS) {
      iron.push(kit.place(kit.bevelBox(0.05, 0.17, 0.014, { rim: 0, segments: 1 }), { at: [x, HEIGHT, 0.0075] }), kit.place(kit.bevelBox(0.028, 0.03, BACK - R, { rim: 0, segments: 1, bevel: 0.002 }), { at: [x, HEIGHT, (BACK - R) / 2] }));
      iron.push(along(sleeve(0.007, 0.016), x));
      for (const s of [-1, 1]) { iron.push(kit.place(kit.bevelBox(0.028, 0.026, 0.022, { rim: 0, segments: 1, bevel: 0.002 }), { at: [x, HEIGHT + s * (R + 0.017), BACK] })); nuts.push({ at: [x, HEIGHT + s * (R + 0.017), BACK + 0.011], up: [0, 0, 1] }, { at: [x, HEIGHT + s * 0.066, 0.0145], up: [0, 0, 1] }); }
    }
    // Fallrohr: Muffen, Absperrventil mit Handrad, Flansch auf der Presse
    brass.push(falling(sleeve(0.009, 0.026), 3.76), falling(sleeve(0.009, 0.026), 2.72), falling(sleeve(0.012, 0.03), GAUGE[1]));
    iron.push(falling(kit.lathe([[R - 0.004, -0.1], [R + 0.014, -0.1], [R + 0.014, -0.075], [0.056, -0.062], [0.074, -0.03], [0.074, 0.03], [0.056, 0.062], [R + 0.014, 0.075], [R + 0.014, 0.1], [R - 0.004, 0.1]], { segments: 20, bevel: 0 }), VALVE));
    const forward = (g: BufferGeometry, z: number): BufferGeometry => kit.place(g, { at: [PRESS.x, VALVE, PRESS.z + z], rotate: [90, 0, 0] });
    iron.push(forward(kit.lathe([[0, 0], [0.036, 0], [0.036, 0.022], [0.022, 0.03], [0.019, 0.052], [0, 0.052]], { segments: 14, bevel: 0 }), 0.055));
    brass.push(forward(kit.lathe([[0, 0], [0.0075, 0], [0.0075, 0.04], [0.015, 0.042], [0.013, 0.056], [0, 0.058]], { segments: 10, bevel: 0 }), 0.1));
    const rim = kit.ring(0.07, 15, { axis: "z", center: [PRESS.x, VALVE, PRESS.z + 0.146] });
    iron.push(kit.tube(rim, 0.008, { closed: true, radial: 6 }), ...[20, 80, 140].map((a) => { const c = Math.cos((a * Math.PI) / 180) * 0.068, s = Math.sin((a * Math.PI) / 180) * 0.068, z = PRESS.z + 0.146; return kit.tube([[PRESS.x - c, VALVE - s, z], [PRESS.x + c, VALVE + s, z]], 0.0055, { radial: 7 }); }));
    iron.push(falling(kit.lathe([[R - 0.004, 0], [PRESS.radius, 0], [PRESS.radius, 0.02], [R + 0.016, 0.024], [R + 0.01, 0.062], [R - 0.004, 0.062]], { segments: 24, bevel: 0 }), PRESS.top));
    for (const p of kit.ring(PRESS.bolts, 4, { axis: "y", center: [PRESS.x, PRESS.top + 0.0205, PRESS.z], start: 45 })) nuts.push({ at: p, up: [0, 1, 0] });

    // Manometer
    const [gx, gy, gz] = GAUGE, dial = (g: BufferGeometry, z = 0, turn = 0) => kit.place(kit.place(g, { rotate: [0, 0, turn] }), { at: [gx, gy, gz + z] }), ticks = Array.from({ length: 11 }, (_, i) => 225 - i * 27);
    brass.push(kit.tube([[PRESS.x + R - 0.005, gy - 0.115, PRESS.z], [gx, gy - 0.115, PRESS.z + 0.012], [gx, gy - 0.06, PRESS.z + 0.016]], 0.0095, { bend: 0.022, radial: 10 }), falling(sleeve(0.007, 0.018), gy - 0.115));
    brass.push(kit.place(kit.lathe([[0, -0.034], [0.066, -0.034], [0.078, -0.026], [0.08, 0.016], [0.083, 0.02], [0.083, 0.03], [0.07, 0.032], [0.069, 0.012], [0, 0.012]], { segments: 24, bevel: 0 }), { at: GAUGE, rotate: [90, 0, 0] }));
    const face = kit.place(kit.lathe([[0, 0], [0.0695, 0], [0.0695, 0.0015], [0, 0.0015]], { segments: 30, bevel: 0 }), { at: [gx, gy, gz + 0.013], rotate: [90, 0, 0] });
    const marks = ticks.map((a, i) => { const t = (a * Math.PI) / 180, long = i % 5 ? 0.009 : 0.015; return dial(kit.place(kit.bevelBox(long, i % 5 ? 0.0022 : 0.0034, 0.001, { bevel: 0 }), { at: [0.063 - long / 2, 0, 0] }), 0.0152, (t * 180) / Math.PI); });
    const pointer = kit.merge(kit.extrude([[-0.018, -0.0032], [0.05, -0.0011], [0.05, 0.0011], [-0.018, 0.0032]], { depth: 0.0016, bevel: 0, rim: 0 }), kit.place(kit.head({ radius: 0.0062, segments: 12 }), { rotate: [90, 0, 0] }));

    const nut = kit.extrude(Array.from({ length: 6 }, (_, i): V2 => [Math.cos((i * Math.PI) / 3) * 0.0105, Math.sin((i * Math.PI) / 3) * 0.0105]), { depth: 0.01, bevel: 0, rim: 0 });
    const aim: Record<string, V3> = { "0,0,1": [0, 0, 0], "0,1,0": [-90, 0, 0], "1,0,0": [0, 90, 0], "-1,0,0": [0, -90, 0] };
    return kit.group(
      kit.mesh(kit.merge(copper), "kupfer"),
      kit.mesh(kit.merge(iron), "gusseisen"),
      kit.mesh(kit.merge([...brass, ...nuts.map(({ at, up }) => kit.place(nut, { at, rotate: aim[up.join()] }))]), "messing"),
      kit.mesh(face, "papier"),
      kit.mesh(kit.merge(marks), "gummi", { castShadow: false }),
      // Lokal zeigt der Zeiger nach +X, in Ruhe steht er bei 150 Grad. presse.json gibt den Takt, kleinteile.json den Ausschlag.
      kit.pivot("manometer-zeiger", [gx, gy, gz + 0.0165], kit.mesh(kit.place(pointer, { rotate: [0, 0, 118] }), "gummi", { castShadow: false })),
    );
  },
});
