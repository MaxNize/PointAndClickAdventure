// Bindeleim auf dem Prüfungstisch (P-R01): Kegelflasche mit orangem Leim, darin steckt der Spatel. Am Hals ist er übergelaufen
// und hart geworden. Orange statt Gelb wie in der Vorlage: Gold heißt in dieser Welt „leere Seele“.
import type { V2, V3 } from "../kit/index.ts";
import { defineAsset } from "../kit/index.ts";
import { flask } from "../klaerwasser/gefaess.ts";

const LINE: V2[] = [[0.084, 0], [0.093, 0.003], [0.0965, 0.011], [0.0935, 0.024], [0.079, 0.068], [0.0615, 0.12], [0.044, 0.171], [0.0315, 0.207], [0.0265, 0.228], [0.0255, 0.25], [0.0255, 0.29], [0.026, 0.31]];
/** Mantel des Kegels: Radius in dieser Höhe */
const skin = (y: number): number => { const i = Math.max(1, LINE.findIndex(([, at]) => at >= y)), [r0, y0] = LINE[i - 1]!, [r1, y1] = LINE[i]!; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); };

export default defineAsset({
  id: "bindeleim",
  budget: { triangles: 22000, size: [0.2, 0.42, 0.2], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.05, dirt: 0, wall: false });
    // Spatel lehnt innen am Hals, sein Blatt steckt im Leim
    const spatula = kit.merge(
      kit.place(kit.lathe(kit.curve([[0, 0.05], [0.0045, 0.052], [0.0048, 0.16], [0.0062, 0.34], [0.0075, 0.385], [0.006, 0.4], [0, 0.403]], 3), { segments: 14, bevel: 0 }), {}),
      kit.place(kit.bevelBox(0.021, 0.06, 0.004, { bevel: 0.0015 }), { at: [0, 0.035, 0] }),
    );
    const stick = kit.mesh(kit.paintWear(kit.paint(kit.uv(kit.place(spatula, { at: [-0.022, 0.012, 0.004], rotate: [2, 20, -8.5] }), "grain", { along: "y" }), { tone: 0.15 }), { amount: 0.7, radius: 0.01 }), "holz");
    // Zwirn um den Hals und die Nasen, die am Kegel herunterliefen
    const twine = kit.tube(Array.from({ length: 110 }, (_, i): V3 => { const a = i * 0.32, y = 0.244 + i * 0.00021; return [Math.cos(a) * 0.0278, y + 0.0004 * Math.sin(a * 3), Math.sin(a) * 0.0278]; }), 0.0014, { radial: 6 });
    const drips = [[0.4, 0.309, 0.115], [1.75, 0.309, 0.066], [2.3, 0.309, 0.155], [4.6, 0.309, 0.09]].map(([a, from, long], k) => {
      const path = Array.from({ length: 12 }, (_, i): V3 => { const t = i / 11, y = from! - long! * t, bend = a! + 0.05 * Math.sin(t * 5 + k), r = skin(y) + 0.0008; return [Math.cos(bend) * r, y, Math.sin(bend) * r]; });
      return kit.tube(path, 0.0032, { radial: 10, taper: (t) => 0.42 + 0.9 * Math.exp(-((t / 0.13) ** 2)) + 0.25 * t + 0.7 * Math.exp(-(((t - 0.92) / 0.07) ** 2)) });
    });
    const string = kit.mesh(kit.paint(twine, { tone: -0.35, dirt: 0.3 }), "papier"), crust = kit.mesh(kit.merge(...drips), "leuchten-orange");
    crust.userData.glow = 0.16;
    return flask(kit, "bindeleim", { line: LINE, neck: 0.026, top: 0.325, brim: 0.27, inside: "leuchten-orange", extras: [stick, string, crust] });
  },
});
