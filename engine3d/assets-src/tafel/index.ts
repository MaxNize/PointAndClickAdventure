// Die Tafel im Lehrsaal: drei Platten Schiefer in einem Eichenrahmen, oben die Zeichen der sieben Metalle, unten die Ablage mit
// Kreide, Schwamm und Lappen, darunter Winkel und Zirkel für den Lehrer. Was darauf steht, sind Raumteile (`pictures.ts`).
// Ursprung: am Boden, 4 cm vor der Wand (so steht sie in base.json), +Z in den Raum.
import type { BufferGeometry } from "three";
import { SIGNS } from "../fenster-rund/signs.ts";
import { defineAsset } from "../kit/index.ts";
import { moulding } from "../kit/joinery.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { sheet } from "../pruefungstisch/netz.ts";
import { smooth } from "../pruefungstisch/spuren.ts";
import { dust, picture, ghost, PICTURES } from "./pictures.ts";

/** Außenmaß des Rahmens, Mitte in der Höhe, Tiefe des Schiefers vor dem Ursprung. Zwischen den Ständern sind 2,605 m frei. */
const BOARD = { w: 2.58, h: 1.62, mid: 2.15, rail: 0.085, face: 0.004, back: -0.036 } as const;
const SEAMS = [-0.402, 0.398];
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const wood = (kit: Kit, g: BufferGeometry, tone: number): BufferGeometry => kit.paintWear(kit.paint(g, { tone }), { amount: 0.5, dirt: 0.5, radius: 0.012 });
/** Aus der Lage auf dem Tisch an die Wand: oben auf dem Tisch wird vorn */
const hang = (kit: Kit, g: BufferGeometry): BufferGeometry => kit.place(g, { rotate: [90, 0, 0], at: [0, BOARD.mid, 0] });

/** Schiefer mit Wischbögen: Der Lappen kommt in der Mitte überall hin, in den Ecken bleibt der Staub von Jahren. */
function slate(kit: Kit): BufferGeometry {
  const { noise } = kit, w = BOARD.w - 2 * BOARD.rail + 0.01, h = BOARD.h - 2 * BOARD.rail + 0.01;
  const g = sheet(kit, {
    at: [0, 0], size: [w, h], tiles: [5, 3], depth: 6, open: 8, uv: (x, z) => [x, -z],
    spot: (x, z) => {
      const y = -z, k = SEAMS.filter((s) => x > s).length, corner = smooth(0.62, 1.05, Math.hypot(x / (w / 2), y / (h / 2)) * 0.86), bow = Math.hypot(x + 0.5 * (k - 1) + 0.3, y + 1.5);
      const swipe = noise(bow * 9, Math.atan2(y + 1.5, x) * 2.2, 3), streak = noise(bow * 60, x * 1.5, 5), gap = Math.min(...SEAMS.map((s) => Math.abs(x - s)));
      const groove = 1 - smooth(0.0015, 0.012, gap), low = smooth(-h / 2 + 0.16, -h / 2, y);
      return { h: -0.003 * groove, wear: 0, dirt: 0.12 + 0.4 * smooth(0.3, 0.8, swipe) * (0.4 + 0.7 * streak) + 0.35 * corner + 0.5 * low * noise(x * 7, 1, 9) + 0.4 * groove, tone: [-0.1, 0.12, -0.02][k]! - 0.5 * groove };
    },
  });
  return own(kit.place(hang(kit, g), { at: [0, 0, BOARD.face] }));
}

/** Zeichen eines Metalls aus Messingdraht, 260 bis 500 Dreiecke */
const inlay = (kit: Kit, name: string, size: number): BufferGeometry => kit.paint(kit.merge(SIGNS[name]!.map((path) => kit.tube(path.filter((_, i) => i % 3 === 0 || i === path.length - 1).map(([x, y]): V3 => [x * size, y * size, 0]), 0.0034, { radial: 4, bend: 0 }))), { wear: 0.75, dirt: 0.1 });

