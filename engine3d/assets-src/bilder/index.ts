// Bilder an den Wänden des Saals: Porträt der Gründerin (ihre Augen leuchten und blinzeln), Stillleben, Hubert und die vier
// Siegel. Raumfest. Das kleine Siegelbild hängt so, dass es aus der Standardkamera genau im leeren Rahmen des Perspektivisten sitzt.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { facesFront } from "../kit/statue.ts";
import { against, field, type Side } from "../galerie-huelle/relief.ts";
import { acanthus } from "../gemaelde/schnitzwerk.ts";
import { hubert, portrait, portraitMap, seals, stillLife, type Hang } from "./malerei.ts";

type Spec = { side: "links" | "hinten"; /** Mitte, entlang z oder x. */ at: number; y: number; w: number; h: number; bar: number; title?: string; paint: (kit: Kit, w: number, h: number, hang: Hang) => BufferGeometry };
const CANVAS = 0.008, HOOK = 3.795;
const PORTRAIT: Spec = { side: "links", at: 7.2, y: 3.12, w: 0.76, h: 1, bar: 0.072, title: "DIE GRÜNDERIN", paint: portrait };
const PICTURES: Spec[] = [PORTRAIT, { side: "hinten", at: 7.44, y: 2.1, w: 1.1, h: 0.86, bar: 0.085, title: "STILLLEBEN", paint: stillLife }, { side: "hinten", at: 2.4, y: 2.28, w: 0.56, h: 0.72, bar: 0.055, paint: hubert }, { side: "hinten", at: 1.858, y: 2.404, w: 0.29, h: 0.46, bar: 0.026, paint: seals }];
const hangOf = ({ side, at, y }: Spec): Hang => (side === "links" ? (x, v, lift) => [1.2 + CANVAS + lift, y + v, at - x] : (x, v, lift) => [at + x, y + v, CANVAS + lift]);
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Dunkle Leiste mit Hohlkehle, innen eine vergoldete Lippe, außen ein Goldfaden. Dazu Ecken, Schnüre, Haken, Schildchen. */
function mount(kit: Kit, spec: Spec) {
  const { side, at, y, w, h, bar: b, title } = spec, d = b < 0.04 ? 0.026 : 0.044, wall = (g: BufferGeometry) => against(kit, side as Side, g, at, y);
  const ring = (steps: readonly V2[]) => kit.refine(field(w, h, steps, true), 0.4);
  const wood = ring([[0, 0], [0, d * 0.72], [b * 0.05, d * 0.9], [b * 0.14, d], [b * 0.26, d], [b * 0.34, d * 0.88], [b * 0.42, d * 0.6], [b * 0.56, d * 0.46], [b * 0.7, d * 0.52]]);
  kit.paint(wood, { wear: 0.6, where: ([x, v, z]) => (z > d * 0.85 ? 0.35 + 0.65 * kit.noise(x * 5, v * 5, at) : 0) });
  const gold = [ring([[b * 0.7, d * 0.52], [b * 0.74, d * 0.78], [b * 0.8, d * 0.86], [b * 0.88, d * 0.78], [b, d * 0.42], [b, CANVAS]])];
  kit.paint(gold[0], { dirt: 0.6, where: (_, n) => Math.max(0, 0.8 - n[2]) });
  // Rosette auf jeder Ecke der großen Rahmen, dahinter zwei Akanthusblätter wie am großen Gemälde
  const knob = kit.lathe([[0, 0.014], [0.012, 0.012], [0.017, 0.005], [0.026, 0.007], [0.031, 0]], { segments: 8, bevel: 0 }), size = b / 0.075, leaf = b > 0.06 ? acanthus({ length: 0.15, width: 0.027, lobes: 4, bend: 0.004, tip: 0.012, thick: 0.013, small: true }) : undefined;
  if (leaf) for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const at = (dx: number, dy: number, z: number): V3 => [sx * (w / 2 - b * 0.36 - dx), sy * (h / 2 - b * 0.36 - dy), z];
    gold.push(kit.place(knob, { at: at(0, 0, d * 0.94), rotate: [90, 0, 0], scale: size }));
    for (const [turn, place] of [[sx > 0 ? 180 : 0, at(0.014, 0, d * 0.84)], [sy > 0 ? -90 : 90, at(0, 0.014, d * 0.84)]] as const) { const g = kit.place(leaf, { at: place, rotate: [0, 0, turn], scale: size }); gold.push(own(kit.paint(g, { dirt: 0.8, where: (_, n) => Math.max(0, 0.85 - n[2]) }))); }
  }
  const top = h / 2, up = HOOK - y, spread = Math.min(w * 0.36, (up - top) * 0.9), out = 0.07;
  const cords = kit.merge(...[-1, 1].map((s) => kit.tube([[s * spread, top - 0.012, 0.01], [s * spread * 0.98, top + 0.012, 0.012], [s * 0.012, up - 0.008, out - 0.006], [0, up, out]], b < 0.04 ? 0.0036 : 0.005, { bend: 0, radial: 4 })));
  const brass = [kit.tube([[0, up + 0.05, 0.056], [0, up + 0.066, 0.066], [0, up + 0.045, out + 0.006], [0, up - 0.004, out + 0.003], [0, up - 0.012, out + 0.012], [0, up + 0.002, out + 0.02]], 0.0052, { bend: 0, radial: 5 }), kit.rivets([-1, 1].map((s): V3 => [s * spread, top - 0.012, 0.006]), { radius: 0.009, segments: 6 })];
  const letters: BufferGeometry[] = [], polished = (g: BufferGeometry) => own(kit.paint(g, { wear: 0.8, dirt: 0.03, tone: 0.3 }));
  if (title) {
    const pw = title.length * 0.0205 + 0.05, py = -h / 2 + b * 0.36;
    brass.push(polished(kit.place(kit.bevelBox(pw, 0.042, 0.008, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0, py, d + 0.002] })), kit.rivets([-1, 1].map((s): V3 => [s * (pw / 2 - 0.009), py, d + 0.006]), { radius: 0.0035, segments: 5 }));
    letters.push(kit.place(facesFront(kit.text7(title, { height: 0.0205, depth: 0.0015, bevel: 0, weight: 0.15 })), { at: [0, py - 0.0102, d + 0.0061] }));
  } else if (b > 0.04) brass.push(kit.place(kit.bevelBox(0.11, 0.024, 0.006, { bevel: 0.0015, segments: 1, rim: 0 }), { at: [0, -h / 2 + b * 0.3, d + 0.001] }));
  return { wood: own(wall(own(wood))), gold: gold.map(wall), cords: wall(cords), brass: brass.map(wall), letters: letters.map(wall) };
}

