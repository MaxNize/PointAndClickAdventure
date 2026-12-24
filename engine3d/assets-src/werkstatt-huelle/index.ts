// Hülle der Werkstatt: Wände, Dielen, Decke, Tragwerk, Vorderwand. Raumfest, Ursprung = Ecke hinten links.
// Alle Flächen zeigen nach innen, von außen sieht man hindurch. Schatten werfen sie trotzdem, weil three dafür die
// Rückseiten nimmt. Nicht hier: Fenster (`bogenfenster`), Rohre, Türbogen und Türblatt.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { windowHole } from "../bogenfenster/measures.ts";
import { ceilingBoards, floorBoards, nails } from "./floor.ts";
import { asMortar, masonry, sheet, type Mason } from "./masonry.ts";
import { APRON, DOOR, FLUSH, FRONT, HUNG, LAP, ROOM, SUNK } from "./measures.ts";
import { box, frontTimber } from "./relief.ts";
import { plate, SIDE_POSTS, timber } from "./timber.ts";

const { w: W, d: D, h: H } = ROOM;
type Side = "back" | "left" | "right" | "front";
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum. */
const STAND: Record<Side, { at: V3; rotate: V3 }> = { back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [W, 0, 0], rotate: [0, -90, 0] }, left: { at: [0, 0, D], rotate: [0, 90, 0] }, front: { at: [W, 0, FRONT], rotate: [0, 180, 0] } };
const inside = (boxes: readonly (readonly [number, number, number, number])[], flip = false) => (x: number, y: number) => boxes.some(([a, b, lo, hi]) => { const t = flip ? D - x : x; return t > a - 0.14 && t < b + 0.14 && y > lo - 0.06 && y < hi + 0.06; });

const arch = windowHole();
const WALLS: Record<Side, Omit<Mason, "seed"> & { hole?: V2[] }> = {
  back: {
    size: [W, H], hole: arch.outline, calm: (x, y) => !arch.clear(x, y) || inside(HUNG.back)(x, y),
    missing: [[8.62, 3.18, 0.5], [8.42, 3.02, 0], [1.18, 0.62, 0.5], [2.35, 0.95, 0], [2.2, 1.12, 0.6], [6.42, 1.32, 0.55], [7.95, 2.35, 0]],
    restless: [[8.6, 3.1, 0.75], [1.5, 0.8, 0.8], [2.2, 1.1, 0.5], [0.6, 3.2, 0.7], [6.35, 1.3, 0.45], [7.9, 2.2, 0.6], [7.6, 3.6, 0.5]],
  },
  left: { size: [D, H], calm: inside(HUNG.left, true), missing: [[1.1, 2.9, 0], [1.32, 3.06, 0.5], [0.9, 1.5, 0.6]], restless: [[1.2, 2.95, 0.7], [0.8, 1.4, 0.6], [4.6, 3.2, 0.6]] },
  right: { size: [D, H], hole: undefined, calm: (x, y) => inside(HUNG.right)(x, y) || Math.abs(x - SIDE_POSTS.z) < 0.24, missing: [[2.72, 2.62, 0], [2.52, 2.46, 0.6], [4.32, 1.5, 0.5], [4.1, 1.33, 0]], restless: [[2.7, 2.6, 0.6], [4.2, 1.45, 0.65], [4.7, 3.3, 0.5], [0.5, 3.5, 0.5]] },
  front: { size: [W, H], calm: () => true, missing: [], restless: [] },
};

