// Werkzeugwand über der Werkbank: Lochwand im Rahmen, davor hängen Säge, Hammer, Schlüssel, Zange, Drahtrolle und drei
// Stechbeitel, jeweils 3 cm vor dem Brett, damit das Gegenlicht ihren Schatten zeigt. Lage aus dem SVG, 6 mm je Einheit.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { BOARD, HANG, hang, hook, panel } from "./board.ts";
import { chisel, hammer, saw, tongs, wrench, type Tool } from "./tools.ts";

const W = 1.668, FROM = 0.88, TO = 1.84;
/** Punkt im SVG → Meter auf der Wand. */
const px = (x: number, y: number): V2 => [(x - 855) * 0.006, FROM + (616 - y) * 0.006];

function holes(kit: Kit): Object3D {
  const dot = kit.extrude(kit.circle(0.0048, 6), { depth: 0.0008, bevel: 0 }), out: BufferGeometry[] = [];
  for (let i = 0; i < 21; i++) for (let k = 0; k < 11; k++) out.push(kit.place(dot, { at: [(i - 10) * 0.077, FROM + 0.095 + k * 0.077, 0.0194] }));
  // Nur die Vorderseite zählt: Rückseite und Rand der Punkte weg
  return kit.mesh(kit.merge(out), "gummi", { castShadow: false });
}

/** Rolle Blumendraht, mit dem Hubert alles flickt. Locker gewickelt, ein Ende steht ab. */
function wire(kit: Kit, [x, y]: V2): Object3D {
  const loops = [[0.088, 0.004, 0], [0.094, -0.006, 0.011], [0.085, 0.009, -0.01], [0.091, -0.002, -0.003]].map(([r, dx, dz], i) => kit.place(kit.tube(kit.circle(r, 22).map(([u, v]): V3 => [u * (1 + 0.025 * Math.sin(v * 40 + i)), v, 0]), 0.0052, { closed: true, radial: 5 }), { at: [x + dx, y - r - 0.002, HANG + dz - 0.004] }));
  const ties = [-150, 25].map((a) => kit.place(kit.tube(kit.rect(0.034, 0.042, 0.012, 2).map(([u, v]): V3 => [u, 0, v]), 0.0022, { closed: true, radial: 4 }), { at: [x + Math.cos((a * Math.PI) / 180) * 0.09, y - 0.092 + Math.sin((a * Math.PI) / 180) * 0.09, HANG - 0.004], rotate: [0, 0, a] }));
  const end = kit.tube(kit.curve([[x + 0.082, y - 0.12, HANG], [x + 0.108, y - 0.09, HANG + 0.006], [x + 0.118, y - 0.05, HANG + 0.008], [x + 0.107, y - 0.026, HANG + 0.004]].map((p) => [p[0], p[1]] as V2), 2).map(([u, v]): V3 => [u, v, HANG + 0.006]), 0.0052, { radial: 5 });
  return kit.mesh(kit.paint(kit.merge(loops, ties, end), { wear: 0.3, dirt: 0.32 }), "kupfer");
}

/** Leiste mit Kerben für die Stechbeitel und das schmale Bord unten, darauf Kreide und ein vergessener Bleistift. */
function rails(kit: Kit, rackX: number, rackY: number): Object3D[] {
  const rack = kit.place(kit.bevelBox(0.25, 0.024, 0.05, { bevel: 0.003, rim: 0 }), { at: [rackX, rackY, BOARD + 0.022] });
  const ledge = kit.merge(kit.place(kit.bevelBox(W - 0.09, 0.014, 0.058, { bevel: 0.003, rim: 0 }), { at: [0, FROM + 0.052, BOARD + 0.029] }), kit.place(kit.bevelBox(W - 0.09, 0.02, 0.008, { bevel: 0.0025, rim: 0 }), { at: [0, FROM + 0.062, BOARD + 0.056] }));
  const pencil = kit.place(kit.tube([[-0.07, 0, 0], [0.06, 0, 0]], 0.0045, { radial: 6 }), { at: [-0.28, FROM + 0.0635, BOARD + 0.03], rotate: [0, 7, 0] });
  const chalk = kit.merge([[0.44, 4], [0.475, -12]].map(([x, a]) => kit.place(kit.tube([[-0.013, 0, 0], [0.013, 0, 0]], 0.0055, { radial: 7 }), { at: [x, FROM + 0.0645, BOARD + 0.028], rotate: [0, a, 0] })));
  return [kit.mesh(cast2(kit, kit.merge(rack, ledge)), "holz-dunkel"), kit.mesh(kit.paint(pencil, { tone: 0.5 }), "holz"), kit.mesh(kit.paint(chalk, { tone: 1, wear: 1 }), "papier")];
}
const cast2 = (kit: Kit, g: BufferGeometry) => { g.userData.painted = true; return kit.paint(g, { wear: 0.85, where: ([x, y, z], n) => (Math.max(...n.map(Math.abs)) < 0.93 ? 0.4 + kit.noise(x * 8, y * 8, z * 8, 2) : 0) }); };

export default defineAsset({
  id: "werkzeugwand",
  budget: { triangles: 14000, size: [W, TO - FROM, 0.082], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ growth: 0.04, distance: 0.18 });
    const at = (x: number, y: number): V3 => [...px(x, y), HANG], sawAt = px(740, 484), hammerAt = px(786, 484), wrenchAt = px(823, 484), tongsAt = px(859, 496), wireAt = px(906, 484), rack = px(951, 501);
    return kit.group(
      ...panel(kit, W, FROM, TO, 3, 0.42), holes(kit), ...rails(kit, rack[0], rack[1]), wire(kit, wireAt),
      ...hang(kit, [
        [saw(kit), at(740, 484), 1.6], [hammer(kit, { length: 0.55, head: 0.168 }), at(786, 481), -1.4], [wrench(kit), at(823, 484), 1.2], [tongs(kit), at(859, 496), -1],
        ...([[-0.08, 0.29, 0.03, 0.3], [0, 0.25, 0.022, 0.15], [0.08, 0.2, 0.015, 0.4]] as const).map(([dx, length, width, tone], i): [Tool, V3, number] => [chisel(kit, { length, width, tone }), [rack[0] + dx, rack[1] + 0.012, HANG - 0.008], [0.8, -0.6, 1.1][i]]),
      ]),
      kit.mesh(kit.merge(
        hook(kit, [sawAt[0], sawAt[1] - 0.019]), hook(kit, [hammerAt[0] - 0.034, hammerAt[1] - 0.006]), hook(kit, [hammerAt[0] + 0.034, hammerAt[1] - 0.006]), hook(kit, [wrenchAt[0], wrenchAt[1] - 0.022]),
        hook(kit, [tongsAt[0] - 0.033, tongsAt[1] - 0.043]), hook(kit, [tongsAt[0] + 0.033, tongsAt[1] - 0.043]), hook(kit, [wireAt[0], wireAt[1] - 0.012]),
      ), "stahl-blank"),
    );
  },
});
