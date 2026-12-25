// Fünf Wandleuchter an den Pfeilern, je zwei Kerzen auf geschwungenem Arm unter dem Ahn. Sie brennen erst am Abend und
// beleuchten ihn dann von unten. Ursprung: Raummitte, Vorderseite der Pfeiler, Höhe der Kerzenteller.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { PILLAR, ROOM } from "../korridor-huelle/measures.ts";

const CANDLES = [-0.1, 0.1] as const;
/** Ausladung der Arme. Am ersten Pfeiler kürzer, dort schlägt das offene Blatt der Saaltür vorbei. */
export const outOf = (i: number): number => (i ? 0.13 : 0.085);

function sconce(kit: Kit, seed: string, OUT: number) {
  const random = kit.rng(`leuchter-${seed}`), iron: BufferGeometry[] = [], brass: BufferGeometry[] = [], wax: BufferGeometry[] = [], flames: BufferGeometry[] = [];
  iron.push(kit.place(kit.extrude([[0, -0.17], [0.036, -0.1], [0.026, 0], [0.042, 0.06], [0, 0.11], [-0.042, 0.06], [-0.026, 0], [-0.036, -0.1]], { depth: 0.012, bevel: 0.004, segments: 1, rim: 0 }), { at: [0, 0, 0] }));
  brass.push(kit.place(kit.lathe([[0, 0], [0.022, 0], [0.02, 0.012], [0, 0.018]], { segments: 16 }), { at: [0, -0.04, 0.012], rotate: [90, 0, 0] }));
  for (const x of CANDLES) {
    const s = Math.sign(x), h = 0.055 + random() * 0.06;
    iron.push(kit.tube([[0, -0.05, 0.02], [s * 0.03, -0.1, 0.07], [s * 0.085, -0.085, OUT - 0.01], [x, -0.012, OUT]], 0.0068, { radial: 6, bend: 0.03 }), kit.tube([[s * 0.03, -0.1, 0.07], [s * 0.012, -0.125, 0.055], [s * 0.02, -0.142, 0.075], [s * 0.034, -0.13, 0.085]], 0.0045, { radial: 5, bend: 0.012 }));
    brass.push(kit.place(kit.lathe([[0, -0.012], [0.02, -0.01], [0.044, 0.004], [0.047, 0.011], [0.042, 0.008], [0.016, 0.001], [0.016, 0.02], [0, 0.02]], { segments: 20 }), { at: [x, 0, OUT] }));
    wax.push(kit.place(kit.lathe([[0, 0], [0.0135, 0], [0.013, h], [0.009, h + 0.003], [0, h]], { segments: 12, bevel: 0.001 }), { at: [x, 0.004, OUT] }), kit.place(kit.tube([[0.0125, h * 0.95, 0], [0.015, h * 0.5, 0.002], [0.014, h * 0.2, 0]], 0.0035, { radial: 5 }), { at: [x, 0.004, OUT], rotate: [0, random() * 360, 0] }));
    iron.push(kit.tube([[x, h, OUT], [x + 0.002, h + 0.014, OUT]], 0.0014, { radial: 5 }));
    flames.push(kit.place(kit.lathe([[0, 0], [0.0075, 0.009], [0.0092, 0.02], [0.0058, 0.036], [0.002, 0.05], [0, 0.056]], { segments: 12, bevel: 0 }), { at: [x, h + 0.01, OUT] }));
  }
  return { iron, brass, wax, flames };
}

export default defineAsset({
  id: "wandleuchter",
  budget: { triangles: 16000, size: [8.17, 0.36, 0.18], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.1, ground: false, wall: false });
    const all = PILLAR.x.map((x, i) => { const at: V3 = [x - ROOM.middle, 0, 0], one = sconce(kit, String(i), outOf(i)), set = (list: BufferGeometry[]) => list.map((g) => kit.place(g, { at })); return { iron: set(one.iron), brass: set(one.brass), wax: set(one.wax), flames: set(one.flames) }; });
    const flames = kit.mesh(kit.merge(...all.map((s) => s.flames)), "leuchten-orange", { castShadow: false });
    flames.userData.glow = 5;
    return kit.group(
      kit.mesh(kit.paint(kit.merge(...all.map((s) => s.iron)), { dirt: 0.2 }), "gusseisen"),
      kit.mesh(kit.paint(kit.merge(...all.map((s) => s.brass)), { wear: 0.6, dirt: 0.25 }), "messing"),
      kit.mesh(kit.paint(kit.merge(...all.map((s) => s.wax)), { tone: 0.6 }), "papier"),
      kit.part("kerzen-an", flames),
    );
  },
});