/** Verwitterung: große, schwache Flecken, Ruß unter der Decke, Feuchte am Boden. `x` läuft wie im Raum. */
function weather(kit: Kit, side: Side, g: BufferGeometry): BufferGeometry {
  const { noise } = kit, seed = ["back", "left", "right", "front"].indexOf(side) * 9.7;
  const patch = (x: number, y: number) => noise(x * 0.55 + seed, y * 0.8, 0.3);
  kit.paint(g, { tone: 0.32, where: ([x, y]) => Math.max(0, patch(x, y) - 0.55) * 2 });
  kit.paint(g, { tone: -0.5, where: ([x, y]) => Math.max(0, 0.45 - patch(x, y)) * 1.8 });
  kit.paint(g, { dirt: 0.5, tone: -0.55, where: ([, y]) => Math.max((0.55 - y) / 0.6, (y - 3.75) / 0.7, 0) * 0.85 });
  // Seitenwände schauen das Fenster an und wären sonst heller als die Rückwand (Original: Rand violett und dunkel).
  if (side === "right") kit.paint(g, { tone: -1, dirt: 0.42, where: ([x, y]) => Math.min(1, 0.62 + x * 0.1 + Math.abs(y - 2.2) * 0.06) });
  if (side === "left") kit.paint(g, { tone: -0.9, dirt: 0.35, where: ([x]) => Math.min(1, 0.5 + (D - x) * 0.08) });
  g.userData.painted = true;
  return g;
}

/** Sockel aus drei vorstehenden Reihen mit schräger Kante und Fußleiste, unterbrochen, wo Möbel bündig stehen. */
function plinth(kit: Kit, side: Exclude<Side, "front">): { stone: BufferGeometry[]; wood: BufferGeometry[] } {
  const length = side === "back" ? W : D, start = 0.2, gaps = FLUSH[side].map(([a, b]) => (side === "left" ? [D - b, D - a] : [a, b])), runs: V2[] = [];
  let from = side === "left" ? -APRON : start;
  for (const [a, b] of gaps) { runs.push([from, a]); from = b; }
  runs.push([from, side === "right" ? FRONT : length - start]);
  const deep = 0.026, top = 0.249, stone = runs.flatMap(([a, b]) => {
    const face = sheet(kit, box(a, b, -SUNK, top - 0.012), [], 0.5), cap = sheet(kit, box(a, b, 0, 0.034), [], 0.9);
    return [kit.place(face, { at: [0, 0, deep] }), kit.place(asMortar(cap), { at: [0, top - 0.014, deep], rotate: [-52, 0, 0] })];
  });
  const wood = runs.map(([a, b]) => kit.place(kit.board(b - a, 0.09, 0.02, { bevel: 0.006, rim: 0 }), { at: [(a + b) / 2, 0.045, deep + 0.009] }));
  return { stone: stone.map((g) => { g.userData.painted = true; return g; }), wood: wood.map((g) => kit.paint(g, { tone: -0.3 })) };
}

