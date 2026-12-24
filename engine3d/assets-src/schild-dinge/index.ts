// Museumsschild über der Werkbank: dunkle Tafel mit Messingrand, Zahnrad und Schrift aufgesetzt und in Kupferfarbe gemalt. Hängt an zwei Kordeln unter
// der Fensterbank.
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { cast } from "../siegelpresse/parts.ts";
import { cog } from "../werkbank/clutter.ts";
import { letters } from "./letters.ts";

const W = 0.6, H = 0.3, Y = 2.135, Z = 0.03;

export default defineAsset({
  id: "schild-dinge",
  budget: { triangles: 2000, size: [W, 0.36, 0.05], tolerance: 0.03 },
  build(kit: Kit) {
    kit.ambient({ growth: 0, distance: 0.1 });
    const board = kit.place(kit.extrude(kit.rect(W - 0.006, H - 0.006, 0.026, 3), { depth: 0.016, bevel: 0.003, segments: 1, rim: 0 }), { at: [0, 0, -0.008] });
    const frame = (w: number, h: number, t: number, r: number, depth: number, bevel: number) => kit.extrude({ outline: kit.rect(w, h, r, 2), holes: [kit.rect(w - 2 * t, h - 2 * t, Math.max(0.004, r - t), 2)] }, { depth, bevel, segments: 1, rim: 0 });
    const rim = kit.merge(kit.place(cast(kit, frame(W, H, 0.012, 0.03, 0.024, 0.0025), { wear: 0.9 }), { at: [0, 0, -0.012] }), kit.place(cast(kit, frame(W - 0.052, H - 0.052, 0.0045, 0.016, 0.003, 0), { wear: 0.6 }), { at: [0, 0, 0.0075] }));
    // Zeilen gleich breit gesetzt, darunter klein „Bitte nichts anfassen. Ausnahme: alles.“ als zwei Striche
    const text = (line: string, y: number) => { const { geometry, width } = letters(kit, line, { height: 0.04, depth: 0.004 }); return kit.place(geometry, { at: [-0.082, y, 0.0075], scale: [0.332 / width, 1, 1] }); };
    const small = [[0.21, -0.058], [0.13, -0.078]].map(([l, y]) => kit.place(kit.bevelBox(l, 0.0055, 0.003, { bevel: 0 }), { at: [-0.082 + l / 2, y, 0.009] }));
    const raised = kit.merge(kit.place(cog(kit, 12, 0.074, 0.007), { at: [-0.182, 0, 0.011], rotate: [0, 0, 8] }), text("WERKSTATT", 0.036), text("DER DINGE", -0.028), small);
    const eyes = [-0.2, 0.2], hooks = eyes.map((x): V2 => [x * 1.12, 0.196]);
    const cords = kit.merge(eyes.map((x, i) => kit.tube([[x, H / 2 - 0.018, 0.013], [x * 1.01, H / 2 + 0.004, 0.012], [hooks[i][0], hooks[i][1], 0.006], [x * 1.02, H / 2 + 0.004, -0.002], [x, H / 2 - 0.018, -0.011]], 0.0036, { bend: 0, radial: 4 })));
    const pegs = kit.merge(hooks.map(([x, y]) => kit.tube([[x, y - 0.004, -Z + 0.001], [x, y - 0.004, 0.006], [x, y + 0.008, 0.01]], 0.0032, { bend: 0, radial: 5 })), kit.rivets(eyes.map((x): V3 => [x, H / 2 - 0.018, 0.0075]), { radius: 0.0075, segments: 6 }));
    const g = kit.group(kit.mesh(cast(kit, board, { wear: 0.4 }), "holz-dunkel"), kit.mesh(rim, "messing"), kit.mesh(kit.paint(raised, { tone: 0.35 }), "papier"), kit.mesh(cords, "leder"), kit.mesh(pegs, "nietenstahl"));
    g.position.set(0, Y, Z); g.rotation.set(0.05, 0, -0.006);
    return kit.group(g, kit.hotspot("hotspot-schild-dinge", kit.place(kit.bevelBox(0.7, 0.44, 0.12, { bevel: 0 }), { at: [0, 2.16, 0.06] })), kit.marker("anchor", "schild-dinge", [0, Y, 0.05], [0, 0, 1]));
  },
});