/** Rahmen aus vier Leisten auf Gehrung, dazu Bandeisen und Kopfleiste */
function frame(kit: Kit): { holz: BufferGeometry[]; gusseisen: BufferGeometry[]; messing: BufferGeometry[] } {
  const { w, h, mid, rail, back } = BOARD, top = mid + h / 2;
  const rim = moulding(kit, { w, d: h }, [[0, back], [0, 0.03], [0.008, 0.038], [0.024, 0.038], [0.03, 0.031], [0.062, 0.027], [0.068, 0.02], [rail, 0.013], [rail, back]], { step: 0.14, seed: "tafel" }).map((g) => wood(kit, hang(kit, g), -0.12));
  const crown = moulding(kit, { w: w + 0.05, d: 0.1 }, [[0.022, 0], [0.022, 0.012], [0.006, 0.026], [0, 0.03], [0, 0.044], [0.03, 0.05]], { step: 0.2, seed: "krone" }).map((g) => wood(kit, kit.place(g, { at: [0, top - 0.004, 0.012] }), -0.05));
  const lid = wood(kit, kit.place(kit.board(w - 0.02, 0.01, 0.06, { bevel: 0.002, rim: 0 }), { at: [0, top + 0.042, 0.012] }), -0.2);
  const straps = [-1.12, 1.12].flatMap((x) => [kit.place(kit.bevelBox(0.045, 0.15, 0.006, { segments: 1, rim: 0 }), { at: [x, top - 0.035, 0.041] }), kit.rivets([[x, top - 0.08, 0.044], [x, top - 0.02, 0.044]] as V3[], { radius: 0.008, style: "round" })]);
  const names = Object.keys(SIGNS), signs = names.map((name, i) => kit.place(inlay(kit, name, 0.054), { at: [(i - 3) * 0.26, top - rail / 2 - 0.002, 0.031] }));
  return { holz: [...rim, ...crown, lid], gusseisen: straps, messing: signs.map(own) };
}

/** Ablage mit Lippe, darauf Kreide, Schwamm und Wischer, über der Kante der Lappen. Der Staub liegt, wo die Hand die Kreide sucht. */
function tray(kit: Kit): Partial<Record<"holz" | "gusseisen" | "stein" | "stoff" | "leder", BufferGeometry[]>> {
  const y = BOARD.mid - BOARD.h / 2 - 0.022, random = kit.rng("ablage");
  const dust = (g: BufferGeometry) => kit.paint(g, { dirt: 0.9, tone: 0.9, wear: 0.8, where: ([x, py, z]) => (py > y + 0.008 && z < 0.112 ? 0.75 * kit.noise(x * 9, z * 30, 4) * (1 - Math.min(1, Math.abs(x + 0.25) / 1.4)) : 0) });
  const plank = dust(wood(kit, kit.refine(kit.place(kit.board(2.66, 0.026, 0.15, { bevel: 0.004 }), { at: [0, y, 0.042] }), 0.09), -0.1)), lip = wood(kit, kit.place(kit.board(2.66, 0.03, 0.014, { bevel: 0.004, rim: 0 }), { at: [0, y + 0.018, 0.116] }), 0.05);
  const knee = kit.extrude([[0, 0], [0.13, 0], [0.13, -0.018], [0.05, -0.04], [0.022, -0.075], [0.02, -0.14], [0, -0.14]], { depth: 0.022, bevel: 0.003, segments: 1, rim: 0, center: true }), knees = [-1.05, 0, 1.05].map((x) => kit.place(knee, { at: [x, y - 0.013, -0.036], rotate: [0, -90, 0] }));
  const stick = (x: number, z: number, long: number, turn: number, red = false): BufferGeometry => {
    const g = kit.place(kit.lathe([[0, 0], [0.0062, 0.001], [0.0068, 0.004], [0.0064, long - 0.003], [0.004, long], [0, long]], { segments: 9, bevel: 0 }), { rotate: [90, turn, 0], at: [x, y + 0.0205, z] });
    return own(kit.paint(g, red ? { tone: 1, wear: 0.2 } : { dirt: 1, wear: 0.5 }));
  };
  const sticks = [[-0.62, 0.05, 0.07, 80], [-0.5, 0.07, 0.045, 100], [-0.44, 0.04, 0.06, 65], [-0.2, 0.075, 0.03, 20], [-0.12, 0.05, 0.075, 95], [0.42, 0.06, 0.05, 84], [0.92, 0.055, 0.035, 110]].map(([x, z, l, t]) => stick(x!, z!, l!, t!));
  const crumbs = Array.from({ length: 26 }, () => { const x = -1 + 2 * random(); return own(kit.paint(kit.place(kit.bevelBox(0.006, 0.004, 0.005, { bevel: 0 }), { at: [x * x * Math.sign(x) - 0.25, y + 0.015, 0.02 + 0.08 * random()], rotate: [0, 90 * random(), 0], scale: 0.6 + random() }), { dirt: 1 })); });
  const felt = kit.paint(kit.place(kit.bevelBox(0.14, 0.022, 0.05, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0.63, y + 0.025, 0.062], rotate: [0, 7, 0] }), { dirt: 0.9, tone: 0.6 }), grip = wood(kit, kit.place(kit.board(0.145, 0.022, 0.052, { bevel: 0.007, rim: 0 }), { at: [0.63, y + 0.047, 0.062], rotate: [0, 7, 0] }), 0.4);
  // Lappen über der Kante, unten schwer von nasser Kreide
  const cloth = kit.deform(kit.refine(kit.place(kit.bevelBox(0.2, 0.006, 0.34, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0, 0, 0] }), 0.036), (p) => {
    const s = p.z + 0.17, wave = 0.014 * Math.sin(p.x * 62 + s * 6) * smooth(0.1, 0.2, s), over = Math.max(0, s - 0.115);
    p.x *= 1 - 0.16 * smooth(0.12, 0.34, s); p.z = 0.012 + Math.min(s, 0.115) + 0.006 + wave + p.y * (over > 0 ? 1 : 0); p.y = over > 0 ? 0.012 - over : p.y + 0.012 + 0.006 * kit.noise(p.x * 22, s * 22, 3);
  });
  const rag = own(kit.paint(kit.paint(kit.place(cloth, { at: [0.985, y + 0.026, 0], rotate: [0, 0, 0] }), { tone: 0.6 }), { dirt: 0.8, tone: 1, where: ([x, py]) => 0.7 * kit.noise(x * 25, py * 25, 8) + 0.2 }));
  return { holz: [plank, lip, grip], gusseisen: knees, stein: [...sticks, stick(0.05, 0.065, 0.055, 75, true), ...crumbs], stoff: [rag], leder: [felt] };
}

