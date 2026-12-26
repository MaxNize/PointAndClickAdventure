// Lagertür: Brettertür mit Beschlägen aus drei Generationen, rund ums Schloss dicke alte Leimspuren. Zu: warmes Licht im Spalt und im
// Schlüsselloch, dahinter das Auge des Professors. Offen schlägt sie nach links ins Zimmer auf. Ursprung: Mitte der Schwelle an der Wand.
// Das Schlüsselloch bleibt neutral: ein Loch mit Schlitz nach unten (Regeln in docs/licht-professorenzimmer.md).
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { bead } from "../kit/mend.ts";
import { edges, own } from "../kit/doorway.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { eye } from "./eye.ts";

/** Türblatt: halbe Breite, Unter- und Oberkante, Vorder- und Rückseite. `hinge` ist die Achse links vorn. */
export const DOOR = { half: 0.47, low: 0.02, top: 2.055, front: 0.085, back: 0.04, hinge: [-0.475, 0, 0.082] } as const;
/** Mitte des Schlüssellochs, wie im Graukasten */
export const HOLE: V3 = [0.34, 1.05, 0.0995];
const { front: F, back: B, half: X, low: Y0, top: Y1 } = DOOR, MID = (F + B) / 2, THICK = F - B, HOLLOW = { x0: 0.285, x1: 0.395, y0: 0.965, y1: 1.115 };

