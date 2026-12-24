// Schattenbrett rechts neben der Werkzeugwand: Jedes Werkzeug hat seinen Umriss, mit Kupferfarbe gemalt. Hammer, Rollgabelschlüssel
// und Winkel hängen davor, die Ölkanne fehlt. Wo sie sonst hängt, ist das Holz hell geblieben.
import type { BufferGeometry } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { BOARD, HANG, hang, hook, panel } from "../werkzeugwand/board.ts";
import { adjustable, hammer, square, type Tool } from "../werkzeugwand/tools.ts";
import { band, canShadow, grow, shadowOf, sheet } from "./silhouette.ts";

const W = 1.188, FROM = 0.92, TO = 1.784;
const px = (x: number, y: number): V2 => [(x - 1101) * 0.006, FROM + (606 - y) * 0.006];
/** Mitte des Bodens der Ölkanne auf der Tafel. */
const CAN = px(1072, 559);

export default defineAsset({
  id: "schattenbrett",
  budget: { triangles: 7000, size: [W, TO - FROM, 0.076], tolerance: 0.02 },
  build(kit: Kit) {
    kit.ambient({ growth: 0.04, distance: 0.18 });
    const at = (x: number, y: number): V3 => [...px(x, y), HANG];
    const tools: [Tool, V3, number][] = [
      [hammer(kit, { length: 0.53, head: 0.168, thick: 0.04 }), at(1026, 487), 0.8], [adjustable(kit, { length: 0.6 }), at(1120, 483), -0.7], [square(kit, { down: 0.545, out: 0.25 }), at(1150, 483), 0.5],
    ];
    const outlines: BufferGeometry[] = [], fills: BufferGeometry[] = [];
    for (const [tool, p] of tools) {
      // Der Umriss klebt gerade auf dem Brett, das Werkzeug hängt immer ein wenig schief davor
      const s = shadowOf(...tool.map(([g]) => kit.place(g, { at: [p[0], p[1], 0] })));
      outlines.push(sheet(band(s, 0.003, 0.0135), BOARD - 0.001, 0.0024)); fills.push(sheet(grow(s, 0.0035), BOARD - 0.001, 0.0016));
    }
    const can = canShadow(kit).translate([CAN[0], CAN[1]]);
    const paint = kit.paint(kit.merge(outlines, sheet(band(can, 0.003, 0.0145), BOARD - 0.001, 0.0024)), { tone: 0.15, wear: 0.1 });
    const bare = kit.paint(sheet(grow(can, 0.0035), BOARD - 0.001, 0.0014), { tone: 0.75, wear: 0.25 });
    paint.userData.painted = bare.userData.painted = true;
    const hooks = [[at(1026, 487), -0.036, -0.0235], [at(1026, 487), 0.036, -0.0235], [at(1120, 483), -0.003, -0.6 + 0.0305], [at(1150, 483), 0.022, 0.0155]] as const;
    const [hx, hy] = [CAN[0] - 0.004, CAN[1] + 0.335];
    return kit.group(
      ...panel(kit, W, FROM, TO, 3, 0.2), kit.mesh(paint, "papier"), kit.mesh(kit.merge(fills), "tafel"), kit.mesh(bare, "holz"),
      // Glimmt kurz, wenn Lio die Kanne aufhebt (world3d/werkstatt/uhr.json, Signal kannenumriss)
      kit.part("kannenumriss", kit.mesh(sheet(band(can, 0.0045, 0.013), BOARD + 0.0016, 0.001), "leuchten-kupfer", { castShadow: false })),
      ...hang(kit, tools),
      kit.mesh(kit.merge(...hooks.map(([p, dx, dy]) => hook(kit, [p[0] + dx, p[1] + dy])), ), "stahl-blank"),
      // Der leere Haken: groß, gebogen und weit genug vorn für den Bauch der Kanne
      kit.mesh(kit.paint(kit.merge(
        kit.tube([[hx, hy + 0.1, BOARD - 0.004], [hx, hy + 0.1, 0.058], [hx, hy + 0.028, 0.06], [hx + 0.012, hy + 0.004, 0.06], [hx + 0.034, hy, 0.06], [hx + 0.056, hy + 0.012, 0.06], [hx + 0.062, hy + 0.034, 0.06]], 0.0052, { bend: 0.014, bendSegments: 3, radial: 8 }),
        kit.place(kit.lathe([[0, 0], [0.016, 0], [0.0145, 0.005], [0, 0.005]], { segments: 12, bevel: 0 }), { at: [hx, hy + 0.1, BOARD - 0.0005], rotate: [90, 0, 0] }),
      ), { wear: 0.7 }), "nietenstahl"),
      kit.marker("anchor", "kannenumriss", [CAN[0], CAN[1] + 0.14, BOARD]),
    );
  },
});
