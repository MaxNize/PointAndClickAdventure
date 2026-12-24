// Museumsschild neben der Tür: dunkle Tafel mit Messingrand, links mit zwei Scharnieren an der Wand, rechts von einer Strebe
// gehalten, so dass sie schräg in den Saal zeigt. Darauf ein Gang aus Rahmen, der in die Tiefe läuft.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { facesFront } from "../kit/statue.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { field } from "../galerie-huelle/relief.ts";

/** 8 cm schmaler als im Grundriss: Bei 40° stünde die linke Kante sonst in der Wand. `WALL` ist die Wand aus Sicht der Tafel. */
const W = 0.48, H = 0.6, Y = 1.61, FACE = 0.014, TURN = (40 * Math.PI) / 180;
/** Punkt an der Wand, 19 cm hinter der Tafelmitte, `along` nach rechts. */
const WALL = (along: number, out = 0): V2 => [-Math.cos(TURN) * (0.19 - out) + Math.sin(TURN) * along, -Math.sin(TURN) * (0.19 - out) - Math.cos(TURN) * along];

export default defineAsset({
  id: "schild-tiefe",
  budget: { triangles: 2000, size: [0.52, 0.62, 0.32], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.1, growth: 0, ground: false, wall: false });
    const own = (g: BufferGeometry) => { g.userData.painted = true; return g; };
    const board = kit.place(kit.bevelBox(W - 0.02, H - 0.02, 0.018, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0, Y, 0.004] });
    const rim = field(W, H, [[0, -0.008], [0, 0.017], [0.004, 0.021], [0.014, 0.021], [0.019, FACE - 0.001]], true), thin = field(W - 0.056, H - 0.056, [[0, FACE - 0.001], [0.001, FACE + 0.0025], [0.004, FACE + 0.0025], [0.005, FACE - 0.001]], true);
    // Vier Rahmen, jeder kleiner und höher: die Flucht des Saals auf Augenhöhe
    const hall = [1, 0.62, 0.38, 0.22].map((s) => kit.place(field(0.3 * s, 0.2 * s, [[0, FACE - 0.001], [0.0008, FACE + 0.0035], [0.0045 * s ** 0.4, FACE + 0.0035], [0.0055 * s ** 0.4, FACE - 0.001]], true), { at: [0, 0.128 + 0.016 * (1 - s), 0] }));
    const lines = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => { const a: V2 = [sx * 0.15, 0.128 + sy * 0.1], b: V2 = [sx * 0.033, 0.1405 + sy * 0.022], turn = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI; return kit.place(kit.bevelBox(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.0035, 0.002, { bevel: 0 }), { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, FACE + 0.0008], rotate: [0, 0, turn] }); });
    const walker = kit.place(kit.extrude([[-0.006, 0], [-0.0025, 0.012], [-0.005, 0.02], [0, 0.029], [0.005, 0.02], [0.0025, 0.012], [0.006, 0]], { depth: 0.0025, bevel: 0, rim: 0 }), { at: [-0.055, 0.052, FACE] });
    const text = [["SAAL", 0.05, -0.052], ["DER TIEFE", 0.04, -0.12]].map(([t, h, y]) => kit.place(facesFront(kit.text7(t as string, { height: h as number, depth: 0.003, bevel: 0, weight: 0.15 })), { at: [0, y as number, FACE] }));
    const small = [[0.3, -0.165], [0.33, -0.188], [0.22, -0.211]].map(([w, y]) => kit.place(kit.bevelBox(w, 0.0065, 0.002, { bevel: 0 }), { at: [0, y, FACE + 0.0008] }));
    const raised = kit.place(kit.merge(...hall, ...lines, walker, ...text, ...small), { at: [0, Y, 0] });
    // Träger: links Scharniere, rechts die Strebe zur Wandplatte
    const hinge = [0.2, -0.2].map((y) => kit.place(kit.lathe([[0, -0.032], [0.0085, -0.03], [0.0085, 0.03], [0, 0.032]], { segments: 7, bevel: 0 }), { at: [-W / 2 + 0.002, Y + y, -0.012] }));
    const [sx, sz] = WALL(0.17, 0.002), brace = kit.tube([[sx, Y - 0.02, sz], [sx + 0.03, Y - 0.02, sz + 0.03], [0.13, Y - 0.02, -0.03], [0.13, Y - 0.02, -0.004]], 0.0065, { bend: 0.03, radial: 6 }), rose = kit.place(kit.lathe([[0, 0.01], [0.018, 0.008], [0.026, 0]], { segments: 9, bevel: 0 }), { at: [sx, Y - 0.02, sz], up: [Math.cos(TURN), 0, Math.sin(TURN)] });
    const screws = kit.rivets([[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]): V3 => [x * (W / 2 - 0.037), Y + y * (H / 2 - 0.037), FACE]), { radius: 0.006, segments: 5 });
    return kit.group(
      kit.mesh(board, "holz-dunkel"), kit.mesh(kit.merge(own(kit.paint(kit.place(rim, { at: [0, Y, 0] }), { wear: 0.6 })), kit.place(thin, { at: [0, Y, 0] }), ...hinge, brace, rose, screws), "messing"),
      kit.mesh(own(kit.paint(raised, { tone: 0.5 })), "papier"),
      kit.hotspot("hotspot-schild-tiefe", kit.place(kit.bevelBox(0.6, 0.68, 0.14, { bevel: 0 }), { at: [0, Y, 0] })), kit.marker("anchor", "schild-tiefe", [0, Y, 0.05], [0, 0, 1]),
    );
  },
});