/** Bildleuchte über dem Porträt: Messingarm aus der Oberkante, Schirm entlang des Rahmens. Das Licht setzt der Raum (lights.json). */
function lamp(kit: Kit) {
  const { side, at, y, h } = PORTRAIT, wall = (g: BufferGeometry) => against(kit, side, g, at, y), top = h / 2, shade = kit.lathe([[0.012, -0.17], [0.026, -0.17], [0.028, -0.16], [0.028, 0.16], [0.026, 0.17], [0.012, 0.17]], { segments: 12, bevel: 0 });
  return [kit.tube([[0, top - 0.03, 0.03], [0, top + 0.03, 0.05], [0, top + 0.055, 0.12], [0, top + 0.05, 0.17]], 0.0075, { radial: 7 }), kit.place(shade, { at: [0, top + 0.045, 0.19], rotate: [0, 0, 90] })].map(wall);
}

export default defineAsset({
  id: "bilder",
  budget: { triangles: 13000, size: [7.02, 2.2, 7.58], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.1, growth: 0, ground: false, wall: false });
    const mounts = PICTURES.map((p) => mount(kit, p)), all = (key: "gold" | "brass" | "letters") => kit.merge(...mounts.flatMap((m) => m[key]));
    // Augen: ein Knoten in Augenhöhe, das Blinzeln staucht ihn. Dahinter dunkle Höhlen im Gemälde.
    const inner: V2 = [PORTRAIT.w - 2 * PORTRAIT.bar, PORTRAIT.h - 2 * PORTRAIT.bar], map = portraitMap(...inner), at = hangOf(PORTRAIT), eyes = [[443, 360], [459, 361]].map(([x, y]) => map(x, y)), middle = at((eyes[0][0] + eyes[1][0]) / 2, (eyes[0][1] + eyes[1][1]) / 2, 0.012);
    const lids = eyes.map(([x, y]) => { const p = at(x, y, 0.012); return kit.place(kit.lathe([[0, 0.0028], [0.0105, 0.0018], [0.0155, 0]], { segments: 12, bevel: 0 }), { at: [0, p[1] - middle[1], p[2] - middle[2]], rotate: [0, 0, -90], scale: [1, 0.82, 1] }); });
    return kit.group(
      ...PICTURES.map((p) => kit.mesh(p.paint(kit, p.w - 2 * p.bar, p.h - 2 * p.bar, hangOf(p)), "bild", { castShadow: false })),
      kit.mesh(own(kit.merge(...mounts.map((m) => m.wood))), "holz-dunkel"), kit.mesh(all("gold"), "gold"), kit.mesh(kit.merge(...mounts.map((m) => m.cords)), "leder"),
      kit.mesh(kit.merge(all("brass"), ...lamp(kit)), "messing"), kit.mesh(all("letters"), "tafel", { castShadow: false }),
      kit.pivot("augen", middle, kit.mesh(kit.merge(...lids), "leuchten-gold", { castShadow: false })),
      kit.marker("light", "bildleuchte", [1.2 + 0.19, PORTRAIT.y + PORTRAIT.h / 2 + 0.02, PORTRAIT.at], [-0.35, -1, 0]),
    );
  },
});