export default defineAsset({
  id: "werkstatt-huelle",
  budget: { triangles: 40000, size: [13.2, 10.4, 8], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.45, growth: 0.06, detail: 0.2, ground: false, wall: false });
    const walls: BufferGeometry[] = [], relief: BufferGeometry[] = [], woodwork: BufferGeometry[] = [], stand = (side: Side, g: BufferGeometry) => { const o = kit.place(g, STAND[side]); Object.assign(o.userData, { uv: g.userData.uv, painted: g.userData.painted }); return o; };
    for (const side of ["back", "left", "right", "front"] as const) {
      const { hole, ...mason } = WALLS[side], [width] = mason.size, { holes, bricks, pockets } = masonry(kit, { ...mason, seed: side });
      const outline: V2[] = side === "right"
        ? [[-LAP, -SUNK], [DOOR.from, -SUNK], [DOOR.from, DOOR.height], [DOOR.to, DOOR.height], [DOOR.to, -SUNK], [FRONT + LAP, -SUNK], [FRONT + LAP, H + 0.04], [-LAP, H + 0.04]]
        : box(side === "left" ? -APRON - LAP : -LAP, width + LAP, -SUNK, H + 0.04);
      walls.push(stand(side, weather(kit, side, sheet(kit, outline, [...holes, ...(hole ? [hole] : [])], side === "front" ? 1.3 : 0.62))));
      relief.push(...pockets.map((g) => stand(side, g)));
      const dim = side === "right" ? -0.85 : side === "left" ? -0.65 : 0;
      relief.push(...bricks.map((g) => stand(side, dim ? kit.paint(g, { tone: dim, dirt: 0.3, where: () => 0.8 }) : g)));
      if (side === "front") continue;
      const foot = plinth(kit, side);
      relief.push(...foot.stone.map((g) => stand(side, kit.paint(g, { tone: side === "back" ? -0.55 : -1, dirt: 0.4, where: () => 0.85 }))));
      woodwork.push(...foot.wood.map((g) => stand(side, g)));
    }
    const boards = floorBoards(kit), t = timber(kit);
    // Unterboden und Dach: dicht für die Sonne, zeigen nach innen und sind durch die Fugen dunkel. Rechts enden sie 3 cm hinter der Rotundenwand.
    const under = kit.place(plate(kit, W + 0.87, FRONT + 0.8), { at: [W / 2 - 0.065, -0.03, FRONT / 2 - 0.2], rotate: [-90, 0, 0] }), roof = kit.place(plate(kit, W + 0.87, FRONT + 0.8), { at: [W / 2 - 0.065, H + 0.13, FRONT / 2 - 0.2], rotate: [90, 0, 0] });
    // Zweite Haut 15 cm dahinter. Ohne sie fiele in den Ecken ein heller Strich Sonne durch, weil eine Wand ohne Dicke ihren
    // eigenen Rand nicht beschattet.
    const skin = [kit.place(sheet(kit, box(-LAP, W + LAP, -SUNK, H + 0.14), [box(3.4, 6.2, 2.35, 4.2)], 9), { at: [0, 0, -0.15] }), kit.place(plate(kit, FRONT + 0.6, H + 0.22), { at: [-0.15, H / 2 + 0.03, FRONT / 2], rotate: [0, 90, 0] })];
    // Schnittflächen zur Kamera. Rechts nur bis zur Rotunde, die bei x 11,4 beginnt.
    const cut = ([x0, x1, y0, y1]: number[]) => kit.place(plate(kit, x1 - x0, y1 - y0), { at: [(x0 + x1) / 2, (y0 + y1) / 2, D] });
    return kit.group(
      kit.mesh(masonryOf(kit.merge(walls)), "ziegel"),
      // Als `pivot:`, damit Steine die Wand nicht verdecken: Wandpunkte hinter einem Stein würden sonst schwarze Flecken.
      kit.pivot("steine", [0, 0, 0], kit.mesh(masonryOf(kit.merge(relief)), "ziegel")),
      kit.mesh(own(kit.merge(boards.map((b) => b.geometry))), "dielen"),
      kit.mesh(own(nails(kit, boards)), "eisen-matt", { castShadow: false }),
      kit.mesh(own(kit.merge(ceilingBoards(kit))), "holz-dunkel"),
      kit.mesh(own(kit.paint(kit.merge(under, roof, ...skin), { tone: -1, dirt: 1 })), "holz-dunkel"),
      kit.mesh(kit.merge([...t.wood, ...woodwork]), "holz-dunkel"),
      kit.pivot("vorderwand", [0, 0, 0], kit.mesh(own(kit.merge(frontTimber(kit, [W, H]).map((g) => kit.place(g, STAND.front)))), "holz-dunkel")),
      kit.mesh(kit.merge(t.iron), "gusseisen"),
      kit.mesh(kit.merge(t.bolts), "messing", { castShadow: false }),
      kit.mesh(kit.merge([[-2, 0, -3, H + 3], [W, W + 1.6, -3, H + 3], [0, W, H, H + 3], [0, W, -3, 0]].map(cut)), "schnitt"),
      kit.marker("emit", "staub", [W / 2, 1.8, D / 2]),
    );
  },
});
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Verband und Bemalung sind schon gesetzt, `merge` vergisst das. */
const masonryOf = (g: BufferGeometry): BufferGeometry => { g.userData.uv = "wall"; return own(g); };
