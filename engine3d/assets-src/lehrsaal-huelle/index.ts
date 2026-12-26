// Hülle des Lehrsaals: warmer Putz über Getäfel, Ständer und Balken, Dielen mit Kreidekreis, Steine um den Ofen, zwei Stufen für die Bänke.
// Raumfest, Ursprung = Ecke hinten links. Alle Flächen zeigen nach innen, Schatten werfen sie trotzdem.
// Nicht hier: Fenster samt Laibung (`lehrsaal-fenster-*`), Ofen (`athanor`), Türblatt (`tuer-lehrsaal`), Möbel.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { portal } from "../pruefungssaal-huelle/stone.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { plaster, rim, type Patch } from "../zimmer-huelle/plaster.ts";
import { board, niche, notes } from "./clutter.ts";
import { arch, DOOR, FRONT, LAP, NICHE, POST, ROOM, SUNK, WINDOW } from "./measures.ts";
import { chimney, feet, hearth, mortar, nicheStones } from "./stone.ts";
import { ceiling, chalk, floors, frame, wainscot } from "./timber.ts";

const { w: W, h: H } = ROOM;
type Side = "back" | "left" | "right" | "front";
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
const STAND: Record<Side, { at: V3; rotate: V3 }> = {
  back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [W, 0, 0], rotate: [0, -90, 0] },
  left: { at: [0, 0, FRONT], rotate: [0, 90, 0] }, front: { at: [W, 0, FRONT], rotate: [0, 180, 0] },
};
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const wall = (g: BufferGeometry): BufferGeometry => { g.userData.uv = "wall"; return own(g); };
const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
const shift = (line: V2[], x: number, y = 0): V2[] => line.map(([u, v]) => [u + x, v + y]);
const lengthOf = (side: Side) => (side === "back" || side === "front" ? W : FRONT);
/** Seitenwände von der Rückwand aus gezählt, die linke läuft in ihrer Ansicht andersherum */
const alongOf = (side: Side, z: number) => (side === "left" ? FRONT - z : z);
const windows = (grow = 0) => WINDOW.x.map((x) => shift(arch(WINDOW.half, WINDOW.spring, grow, -grow), x, WINDOW.sill));
const doorHole = (grow = 0) => box(DOOR.z - DOOR.half - grow, DOOR.z + DOOR.half + grow, -SUNK * 0.9, DOOR.height + grow);
const nicheAt = (side: Side): number[] => (side === "left" ? NICHE.left : side === "right" ? NICHE.right : []).map((z) => alongOf(side, z));
const nicheHole = (x: number) => shift(arch(NICHE.half, NICHE.spring - NICHE.low), x, NICHE.low);
const holesOf = (side: Side): V2[][] => [...(side === "back" ? windows() : side === "right" ? [doorHole()] : []), ...nicheAt(side).map(nicheHole)];

