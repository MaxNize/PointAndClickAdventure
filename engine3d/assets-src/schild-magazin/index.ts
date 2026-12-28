// Schild neben dem Lageplan: So liest man den Leihzettel. Drei Zeilen mit je einem Zeichen (Buchstabe, Jahr, Regal), ganz unten eine
// winzige. Kein Beispiel, das die Lösung verrät. Ursprung: Wand, Boden, Mitte der Tafel.
import type { BufferGeometry } from "three";
import { drawn, loop, onto, own, parchment, ribbon, write } from "../bibliothek-huelle/pen.ts";
import { studs } from "../kit/fittings.ts";
import { ink } from "../kit/ink.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";

const MID = 1.6, W = 0.72, H = 0.92, ICON = -0.235, TEXT = -0.12;
/** Wörtlich wie Vita es vorliest (`hotspot-schild` in room.json), ein Test vergleicht beide */
export const TITLE = "So liest du deinen Zettel.";
export const ROWS: readonly (readonly string[])[] = [
  ["Zuerst der Buchstabe:", "das Fach, ein Gang", "für jedes."],
  ["Dann das Jahr, in dem", "das Buch geschrieben", "wurde. Gezählt wird ab", "dem Einschlag."],
  ["Zuletzt das Regal."],
];
export const SMALL = "Jahr 0 führen wir nicht. Da hatte niemand eine Hand frei.";
const HEADS = [0.21, -0.015, -0.24] as const;

/** Ein großes A in einem Kästchen wie am Anfang eines Kapitels */
const letter = (kit: Kit, y: number): BufferGeometry[] => [kit.place(ink(kit.text7("A", { height: 0.088, depth: 0.001, weight: 0.17, bevel: 0 })), { at: [ICON, y - 0.044, -0.001] }), ...box(kit, y, 0.072, "a")];
const box = (kit: Kit, y: number, r: number, seed: string): BufferGeometry[] => ([[-r, -r], [r, -r], [r, r], [-r, r]] as V2[]).map(([u, v], i, all) => { const [p, q] = all[(i + 1) % 4]!; return drawn(kit, [ICON + u, y + v], [ICON + p, y + q], 0.0045, `kasten-${seed}-${i}`); });
/** Der Einschlag: ein Stein mit Schweif, darunter Ringe im Boden */
function year(kit: Kit, y: number): BufferGeometry[] {
  const at: V2 = [ICON - 0.012, y - 0.012], tail = (k: number, long: number) => drawn(kit, [at[0] + 0.016 + k * 0.006, at[1] + 0.02 - k * 0.006], [at[0] + 0.016 + k * 0.012 + long, at[1] + 0.02 - k * 0.012 + long], 0.004, `schweif-${k}`);
  const wave = (r: number) => ribbon(Array.from({ length: 13 }, (_, i): V2 => { const a = (i / 12) * Math.PI; return [at[0] + Math.cos(a) * r, y - 0.05 + Math.sin(a) * r * -0.28]; }), 0.0036);
  return [loop(kit, at, 0.019, 0.006, "stein"), loop(kit, at, 0.009, 0.006, "stein-kern"), tail(-1, 0.05), tail(0, 0.07), tail(1, 0.05), wave(0.036), wave(0.056), wave(0.076)];
}
/** Ein Regal mit drei Böden voller Rücken */
function shelf(kit: Kit, y: number): BufferGeometry[] {
  const random = kit.rng("zeichen-regal"), out = box(kit, y, 0.068, "regal"), line = (a: V2, b: V2, wide: number) => ribbon([a, b], wide);
  for (const k of [-0.022, 0.024]) out.push(line([ICON - 0.066, y + k], [ICON + 0.066, y + k], 0.004));
  for (const foot of [-0.066, -0.02, 0.026]) for (let x = -0.056; x < 0.058; x += 0.0125) out.push(line([ICON + x, y + foot], [ICON + x, y + foot + 0.024 + random() * 0.012], 0.006));
  return out;
}
function writing(kit: Kit): BufferGeometry[] {
  const rule = (y: number, i: number) => drawn(kit, [-0.31, y], [0.31, y + 0.002], 0.0026, `linie-${i}`);
  return [
    ...write(kit, TITLE, [0, 0.36], { size: 0.032, align: "center", max: 0.61, wide: 0.14 }), rule(0.325, 0), rule(0.1, 1), rule(-0.128, 2), rule(-0.352, 3),
    ...letter(kit, HEADS[0]), ...year(kit, HEADS[1]), ...shelf(kit, HEADS[2]),
    ...ROWS.flatMap((row, i) => row.flatMap((text, k) => write(kit, text, [TEXT, HEADS[i]! + (row.length - 1) * 0.0245 - 0.01 - k * 0.049], { size: 0.0225, max: 0.43 }))),
    ...write(kit, SMALL, [0, -0.392], { size: 0.0095, align: "center", max: 0.6, wide: 0.13 }),
  ];
}
/** Rahmen aus vier Leisten mit überstehenden Enden, oben ein Brett als Dach */
function rahmen(kit: Kit): BufferGeometry[] {
  const bar = (long: number, tone: number, i: number) => plankOf(kit, 0.055, long, 0.042, { rows: 8, bevel: 0.007, hewn: i + 11, tone });
  const back = kit.place(plankOf(kit, W + 0.03, H + 0.03, 0.014, { rows: 1, bevel: 0.002, tone: -0.5 }), { at: [0, MID, 0.009] });
  return [back, ...[-1, 1].map((s) => kit.place(bar(1.08, -0.05 * s, s), { at: [s * (W / 2 + 0.018), MID, 0.026] })), ...[-1, 1].map((s) => lying(kit, bar(0.9, 0.05, s + 3), [0, MID + s * (H / 2 + 0.018), 0.031])), lying(kit, plankOf(kit, 0.024, 0.94, 0.075, { rows: 8, bevel: 0.006, tone: 0.1 }), [0, MID + 0.552, 0.038])];
}

export default defineAsset({
  id: "schild-magazin",
  budget: { triangles: 11000, size: [0.94, 1.13, 0.08], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.12, detail: 0, ground: false, wall: true });
    const up = (g: BufferGeometry) => own(kit.place(g, { at: [0, MID, 0.02] })), nails = [-1, 1].flatMap((s) => [-1, 1].map((v): readonly [V3, V3] => [[s * (W / 2 + 0.018), MID + v * (H / 2 + 0.018), 0.053], [0, 0, 1]]));
    return kit.group(
      kit.mesh(up(parchment(kit, W, H, 8, -0.6)), "papier"), kit.pivot("schrift", [0, 0, 0], kit.mesh(up(onto(kit, W, H, 8, writing(kit))), "tafel", { castShadow: false })),
      kit.mesh(own(kit.merge(rahmen(kit))), "holz-dunkel"), kit.mesh(own(kit.paint(studs(nails, 0.009), { tone: -0.3, dirt: 0.4 })), "messing"),
      kit.hotspot("hotspot-schild", kit.place(kit.bevelBox(0.92, 1.14, 0.09, { bevel: 0, rim: 0 }), { at: [0, MID, 0.045] })),
    );
  },
});