function planks(kit: Kit): BufferGeometry[] {
  const random = kit.rng("bretter-lagertuer"), out: BufferGeometry[] = [], cuts = [-X, -0.27, -0.09, 0.1, HOLLOW.x0, HOLLOW.x1, X];
  const board = (a: number, b: number, lo: number, hi: number, tone: number) => {
    const g = kit.place(kit.refine(kit.board(b - a - 0.004, hi - lo, THICK, { bevel: 0.005, segments: 1, rim: 0, tone: 0 }), 0.2), { at: [(a + b) / 2, (lo + hi) / 2, MID + (random() - 0.5) * 0.004] });
    kit.paint(g, { tone, wear: 0.15 });
    kit.paint(g, { wear: 0.7, tone: 0.5, where: ([x, y]) => Math.max(0, 1 - Math.hypot(x - 0.36, (y - 1.05) * 0.7) / 0.26) * (0.4 + 0.8 * kit.noise(x * 14, y * 9, 2)) });
    kit.paint(g, { dirt: 0.6, tone: -0.5, where: ([x, y]) => Math.max(0, 1 - y / 0.4) * (0.4 + 0.8 * kit.noise(x * 9, y * 14, 7)) });
    out.push(own(edges(kit, g, 0.7)));
  };
  for (const [i, a] of cuts.slice(0, -1).entries()) {
    const b = cuts[i + 1], tone = -0.25 + random() * 0.6;
    if (i === 4) { board(a, b, Y0, HOLLOW.y0, tone); board(a, b, HOLLOW.y1, Y1, tone); } else board(a, b, Y0, Y1, tone);
  }
  // Dahinter dicht, sonst fiele Licht durch die Fugen. Querleisten hinten, eine Leiste vorn quer über den Sprung im zweiten Brett
  out.push(kit.paint(kit.place(kit.bevelBox(2 * X - 0.02, Y1 - Y0 - 0.02, 0.004, { bevel: 0 }), { at: [0, (Y0 + Y1) / 2, B - 0.001] }), { tone: -1 }));
  for (const y of [0.35, 1.75]) out.push(kit.place(kit.board(2 * X - 0.1, 0.14, 0.02, { bevel: 0.004, segments: 1 }), { at: [0, y, B - 0.01] }));
  out.push(own(edges(kit, kit.place(kit.board(0.44, 0.075, 0.018, { bevel: 0.005, segments: 1, tone: 0.8 }), { at: [-0.17, 0.62, F + 0.008], rotate: [0, 0, 7] }), 1)));
  return out;
}
function frame(kit: Kit): BufferGeometry[] {
  const post = (w: number, h: number, at: V3, tone: number) => own(edges(kit, kit.paint(kit.place(kit.refine(kit.board(w, h, 0.26, { bevel: 0.01, segments: 1, tone: 0 }), 0.25), { at }), { tone, wear: 0.2 }), 0.7));
  // Anschlag hinter dem Blatt, sonst steht neben ihm eine haarfeine Lichtlinie
  const stops = [-1, 1].map((s) => own(kit.place(kit.board(0.05, 2.04, 0.018, { bevel: 0.003, segments: 1, rim: 0, tone: 0 }), { at: [s * 0.465, 1.04, 0.012] })));
  return [post(0.12, 2.26, [-0.54, 1.13, 0.01], -0.2), post(0.12, 2.26, [0.54, 1.13, 0.01], -0.05), post(1.24, 0.13, [0, 2.135, 0.015], -0.1), post(1.0, 0.028, [0, 0.0, 0.01], 0.3), ...stops];
}
/** Drei Generationen: geschmiedete Langbänder, ein Messingband, unten ein aufgenietetes Blech. Dazu zwei Schlösser übereinander. */
function metal(kit: Kit) {
  const iron: BufferGeometry[] = [], brass: BufferGeometry[] = [], plate = (points: V2[], depth: number, at: V3, holes: V2[][] = []) => kit.place(kit.extrude({ outline: points, holes }, { depth, bevel: 0.0018, segments: 1, rim: 0 }), { at });
  const strap: V2[] = [[-0.46, -0.024], [0.12, -0.014], [0.17, -0.034], [0.21, -0.012], [0.27, 0], [0.21, 0.012], [0.17, 0.034], [0.12, 0.014], [-0.46, 0.024]];
  iron.push(plate(strap, 0.007, [0, 1.78, F]), kit.rivets([-0.42, -0.3, -0.15, 0, 0.1].map((x): V3 => [x, 1.78, F + 0.007]), { radius: 0.009, segments: 7 }));
  iron.push(plate(kit.rect(0.36, 0.2, 0.012) as V2[], 0.004, [-0.28, 0.27, F]), kit.rivets([-0.43, -0.34, -0.22, -0.13].flatMap((x) => [0.19, 0.35].map((y): V3 => [x, y, F + 0.004])), { radius: 0.006, segments: 6 }));
  brass.push(plate([[-0.46, -0.04], [-0.3, -0.04], [-0.26, 0], [-0.3, 0.04], [-0.46, 0.04]], 0.005, [0, 1.05, F]), kit.rivets([-0.42, -0.35].flatMap((x) => [1.03, 1.07].map((y): V3 => [x, y, F + 0.005])), { radius: 0.005, segments: 6 }));
  for (const y of [0.27, 1.05, 1.78]) (y === 1.05 ? brass : iron).push(kit.place(kit.lathe([[0, 0], [0.013, 0], [0.0145, 0.005], [0.0145, 0.095], [0.013, 0.1], [0, 0.1]], { segments: 12, bevel: 0 }), { at: [DOOR.hinge[0], y - 0.05, DOOR.hinge[2]] }));
  // Altes Schlossblech, zu groß und schief, darauf das heutige mit dem Loch
  iron.push(plate([[-0.085, -0.15], [0.08, -0.15], [0.09, 0.12], [0.06, 0.17], [-0.09, 0.16]], 0.004, [HOLE[0] - 0.005, 1.035, F], [key(0.012)]));
  brass.push(plate([[-0.06, -0.1], [0.06, -0.1], [0.064, 0], [0.06, 0.09], [0, 0.108], [-0.06, 0.09], [-0.064, 0]], 0.005, [HOLE[0], 1.035, F + 0.0042], [key(0)]));
  brass.push(kit.rivets([[-0.048, -0.086], [0.048, -0.086], [-0.048, 0.078], [0.048, 0.078]].map(([x, y]): V3 => [HOLE[0] + x, 1.035 + y, F + 0.009]), { radius: 0.0045, segments: 7 }));
  // Ring zum Ziehen, weit unter dem Loch, damit er das Auge nie verdeckt
  iron.push(kit.place(kit.lathe([[0, 0], [0.026, 0], [0.022, 0.008], [0, 0.012]], { segments: 16, bevel: 0 }), { at: [0.34, 0.86, F], rotate: [90, 0, 0] }), kit.tube(kit.circle(0.045, 24).map(([x, y]): V3 => [0.34 + x, 0.822 + y, F + 0.02 - y * 0.12]), 0.0065, { radial: 7, closed: true }));
  return { iron: own(kit.paint(kit.merge(iron), { tone: -0.2, dirt: 0.4, wear: 0.2 })), brass: kit.paint(kit.merge(brass), { wear: 0.55, dirt: 0.35 }) };
}
/** Loch mit Schlitz nach unten, im Uhrzeigersinn, um die Mitte des Blechs */
function key(grow: number): V2[] {
  const r = 0.033 + grow, w = 0.0125 + grow, low = -0.05 - grow, a0 = Math.asin(w / r), n = 24, cy = 0.015;
  const round = Array.from({ length: n + 1 }, (_, i): V2 => { const a = -Math.PI / 2 - a0 - ((2 * Math.PI - 2 * a0) * i) / n; return [Math.cos(a) * r * 1.12, cy + Math.sin(a) * r]; });
  return [[w, low], [-w, low], ...round];
}
/** Leim rund ums Schloss und quer durch die Bretter: wie oft diese Tür schon geflickt wurde */
function glue(kit: Kit): BufferGeometry {
  const random = kit.rng("leim-lagertuer"), lines: V3[][] = [];
  const around = (grow: number, from: number, to: number) => Array.from({ length: 31 }, (_, i): V3 => { const a = from + ((to - from) * i) / 30; return [HOLE[0] - 0.005 + Math.cos(a) * (0.093 + grow) * (1 + 0.12 * Math.sin(a * 5)), 1.04 + Math.sin(a) * (0.165 + grow), F + 0.002]; });
  lines.push(around(0, 0.3, 6.1), around(0.022, 2.2, 5.4), around(0.045, 3.4, 5));
  for (let i = 0; i < 7; i++) { const x = 0.25 + random() * 0.16, y = 0.88 - random() * 0.03; lines.push([[x, y, F + 0.001], [x + 0.004, y - 0.05 - random() * 0.13, F + 0.001]]); }
  lines.push([[-0.2, 0.48, F + 0.001], [-0.17, 0.72, F + 0.001], [-0.2, 0.98, F + 0.001], [-0.16, 1.3, F + 0.001]], [[0.02, 1.98, F + 0.001], [0, 1.86, F + 0.001], [0.03, 1.6, F + 0.001]]);
  return kit.paint(kit.merge(lines.map((l, i) => bead(kit, l, { r: i < 3 ? 0.0095 : 0.0065, high: 0.65, low: 0.2, step: i < 3 ? 0.014 : 0.03, uneven: 0.8, seed: i, sides: i < 3 ? 8 : 5 }))), { tone: -0.5, dirt: 0.1, wear: 0.1 });
}
/** Warmes Licht aus dem Lager: unter der Tür und hinter dem Schlüsselloch */
function gaps(kit: Kit): Object3D {
  const strip = kit.place(kit.refine(kit.bevelBox(2 * X - 0.02, 0.016, 0.004, { bevel: 0 }), 0.06), { at: [0, 0.0235, 0.036] }), back = kit.place(kit.bevelBox(0.106, 0.146, 0.002, { bevel: 0 }), { at: [HOLE[0], 1.04, B + 0.003] });
  const g = kit.paintColor(kit.merge(strip, back), "#c98440", { occlusion: 0 });
  kit.paintColor(g, "#5a2c12", { occlusion: 0, where: ([x, y]) => (y < 0.5 ? Math.max(0, kit.noise(x * 9, 1, 1) - 0.35) * 1.6 : 0) });
  return kit.part("lagertuer-zu", kit.mesh(g, "bild", { castShadow: false }));
}

export default defineAsset({
  id: "lagertuer",
  budget: { triangles: 35000, size: [1.24, 2.26, 0.3], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.16, growth: 0.1, detail: 0.1, ground: true, wall: false });
    const { iron, brass } = metal(kit), [hx, hy, hz] = DOOR.hinge, local = (g: BufferGeometry) => Object.assign(kit.place(g, { at: [-hx, -hy, -hz] }), { userData: { ...g.userData } });
    return kit.group(
      kit.mesh(kit.merge(frame(kit)), "holz-dunkel"),
      kit.pivot("lagertuer", [hx, hy, hz], kit.mesh(local(own(kit.merge(planks(kit)))), "holz-dunkel"), kit.mesh(local(iron), "gusseisen"), kit.mesh(local(brass), "messing"), kit.mesh(local(glue(kit)), "papier", { castShadow: false })),
      gaps(kit), kit.part("auge", ...eye(kit, [HOLE[0] - 0.006, HOLE[1] - 0.002, 0.045])),
      kit.hotspot("hotspot-lagertuer", kit.place(kit.bevelBox(0.99, 2.11, 0.13, { bevel: 0 }), { at: [0, 1.03, 0.05] })),
    );
  },
});