const PATCHES: Record<Side, Patch[]> = {
  back: [{ at: [7.35, 4.32], r: [0.34, 0.2], seed: "tafel" }, { at: [0.42, 3.5], r: [0.16, 0.3], seed: "ofen" }, { at: [10.2, 3.6], r: [0.4, 0.26], seed: "regal" }],
  left: [{ at: [FRONT - 2.75, 2.5], r: [0.26, 0.36], seed: "russ" }], right: [{ at: [2.2, 3.1], r: [0.3, 0.38], seed: "tuer-saal" }, { at: [4.9, 2.4], r: [0.42, 0.3], seed: "mitte" }], front: [],
};
/** Alter Putz, oft ausgebessert: große Flecken, helle Flicken, Ruß um den Rauchfang, Kreidestaub an der Tafel, blanke Stellen in Schulterhöhe */
function weather(kit: Kit, side: Side, g: BufferGeometry): BufferGeometry {
  const seed = ["back", "left", "right", "front"].indexOf(side) * 7.3 + 2, { noise } = kit, length = lengthOf(side);
  kit.paint(g, { tone: 0.8, where: ([x, y]) => Math.max(0, noise(x * 0.8 + seed, y * 0.9, 0.4) - 0.48) * 2.2 });
  kit.paint(g, { tone: -0.9, where: ([x, y]) => Math.max(0, 0.52 - noise(x * 0.6, y * 0.7 + seed, 1.3)) * 2.2 });
  kit.paint(g, { tone: 0.9, wear: 0.35, where: ([x, y]) => Math.max(0, Math.min(1, (noise(x * 1.7 + seed, y * 2.1, 8) - 0.66) * 14)) * 0.7 });
  kit.paint(g, { wear: 0.4, where: ([x, y]) => Math.max(0, 1 - Math.abs(y - 1.35) / 0.4) * Math.max(0, noise(x * 3, y * 4, seed) - 0.4) * 1.6 });
  kit.paint(g, { tone: -0.8, dirt: 0.4, where: ([x, y]) => Math.max(0, (y - 4.3) / 1.4, 0.7 - x / 0.5, 0.7 - (length - x) / 0.5) * 0.8 });
  const furnace = side === "left" ? FRONT - 1.65 : side === "back" ? -0.4 : -9;
  kit.paint(g, { tone: -1, dirt: 0.7, where: ([x, y]) => Math.max(0, 1 - Math.abs(x - furnace) / (0.8 + Math.max(0, y - 1.6) * 0.35)) * Math.min(1, Math.max(0, (y - 1) / 1.2)) * (0.45 + 0.8 * noise(x * 3.1, y * 0.9, 6)) });
  return wall(kit.paint(g, { dirt: 0.45, tone: -0.5, where: ([x, y]) => Math.max(0, noise(x * 5.2 + seed, y * 0.35, 3) - 0.57) * 3 * Math.min(1, Math.max(0, (y - 1.1) / 1.2)) }));
}

type Parts = { plaster: BufferGeometry[]; bricks: BufferGeometry[]; stone: BufferGeometry[]; wood: BufferGeometry[]; more: Goods[] };
const PAPERS: Partial<Record<Side, Parameters<typeof notes>[1]>> = {
  back: [[6.32, 1.72, 0.2, 0.28, 3], [6.3, 1.36, 0.17, 0.22, -4], [9.52, 2.75, 0.2, 0.27, -3]],
  right: [[2.12, 1.62, 0.24, 0.33, 2], [2.36, 1.98, 0.18, 0.24, -5], [2.42, 1.5, 0.16, 0.22, 4], [4.3, 1.7, 0.3, 0.4, -2], [4.66, 1.8, 0.2, 0.27, 5]],
  left: [[FRONT - 2.75, 1.5, 0.22, 0.3, -3]],
};
function oneWall(kit: Kit, side: Side, parts: Parts): void {
  const stand = (g: BufferGeometry) => Object.assign(kit.place(g, STAND[side]), { userData: { ...g.userData } }), length = lengthOf(side), plain = side === "front";
  const { face, edges, bricks } = plaster(kit, box(-LAP, length + LAP, -SUNK, H + 0.04), holesOf(side), PATCHES[side], plain ? 1.4 : side === "back" ? 0.24 : 0.3);
  parts.plaster.push(stand(weather(kit, side, face)), ...edges.map((g) => stand(wall(g))));
  parts.bricks.push(...bricks.map((g) => stand(wall(kit.paint(g, { tone: -0.4, dirt: 0.25 })))));
  const stops = side === "back" ? POST.x : [];
  const runs = side === "back" ? [0, ...stops].map((x, i) => ({ from: x + (i ? POST.w / 2 : 0), to: (stops[i] ?? W) - (i < stops.length ? POST.w / 2 : 0) })) : side === "right" ? [{ from: 0, to: DOOR.z - DOOR.half - 0.27 }, { from: DOOR.z + DOOR.half + 0.27, to: FRONT }] : [{ from: 0, to: length }];
  if (!plain) parts.wood.push(...wainscot(kit, runs, side).map(stand));
  for (const [i, x] of nicheAt(side).entries()) {
    const hole = nicheHole(x), back = kit.place(sheet(kit, hole, [], 0.2), { at: [0, 0, -NICHE.deep] });
    parts.plaster.push(...[kit.paint(kit.refine(rim(hole, [0.002, -NICHE.deep]), 0.15), { tone: -0.5 }), kit.paint(back, { tone: -0.8 })].map((g) => stand(wall(g))));
    parts.stone.push(...nicheStones(kit, x, i + length).map(stand));
    parts.more.push(put(kit, niche(kit, x, side), STAND[side]));
  }
  if (PAPERS[side]) parts.more.push(put(kit, notes(kit, PAPERS[side]!), STAND[side]));
}

