// Zettel mit einem Nagel an der Kante des vierten Bodens. Die letzte Zeile ist siebenfach unterstrichen. Lesen kann man ihn nur im Buchfenster.
// Ursprung: auf dem Boden vor der Mitte des Regals (z = 0,3 m), 40 cm weiter rechts.
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { sheet } from "../kit/ink.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { LEVELS, SHELF } from "../kellerraum-regal/shelf.ts";

const W = 0.155, H = 0.215, TOP = LEVELS[3] + 0.004, FACE = SHELF.d / 2 - 0.0275;
/** Unten rollt sich das Blatt nach vorn, unten rechts am stärksten */
const curl = (x: number, y: number): number => 0.004 + 0.034 * Math.max(0, (H * 0.42 - y) / H) ** 2.4 * (1 + 1.6 * (x / W));

/** Federstriche als flache Bänder, zwei Dreiecke je Stück: Auf einem Zettel, den man nur im Raum sieht, genügt das */
function strokes(list: readonly (readonly V2[])[], wide: number) {
  const points: number[] = [], index: number[] = [];
  for (const line of list) line.forEach(([x, y], i) => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = ((b[0] - a[0]) / long) * wide, dy = ((b[1] - a[1]) / long) * wide, k = points.length / 3;
    points.push(x - dy, y + dx, 0, x + dy, y - dx, 0);
    if (i > 0) index.push(k - 2, k - 1, k + 1, k - 2, k + 1, k);
  });
  return finish({ points, index }, { crease: 60 });
}

export default defineAsset({
  id: "kellerraum-zettel",
  budget: { triangles: 500, size: [0.16, 0.24, 0.05], tolerance: 0.04 },
  build(kit) {
    kit.ambient({ distance: 0.03, growth: 0, ground: false, wall: false });
    const random = kit.rng("zeilen"), row = (y: number, from: number, to: number): V2[] => Array.from({ length: Math.round((to - from) / 0.0068) + 1 }, (_, i): V2 => [from + i * 0.0068, y + (i % 2 ? 0.0055 : 0) * (0.55 + random() * 0.8) - 0.001 * random()]);
    const lines = [row(0.062, -0.058, 0.03), row(0.042, -0.058, 0.052), row(0.022, -0.058, 0.044), row(-0.014, -0.05, 0.046)], under = Array.from({ length: 7 }, (_, i): V2[] => [[-0.054 + random() * 0.008, -0.022 - i * 0.0042], [0, -0.0225 - i * 0.0042 + (random() - 0.5) * 0.002], [0.046 + random() * 0.012, -0.021 - i * 0.0042]]);
    const hang = (list: (typeof ink)[]) => list.map((g) => kit.place(kit.deform(g, (p) => { p.z += curl(p.x, p.y + H / 2); }), { at: [0, TOP - H / 2 + 0.012, FACE], rotate: [0, 0, -2.5] })), ink = strokes([...lines, ...under], 0.0009);
    const page = kit.paint(kit.paint(sheet(W, H, 0.0006, 2, 6), { tone: 0.5, dirt: 0.12 }), { tone: 0.2, dirt: 0.4, where: ([x, y]) => Math.max(0, Math.max(Math.abs(x) / W, Math.abs(y) / H) - 0.42) * 9 });
    const [paper] = hang([page]), [ink2] = hang([kit.place(ink, { at: [0, 0, 0.0012] })]), nail = cast(kit.place(kit.lathe([[0, 0], [0.0022, 0], [0.0022, 0.007], [0.0055, 0.0075], [0.005, 0.0095], [0, 0.0105]], { segments: 8, bevel: 0 }), { at: [0.004, TOP - 0.008, FACE] as V3, rotate: [90, 0, 0] }), { wear: 0.5 });
    paper!.userData.painted = true; ink2!.userData.painted = true;
    return kit.group(kit.mesh(paper!, "papier"), kit.mesh(ink2!, "tafel", { castShadow: false }), kit.mesh(nail, "gusseisen"), kit.hotspot("hotspot-zettel", kit.place(kit.bevelBox(0.26, 0.32, 0.06, { bevel: 0 }), { at: [0, 1.31, 0.2] })));
  },
});
