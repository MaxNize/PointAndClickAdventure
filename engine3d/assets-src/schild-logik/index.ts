// Museumsschild „LOGIK“ neben der Tür, darunter ein Gehörschutz am Haken. Ursprung an der Rückwand.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset, type Kit, type V3 } from "../kit/index.ts";
import { cast } from "../kit/fittings.ts";
import { studs } from "../kit/switchgear.ts";
import { letters } from "../schild-dinge/letters.ts";

/** Mitte und Maße der Tafel aus dem Grundriss. Sie sitzt auf vier Abstandshaltern: Die Wand trägt Nieten und Blechstöße. */
export const SIGN = { w: 0.42, h: 0.48, y: 1.86 } as const;
export const MUFFS = { top: 1.6, low: 1.28, w: 0.28 } as const;
const BACK = 0.022, FACE = BACK + 0.022, { w: W, h: H, y: Y } = SIGN;

/** Kapseln an gepolstertem Bügel, hängt mit dem Bügel über dem Haken. Die Kapseln stehen halb nach vorn gedreht, sonst sähe man nur ihre Kanten. */
function earmuffs(kit: Kit): Object3D[] {
  const r = 0.094, top = MUFFS.top - 0.035, cup = 1.35, z = 0.066;
  const arc = Array.from({ length: 19 }, (_, i): V3 => { const a = Math.PI * (1 - i / 18); return [Math.cos(a) * r, top - r + Math.sin(a) * r, z]; });
  // Flaches Band, hochkant zur Wand: Von vorn sieht man seine Dicke
  const band = kit.tube([[-r + 0.004, cup + 0.02, z], ...arc, [r - 0.004, cup + 0.02, z]], 0.01, { profile: kit.rect(0.015, 0.044, 0.005, 2), normal: [0, 0, 1], crease: 40 });
  // Erst malen, dann drehen, blank nur am äußeren Rand. Die Achse der Kapsel zeigt nach außen und 40 Grad nach vorn
  const spin = (profile: [number, number][], s: number, wear = 0, segments = 22): BufferGeometry => kit.place(kit.place(kit.paint(kit.paint(kit.lathe(profile, { segments, bevel: 0, crease: 40 }), { tone: wear ? 0.3 : 0.5 }), { wear, where: ([x, , w]) => Math.max(0, (Math.hypot(x, w) - 0.043) * 220) }), { rotate: [0, 0, s * -90], scale: [1.34, 1, 1] }), { at: [s * (r - 0.004), cup - 0.012, z], rotate: [0, s * -40, 0] });
  const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; }, each = (make: (s: number) => BufferGeometry): BufferGeometry[] => [-1, 1].map(make);
  return [
    kit.mesh(own(kit.merge(...each((s) => spin([[0, 0], [0.046, 0], [0.048, 0.003], [0.048, 0.012], [0.044, 0.017], [0.037, 0.028], [0.027, 0.032], [0.025, 0.029], [0, 0.03]], s, 0.75)))), "gusseisen"),
    kit.mesh(own(kit.merge(kit.paint(band, { tone: 0.4 }), ...each((s) => spin([[0.02, -0.03], [0.042, -0.028], [0.051, -0.015], [0.047, 0.001], [0, 0.001]], s)))), "leder"),
    kit.mesh(kit.merge(
      // Messingring und Knopf auf jeder Kapsel, Gabel am Bügel, Haken mit Rosette
      ...each((s) => spin([[0, 0.029], [0.017, 0.029], [0.014, 0.036], [0, 0.038]], s, 0.6, 12)),
      ...each((s) => spin([[0.0475, 0.0035], [0.0505, 0.0045], [0.0505, 0.0095], [0.0475, 0.0105]], s, 0.6)),
      ...each((s) => kit.place(kit.bevelBox(0.008, 0.07, 0.018, { bevel: 0.002, segments: 1, rim: 0 }), { at: [s * (r + 0.009), cup + 0.062, z] })),
      kit.tube([[0, top - 0.004, 0.008], [0, top - 0.018, 0.05], [0, top - 0.02, 0.092], [0, top + 0.014, 0.104]], 0.0085, { bend: 0.014, bendSegments: 3, radial: 8 }),
      kit.place(kit.lathe([[0, 0], [0.026, 0], [0.024, 0.007], [0, 0.009]], { segments: 14, bevel: 0 }), { at: [0, top - 0.004, 0.012], rotate: [90, 0, 0] }),
    ), "messing"),
  ];
}

export default defineAsset({
  id: "schild-logik",
  budget: { triangles: 4000, size: [W, Y + H / 2 - MUFFS.low, 0.125], tolerance: 0.03 },
  build(kit): Object3D {
    kit.ambient({ distance: 0.06, growth: 0.02, ground: false });
    const board = kit.place(kit.extrude(kit.rect(W - 0.006, H - 0.006, 0.026, 3), { depth: 0.02, bevel: 0.004, segments: 1, rim: 0 }), { at: [0, Y, BACK] });
    const frame = (inset: number, t: number, depth: number, at: number, bevel: number) => kit.place(kit.extrude({ outline: kit.rect(W - 2 * inset, H - 2 * inset, 0.03 - inset * 0.5, 3), holes: [kit.rect(W - 2 * (inset + t), H - 2 * (inset + t), Math.max(0.005, 0.03 - inset * 0.5 - t), 3)] }, { depth, bevel, segments: 1, rim: 0 }), { at: [0, Y, at] });
    const title = letters(kit, "LOGIK", { height: 0.088, depth: 0.005, weight: 0.17 }), half = 0.145;
    // Drei Zeilen Kleingedrucktes als Striche, die letzte kürzer, wie im Original
    const rows = [0.29, 0.29, 0.21].flatMap((length, row) => { const gap = length * (0.36 + 0.17 * row); return [[0, gap - 0.011], [gap + 0.011, length]].map(([a, b]) => kit.place(kit.bevelBox(b! - a!, 0.013, 0.004, { bevel: 0 }), { at: [-half + (a! + b!) / 2, Y - 0.022 - row * 0.052, FACE + 0.001] })); });
    const text = kit.merge(kit.place(title.geometry, { at: [-half, Y + 0.062, FACE - 0.001], scale: [(2 * half) / title.width, 1, 1] }), ...rows);
    const corner = [-1, 1].flatMap((i) => [-1, 1].map((j): V3 => [i * (W / 2 - 0.04), Y + j * (H / 2 - 0.04), 0]));
    const spacers = corner.map(([x, y]) => kit.place(kit.lathe([[0, 0.002], [0.013, 0.002], [0.013, BACK + 0.002], [0, BACK + 0.002]], { segments: 8, bevel: 0 }), { at: [x, y, 0], rotate: [90, 0, 0] }));
    return kit.group(
      kit.mesh(cast(kit.merge(board, ...spacers), { wear: 0.6, tone: 0.1 }), "gusseisen"),
      kit.mesh(kit.merge(cast(frame(0, 0.012, 0.026, BACK - 0.002, 0.0025), { wear: 0.9 }), cast(frame(0.024, 0.0045, 0.003, FACE - 0.0005, 0), { wear: 0.6 }), studs(corner.map(([x, y]): V3 => [x, y, FACE]), 0.008)), "messing"),
      kit.mesh(kit.paint(text, { tone: 0.8 }), "papier"),
      ...earmuffs(kit), kit.hotspot("hotspot-schild-logik", kit.place(kit.bevelBox(W, H, 0.05, { bevel: 0 }), { at: [0, Y, 0.04] })),
    );
  },
});
