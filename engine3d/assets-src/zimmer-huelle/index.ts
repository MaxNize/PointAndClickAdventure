// Hülle des Zimmers: verputzte Wände mit Fachwerk und Getäfel, zwei Nischen, Dielen, Balkendecke. Raumfest, Ursprung = Ecke
// hinten links. Alle Flächen zeigen nach innen, Schatten werfen sie trotzdem (three nimmt dafür die Rückseiten).
// Nicht hier: Fenster samt Laibung (`fenster-rund`) und Türblatt (`tuer-zimmer`).
import type { BufferGeometry } from "three";
import { capsule, WINDOW } from "../fenster-rund/measures.ts";
import { DOORWAY as DOOR_WALL } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { nails } from "../werkstatt-huelle/floor.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { DOOR, FRONT, HEAD, LAP, NICHE, nicheOutline, POSTS, ROOM, SUNK } from "./measures.ts";
import { plaster, rim, uneven, type Patch } from "./plaster.ts";
import { certificates, ghosts, nailsLeft, reginasNiche } from "./story.ts";
import { ceiling, dado, floor, frame } from "./timber.ts";

const { w: W, h: H } = ROOM;
type Side = "back" | "left" | "right" | "front";
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
const STAND: Record<Side, { at: V3; rotate: V3 }> = {
  back: { at: [0, 0, 0], rotate: [0, 0, 0] },
  right: { at: [W, 0, 0], rotate: [0, -90, 0] },
  left: { at: [0, 0, FRONT], rotate: [0, 90, 0] },
  front: { at: [W, 0, FRONT], rotate: [0, 180, 0] },
};
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const wall = (g: BufferGeometry): BufferGeometry => { g.userData.uv = "wall"; return own(g); };
const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];

export const PATCHES: Record<Side, Patch[]> = {
  back: [{ at: [2.98, 2.62], r: [0.3, 0.17], seed: "fenster" }, { at: [1.72, 1.12], r: [0.17, 0.2], seed: "bett" }, { at: [5.5, 2.5], r: [0.34, 0.24], seed: "ecke" }],
  left: [{ at: [5.75, 1.6], r: [0.2, 0.4], seed: "tuer" }],
  right: [{ at: [0.55, 1.35], r: [0.22, 0.34], seed: "regina" }],
  front: [],
};
const windowHole = (grow = 0): V2[] => capsule(grow).map(([x, y]) => [x + WINDOW.x, y + WINDOW.sill]);

/** Alter Putz: große Flecken, oben und in den Ecken dunkler, über dem Nachttisch die Rußfahne vieler Lampen */
function weather(kit: Kit, side: Side, g: BufferGeometry): BufferGeometry {
  const seed = ["back", "left", "right", "front"].indexOf(side) * 7.3 + 2, { noise } = kit, length = side === "back" ? W : FRONT;
  kit.paint(g, { tone: 0.7, where: ([x, y]) => Math.max(0, noise(x * 0.9 + seed, y * 1.1, 0.4) - 0.5) * 2 });
  kit.paint(g, { tone: -0.9, where: ([x, y]) => Math.max(0, 0.52 - noise(x * 0.7, y * 0.9 + seed, 1.3)) * 2 });
  kit.paint(g, { tone: -0.8, dirt: 0.35, where: ([x, y]) => Math.max(0, (y - 2.35) / 0.7, 0.8 - x / 0.5, 0.8 - (length - x) / 0.5) * 0.8 });
  if (side === "back") kit.paint(g, { dirt: 0.75, tone: -0.9, where: ([x, y]) => Math.max(0, 1 - Math.abs(x - 3.3 + (y - 1) * 0.06) / (0.1 + (y - 0.8) * 0.13)) * Math.min(1, Math.max(0, 2.75 - y)) * 0.8 });
  return wall(g);
}

type Parts = { faces: BufferGeometry[]; bricks: BufferGeometry[]; wood: BufferGeometry[] };
/** Das Türloch in der zweiten Haut */
const DOORWAY = box(DOOR.x - DOOR.half, DOOR.x + DOOR.half, -SUNK * 0.8, DOOR.height);
const LINTEL: V2[] = [[-LAP, -SUNK], [DOOR.x - DOOR.half, -SUNK], [DOOR.x - DOOR.half, DOOR.height], [DOOR.x + DOOR.half, DOOR.height], [DOOR.x + DOOR.half, -SUNK], [W + LAP, -SUNK], [W + LAP, H + 0.04], [-LAP, H + 0.04]];
const lengthOf = (side: Side) => (side === "back" || side === "front" ? W : FRONT);
const outlineOf = (side: Side): V2[] => (side === "back" ? LINTEL : box(-LAP, lengthOf(side) + LAP, -SUNK, H + 0.04));
/** Nur die Seitenwände sind wellig: An der Rückwand schließen Fenster, Nischen und Tür bündig an. */
const isSide = (side: Side) => side === "left" || side === "right";