/** Unter der Ablage: Winkel und Zirkel aus Holz, so groß wie ein Arm */
function tools(kit: Kit): { holz: BufferGeometry[]; messing: BufferGeometry[] } {
  const y = 1.2, square = wood(kit, kit.place(kit.extrude({ outline: [[0, 0], [0.62, 0], [0, -0.36]], holes: [[[0.06, -0.05], [0.06, -0.24], [0.39, -0.05]]] }, { depth: 0.012, bevel: 0.002, segments: 1, rim: 0 }), { at: [-0.95, y, -0.03], rotate: [0, 0, -4] }), 0.45);
  const leg = (turn: number) => wood(kit, kit.place(kit.extrude([[-0.012, 0], [0.012, 0], [0.016, -0.1], [0.006, -0.42], [-0.006, -0.42], [-0.016, -0.1]], { depth: 0.016, bevel: 0.003, segments: 1, rim: 0 }), { at: [0.6, y, -0.03], rotate: [0, 0, turn] }), 0.35);
  const knob = kit.place(kit.lathe([[0, 0], [0.017, 0], [0.019, 0.006], [0.011, 0.013], [0.009, 0.024], [0, 0.026]], { segments: 14, bevel: 0 }), { at: [0.6, y - 0.01, -0.02], rotate: [90, 0, 0] });
  const pegs = [[-0.83, 1.222], [0.6, 1.222]].map(([x, h]) => kit.place(kit.lathe([[0, 0], [0.005, 0], [0.005, 0.03], [0.009, 0.033], [0.007, 0.04], [0, 0.041]], { segments: 8, bevel: 0 }), { at: [x!, h! - 0.012, -0.036], rotate: [90, 0, 0] }));
  return { holz: [square, leg(9), leg(-9)], messing: [knob, ...pegs] };
}

export default defineAsset({
  id: "tafel",
  budget: { triangles: 133000, size: [2.68, 2.22, 0.18], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.18, dirt: 0.2, wall: false, ground: false, growth: 0.12 });
    const front = BOARD.face + 0.0016, { w, h, mid } = BOARD;
    const write = (name: keyof typeof PICTURES) => kit.part(`tafel-${name}`, kit.pivot(`kreide-${name}`, [0, mid, front + 0.0012], kit.mesh(picture(kit, name), "stein", { castShadow: false })), ...(name === "geschichte" ? [kit.pivot("kreide-wisch", [0, mid, front + 0.0006], kit.mesh(dust(kit), "tafel", { castShadow: false }))] : []));
    const goods = [{ tafel: [slate(kit)] }, frame(kit), tray(kit), tools(kit)] as Record<string, BufferGeometry[]>[];
    return kit.group(
      ...goods.flatMap((set) => Object.entries(set).flatMap(([name, list]) => list.map((g) => kit.mesh(g, name as "holz")))),
      kit.pivot("kreide-alt", [0, mid, front], kit.mesh(ghost(kit), "tafel", { castShadow: false })),
      ...(Object.keys(PICTURES) as (keyof typeof PICTURES)[]).map(write),
      kit.hotspot("hotspot-tafel", kit.place(kit.bevelBox(w, h, 0.06, { bevel: 0 }), { at: [0, mid, 0.01] })),
    );
  },
});
