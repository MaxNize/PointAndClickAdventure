// Logenvorhänge: zwei schwere Bahnen vorn an der offenen Seite des Saals, oben breit, in der Mitte von einer Kordel gerafft. Sie hängen
// vor der Schnittkante der Vorderwand (z 6,60) zur Kamera hin und rahmen das Bild, sobald die Kamera Lio zur Seite folgt.
import { defineAsset, type Kit } from "../kit/index.ts";
import type { DrapeSpec } from "../kit/drape.ts";
import type { V3 } from "../kit/solid.ts";
import { own, WIDTH } from "../buehne-huelle/plan.ts";
import { sheet } from "../buehne-huelle/saal.ts";

const Z = 6.735, TOP = 6.12, TIE = 2.42;
/** Beide verschieden: links lockerer gebunden, rechts hängt die Kordel tiefer und der Stoff ist unten breiter. */
const BASE = { tone: 0.45, top: TOP, z: Z, folds: 5, depth: 0.085, puddle: 0, rows: 12, segments: 10, rings: false, materials: { cloth: "samt", trim: "gold" } } as const;
const LEFT: DrapeSpec = { ...BASE, fixed: 0.05, lead: 0.65, tie: { y: TIE, width: 0.27, below: 0.42 }, seed: "loge-links" };
const RIGHT: DrapeSpec = { ...BASE, fixed: WIDTH - 0.05, lead: WIDTH - 0.65, tie: { y: TIE - 0.09, width: 0.31, below: 0.47 }, seed: "loge-rechts" };

function side(kit: Kit, spec: DrapeSpec) {
  const { cord, tassel, hook } = kit.tieback(spec, { radius: 0.014 }), s = Math.sign(spec.lead - spec.fixed), rosette = kit.lathe([[0, 0.034], [0.012, 0.032], [0.02, 0.022], [0.034, 0.02], [0.042, 0.012], [0.05, 0.01], [0.052, 0]], { segments: 18, bevel: 0 });
  // Rosette am Haken und Schiene, die im Dunkel über dem Bild verschwindet
  const ends: V3[] = [[spec.fixed - s * 0.03, TOP, Z], [spec.lead + s * 0.05, TOP, Z]];
  return [
    ...kit.drape(spec).map(([g, m]) => kit.mesh(g, m, { fade: true })),
    kit.mesh(kit.merge(cord, kit.place(kit.tassel({ length: 0.27, radius: 0.034, seed: spec.seed }), { at: tassel })), "gold", { fade: true }),
    kit.mesh(kit.merge(kit.place(rosette, { at: [hook[0], hook[1], hook[2] - 0.004], up: [0, 0, 1] }), kit.tube(ends, 0.014, { radial: 8 })), "messing", { fade: true }),
  ];
}

/** Glatter Schal neben jeder Bahn, so breit wie die Schnittfläche der Vorderwand. Erst bei breiten Bildern (2,4) sieht man ihn, vorher stand dort ein schwarzer Streifen. */
function wing(kit: Kit, side: -1 | 1) {
  const n = 44, wide = 1.72, xs = Array.from({ length: n + 1 }, (_, i) => (i / n) * wide), ys = Array.from({ length: 9 }, (_, i) => -0.05 + (i / 8) * 7.4);
  const cloth = sheet(xs, ys, undefined, (x, y) => Math.sin(x * 27 + Math.sin(x * 5 + y * 0.35) * 0.9) * (0.034 + 0.012 * Math.sin(x * 9)), 80);
  kit.paint(cloth, { tone: 0.2 });
  kit.paint(cloth, { tone: -0.5, where: ([, , z]) => Math.max(0, -z / 0.046) });
  return kit.mesh(own(kit.place(cloth, { at: [side < 0 ? 0.12 - wide : WIDTH - 0.12, 0, Z - 0.05] })), "samt", { fade: true });
}

export default defineAsset({
  id: "logenvorhaenge",
  budget: { triangles: 13500, size: [WIDTH + 3.2, 7.4, 0.2] },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.22, wall: false });
    return kit.group(...side(kit, LEFT), ...side(kit, RIGHT), wing(kit, -1), wing(kit, 1));
  },
});