/** Eine Wand mit Putz, freiliegenden Ziegeln und Getäfel. Die Vorderwand sieht man nur beim Drehen, sie bleibt schlicht. */
function oneWall(kit: Kit, side: Side, holes: V2[][], { faces, bricks, wood }: Parts): void {
  const stand = (g: BufferGeometry) => Object.assign(kit.place(g, STAND[side]), { userData: { ...g.userData } }), length = lengthOf(side);
  const { face, edges, bricks: core } = plaster(kit, outlineOf(side), holes, PATCHES[side], side === "front" ? 1.2 : 0.16);
  faces.push(stand(weather(kit, side, isSide(side) ? uneven(kit, face, [length, H], side.length) : face)), ...edges.map((g) => stand(wall(g))));
  bricks.push(...core.map((g) => stand(wall(kit.paint(g, { tone: -0.45, dirt: 0.25 })))));
  if (side === "front") return;
  const run = side === "back" ? { from: POSTS[0] + 0.075, to: POSTS[1] - 0.075 } : { from: 0.02, to: length };
  wood.push(...dado(kit, run, side).map(stand));
}

/** Laibung und Rückwand einer Nische, die Sohle ist ein Brett. Eine volle Nische ist dunkler und staubiger. */
function hollow(kit: Kit, x: number, full: boolean, { faces, wood }: Parts): void {
  const o = nicheOutline(x), inside = kit.merge(rim(o, [0.001, -0.08, -NICHE.depth]), kit.place(sheet(kit, o, [], 0.14), { at: [0, 0, -NICHE.depth] }));
  faces.push(wall(kit.paint(inside, full ? { tone: -0.7, dirt: 0.2 } : { tone: -0.35, dirt: 0.05 })));
  wood.push(kit.place(kit.board(NICHE.width + 0.12, 0.028, NICHE.depth + 0.05, { bevel: 0.007 }), { at: [x, NICHE.sill - 0.012, -NICHE.depth / 2 + 0.03] }));
}

function walls(kit: Kit): Parts {
  const parts: Parts = { faces: [], bricks: [], wood: [] };
  for (const side of ["back", "left", "right", "front"] as const) oneWall(kit, side, side === "back" ? [windowHole(), nicheOutline(NICHE.vita), nicheOutline(NICHE.regina)] : [], parts);
  hollow(kit, NICHE.vita, false, parts);
  hollow(kit, NICHE.regina, true, parts);
  return parts;
}

export default defineAsset({
  id: "zimmer-huelle",
  budget: { triangles: 147000, size: [6.8, 3.5, 7.4], tolerance: 0.4 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.06, detail: 0.2, ground: false, wall: false });
    const { faces, bricks, wood } = walls(kit), boards = floor(kit);
    // Zweite Haut hinter Wänden, Boden und Decke: dicht für die Sonne. Im Türloch hält das Blatt sie ab, dahinter liegt der Gang.
    // Seiten, Boden und Decke enden in der Rückwand: Weiter hinten stünden sie im Korridor, und die Türfahrt zeigte sie dort.
    const from = 0.01 - DOOR_WALL.wall, deep = (to: number) => ({ length: to - from, z: (from + to) / 2 }), sides = deep(FRONT + 0.35), slabs = deep(FRONT + 0.4);
    const skin = [
      kit.place(sheet(kit, box(-LAP, W + LAP, -SUNK, H + 0.14), [windowHole(0.03).reverse(), DOORWAY.toReversed()], 9), { at: [0, 0, -WINDOW.depth - 0.03] }),
      ...[[-0.15, 90], [W + 0.15, -90]].map(([x, turn]) => kit.place(plate(kit, sides.length, H + 0.3), { at: [x, H / 2, sides.z], rotate: [0, turn, 0] })),
      kit.place(plate(kit, W + 0.8, slabs.length), { at: [W / 2, -0.03, slabs.z], rotate: [-90, 0, 0] }),
      kit.place(plate(kit, W + 0.8, slabs.length), { at: [W / 2, H + 0.1, slabs.z], rotate: [90, 0, 0] }),
    ];
    return kit.group(
      kit.mesh(wall(kit.merge(faces)), "putz"),
      kit.mesh(wall(kit.merge(bricks)), "ziegel"),
      kit.mesh(own(kit.merge(boards.map((b) => b.geometry))), "dielen"),
      kit.mesh(own(nails(kit, boards)), "eisen-matt", { castShadow: false }),
      kit.mesh(own(kit.merge([...ceiling(kit), ...skin.map((g) => kit.paint(g, { tone: -1, dirt: 1 }))])), "holz-dunkel"),
      // Eigener Knoten: So verdecken Getäfel und Balken die Wandpunkte dahinter nicht zu schwarzen Flecken.
      kit.pivot("getaefel", [0, 0, 0], kit.mesh(kit.merge(wood), "holz")),
      kit.pivot("fachwerk", [0, 0, 0], kit.mesh(kit.merge(frame(kit)), "holz-dunkel")),
      kit.pivot("spuren", [0, 0, 0], kit.mesh(wall(kit.merge(ghosts(kit))), "putz", { castShadow: false }), kit.mesh(kit.merge(nailsLeft(kit)), "gusseisen")),
      kit.pivot("regina", [0, 0, 0], ...reginasNiche(kit), ...certificates(kit)),
      kit.marker("emit", "staub", [WINDOW.x - 0.8, 1.6, 1.2]),
      kit.marker("anchor", "raehm", [W / 2, HEAD.bottom, 0.1]),
    );
  },
});
