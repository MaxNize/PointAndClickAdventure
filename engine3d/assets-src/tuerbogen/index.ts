// Wegweiser über der Tür der Werkstatt: geschmiedeter Ausleger, daran pendelt eine Tafel mit der Kuppel der Rotunde.
// Der Bogen selbst gehört zu `tuer-werkstatt`, deshalb beginnt hier alles über 2,6 m. Lokal: Wand bei z = 0, +Z in den Raum,
// +X zur Kamera. Die Tafel zeigt mit beiden Seiten nach ±X, wie im Original quer zur Wand.
import type { BufferGeometry } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { cast } from "../kit/fittings.ts";

/** Längs der Wand: hintere Türkante. Über der Mitte hinge in der Standardkamera der Kettenhaken davor. */
export const ALONG = -0.6;
/** Höhe des Arms, Tafel breit und hoch, Abstand der Tafelmitte von der Wand. */
export const ARM = 2.99, PLATE = { w: 0.34, h: 0.25, z: 0.275 } as const;
const HANG = 0.045;

/** Kuppel, Gebälk, drei Säulen, Stufe, Laterne. Mitte im Ursprung, 20 cm breit, erhaben um `depth`. */
function rotunda(kit: Kit, depth: number): BufferGeometry {
  const dome: V2[] = [[0.078, 0.012], ...Array.from({ length: 9 }, (_, i): V2 => { const a = ((i + 1) / 10) * Math.PI; return [Math.cos(a) * 0.076, 0.014 + Math.sin(a) * 0.05]; }), [-0.078, 0.012]];
  const bar = (w: number, h: number, x: number, y: number) => kit.place(kit.bevelBox(w, h, depth, { bevel: 0.0012, segments: 2, rim: 0 }), { at: [x, y, depth / 2] });
  return kit.merge(kit.extrude(dome, { depth, bevel: 0.0014, segments: 1, rim: 0 }), bar(0.018, 0.016, 0, 0.07), bar(0.028, 0.006, 0, 0.08), bar(0.172, 0.009, 0, 0.003), ...[-0.066, -0.022, 0.022, 0.066].map((x) => bar(0.012, 0.056, x, -0.03)), bar(0.166, 0.009, 0, -0.063), bar(0.196, 0.01, 0, -0.074));
}

function arm(kit: Kit) {
  const bar = kit.tube([[0, ARM, 0.004], [0, ARM, PLATE.z + PLATE.w / 2 + 0.015]], 0.008, { profile: [[-0.008, -0.0065], [0.008, -0.0065], [0.008, 0.0065], [-0.008, 0.0065]] });
  const spiral = (from: V3, r: number, turns: number, way: 1 | -1, start: number) => Array.from({ length: 15 }, (_, i): V3 => { const t = i / 14, a = start + way * t * turns * 2 * Math.PI, q = r * (1 - 0.74 * t); return [0, from[1] + Math.sin(a) * q, from[2] + Math.cos(a) * q]; });
  // Ende des Arms rollt sich nach oben ein, an der Wand stützt eine Volute
  const curl = kit.tube([[0, ARM, PLATE.z + PLATE.w / 2 - 0.01], ...spiral([0, ARM + 0.034, PLATE.z + PLATE.w / 2 + 0.02], 0.034, 1.25, 1, -Math.PI / 2)], 0.0062, { radial: 6 });
  const brace = kit.tube([[0, ARM - 0.15, 0.012], [0, ARM - 0.125, 0.045], [0, ARM - 0.05, 0.075], [0, ARM - 0.008, 0.095]], 0.006, { bend: 0.03, bendSegments: 3, radial: 6 });
  const plate = kit.place(kit.extrude(kit.rect(0.05, 0.25, 0.02, 3), { depth: 0.008, bevel: 0.0025, segments: 1, rim: 0 }), { at: [0, ARM - 0.05, 0] });
  const bolts = kit.rivets([[0, ARM + 0.052, 0.008], [0, ARM - 0.155, 0.008]], { radius: 0.009, style: "hex" });
  const hooks = kit.merge([-1, 1].map((s) => kit.tube(kit.circle(0.0135, 9).map(([y, z]): V3 => [0, ARM - 0.0085 + y, PLATE.z + s * 0.11 + z * 0.75]), 0.0028, { closed: true, radial: 5 })));
  return kit.merge(cast(bar, { wear: 0.8 }), cast(curl, { wear: 0.5 }), cast(brace, { wear: 0.5 }), cast(plate, { wear: 0.8 }), cast(bolts, { wear: 0.8 }), cast(hooks, { wear: 0.7 })) as BufferGeometry;
}

/** Tafel quer zur Wand, hängt vom Drehpunkt (Achse Z = Arm) nach unten. */
function sign(kit: Kit) {
  const { w, h } = PLATE, y = -HANG - h / 2, face = (g: BufferGeometry, s: 1 | -1) => kit.place(kit.place(g, { at: [0, 0, 0.009] }), { at: [0, y, 0], rotate: [0, s * 90, 0] });
  const board = kit.place(cast(kit.extrude(kit.rect(w - 0.008, h - 0.008, 0.02, 3), { depth: 0.018, bevel: 0.002, segments: 1, rim: 0, center: true }), { wear: 0.4, tone: -0.2 }), { at: [0, y, 0], rotate: [0, 90, 0] });
  const rim = kit.place(cast(kit.extrude({ outline: kit.rect(w, h, 0.024, 3), holes: [kit.rect(w - 0.022, h - 0.022, 0.015, 3)] }, { depth: 0.026, bevel: 0.0025, segments: 1, rim: 0, center: true }), { wear: 0.9 }), { at: [0, y, 0], rotate: [0, 90, 0] });
  const eyes = kit.merge([-1, 1].map((s) => kit.tube(kit.circle(0.014, 9).map(([a, x]): V3 => [x * 0.8, -HANG + 0.012 + a, s * 0.11]), 0.0028, { closed: true, radial: 5 })));
  const picture = kit.merge(...([1, -1] as const).map((s) => face(kit.place(rotunda(kit, 0.007), { scale: [1.18, 1.18, 1] }), s)));
  return { board, brass: kit.merge(rim, cast(picture, { wear: 0.9 })), iron: cast(eyes, { wear: 0.6 }) };
}

export default defineAsset({
  id: "tuerbogen",
  budget: { triangles: 6000, size: [0.06, 0.38, 0.5], tolerance: 0.04 },
  build(kit) {
    kit.ambient({ growth: 0.02, distance: 0.12 });
    const s = sign(kit);
    return kit.group(
      kit.mesh(kit.place(arm(kit), { at: [ALONG, 0, 0] }), "gusseisen"),
      kit.pivot("wegweiser", [ALONG, ARM - 0.008, PLATE.z], kit.mesh(s.board, "holz-dunkel"), kit.mesh(s.brass, "messing"), kit.mesh(s.iron, "gusseisen")),
    );
  },
});
