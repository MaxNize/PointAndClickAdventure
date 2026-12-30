// Der Dienstplan neben dem Tor: ein Blatt auf einem schmalen Brett, mit vier Stiften angeheftet, eine Ecke rollt sich. Lesbar ist nur das
// Wort „Dienstplan“, darunter stehen Zeilen und Spalten aus Strichen. Ursprung: unten in der Mitte, das Brett liegt an den Steinen an.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { paper, pen, ribbons } from "../kit/paper.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const WIDE = 0.35, HIGH = 0.5, SHEET = { w: 0.318, h: 0.455, low: 0.02 } as const;
/** Das Wort füllt die Breite, so ist es schon in der Totale zu ahnen. */
export const TITLE = { text: "Dienstplan", size: 0.029, y: 0.385 } as const;

/** Tabelle: Linien, dazu je Feld ein kurzer Strich statt eines Namens, manche durchgestrichen */
function rows(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("zeilen"), left = -0.138, right = 0.138, top = 0.345, step = 0.029, lines: V2[][] = [], marks: V2[][] = [];
  for (let i = 0; i <= 10; i++) lines.push([[left, top - i * step], [right, top - i * step + 0.002 * (roll() - 0.5)]]);
  for (const x of [left, -0.062, 0.038, right]) lines.push([[x, top], [x + 0.002 * (roll() - 0.5), top - 10 * step]]);
  for (let i = 0; i < 10; i++) for (const [a, b] of [[left, -0.062], [-0.062, 0.038], [0.038, right]] as const) {
    if (roll() < 0.16) continue;
    const y = top - (i + 0.62) * step, from = a + 0.01, to = from + (b - a - 0.02) * (0.45 + 0.5 * roll());
    marks.push(Array.from({ length: 7 }, (_, k): V2 => [from + ((to - from) * k) / 6, y + 0.0032 * (roll() - 0.5)]));
    if (roll() < 0.12) marks.push([[from - 0.004, y - 0.006], [to + 0.004, y + 0.007]]);
  }
  return [ribbons(lines, 0.0007), ribbons(marks, 0.0021)];
}

export default defineAsset({
  id: "rampe-dienstplan",
  budget: { triangles: 14000, size: [WIDE, HIGH, 0.04], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.05, ground: false, wall: false });
    const { page, lay } = paper(kit, {
      wide: SHEET.w, high: SHEET.h, seed: "dienstplan", tone: 0.75, step: 0.014, worn: 0.7, wet: 0.0008, torn: { bottom: 0.006 }, stains: [[0.09, 0.07, 0.035]],
      // Unten rechts löst sich das Blatt vom Brett.
      curl: (x, y) => 0.03 * Math.max(0, x / SHEET.w + 0.5 - y / 0.16 - 0.35) ** 2,
    });
    const up = (g: BufferGeometry) => { g.userData.painted = true; return kit.place(g, { at: [0, SHEET.low, 0.0025] }); }, boards = [0, 1].map((i) => kit.paint(kit.place(kit.board(WIDE, HIGH / 2 - 0.002, 0.014, { bevel: 0.002, segments: 1 }), { at: [0, HIGH * (0.25 + 0.5 * i), -0.006] }), { tone: -0.3 + 0.2 * i, dirt: 0.3, wear: 0.3 }));
    const pins: V3[] = [[-0.145, 0.462, 0.0045], [0.146, 0.46, 0.0045], [-0.146, 0.034, 0.0045], [0.05, 0.032, 0.0055]];
    return kit.group(
      kit.mesh(kit.merge(...boards), "holz-dunkel"),
      finer(kit, "rampe-dienstplan-blatt", 3, kit.mesh(up(page), "papier")),
      kit.mesh(up(lay([pen(kit, [TITLE.text], [0, TITLE.y], { size: TITLE.size, seed: "titel", wide: 0.0034, align: "center", slant: 0.08, hand: 0.05 }), ...rows(kit)])), "tafel", { castShadow: false }),
      kit.mesh(kit.rivets(pins, { radius: 0.0065, segments: 8 }), "nietenstahl"),
      kit.hotspot("hotspot-dienstplan", kit.place(kit.bevelBox(WIDE, HIGH, 0.04, { bevel: 0 }), { at: [0, HIGH / 2, 0.004] })),
    );
  },
});