/** Zweite Haut hinter Wänden, Boden und Decke: dicht für die Sonne. Im Türloch hält das Blatt sie ab. */
const skin = (kit: Kit): BufferGeometry[] => [
  kit.place(sheet(kit, box(-1, W + 1, -SUNK, H + 0.3), windows(0.04).map((h) => [...h].reverse()), 9), { at: [0, 0, -WINDOW.depth - 0.03] }),
  kit.place(plate(kit, FRONT + 1.6, H + 0.6), { at: [-NICHE.deep - 0.06, H / 2, FRONT / 2 - 0.3], rotate: [0, 90, 0] }),
  kit.place(sheet(kit, box(-1.1, FRONT + 0.5, -0.3, H + 0.3), [doorHole().reverse()], 9), { at: [W + NICHE.deep + 0.09, 0, 0], rotate: [0, -90, 0] }),
  kit.place(plate(kit, W + 1.6, FRONT + 1.6), { at: [W / 2, -0.09, FRONT / 2 - 0.3], rotate: [-90, 0, 0] }),
  kit.place(plate(kit, W + 1.6, FRONT + 1.6), { at: [W / 2, H + 0.16, FRONT / 2 - 0.3], rotate: [90, 0, 0] }),
].map((g) => own(kit.paint(g, { tone: -1, dirt: 1 })));

export default defineAsset({
  id: "lehrsaal-huelle",
  budget: { triangles: 300000, size: [13, 6.2, 12.4], tolerance: 0.8 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const parts: Parts = { plaster: [], bricks: [], stone: [...feet(kit), ...chimney(kit)], wood: frame(kit), more: [board(kit)] };
    for (const side of ["back", "left", "right", "front"] as const) oneWall(kit, side, parts);
    parts.stone.push(...portal(kit, DOOR.z, DOOR.half, DOOR.height).map((g) => kit.place(g, STAND.right)));
    parts.plaster.push(kit.place(wall(kit.paint(kit.refine(rim(doorHole(), [0.002, -0.2, -DOOR.deep - 0.1]), 0.2), { tone: -0.5 })), STAND.right));
    return kit.group(
      kit.mesh(wall(kit.merge(parts.plaster)), "putz"),
      kit.mesh(wall(kit.merge(parts.bricks)), "ziegel"),
      kit.mesh(own(kit.merge(hearth(kit))), "stein"),
      kit.mesh(own(kit.merge(floors(kit))), "dielen"),
      kit.mesh(own(kit.merge([...ceiling(kit), ...skin(kit)])), "holz-dunkel"),
      // Eigene Knoten: So verdecken aufgesetzte Teile die Flächen dahinter nicht zu schwarzen Flecken.
      kit.pivot("tragwerk", [0, 0, 0], kit.mesh(kit.merge(parts.wood), "holz-dunkel"), kit.mesh(kit.merge([...parts.stone, mortar(kit)]), "stein")),
      kit.pivot("kreide", [0, 0, 0], kit.mesh(own(kit.merge(chalk(kit))), "stein", { castShadow: false })),
      kit.pivot("vorraete", [0, 0, 0], ...shelve(kit, stack(...parts.more))),
      kit.marker("emit", "staub", [4.6, 2, 2.2]),
    );
  },
});
