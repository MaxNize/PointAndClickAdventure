// Hülle des Prüfungssaals: Quader und Putz, Pfeiler mit Blendbögen, Plattenboden mit Prüfungskreis, dunkle Balkendecke.
// Raumfest, Ursprung = Ecke hinten links. Alle Flächen zeigen nach innen, Schatten werfen sie trotzdem.
// Nicht hier: Fenster samt Laibung (`fenster-saal`) und Türblatt (`tuer-pruefungssaal`).
import type { BufferGeometry } from "three";
import { capsule, WINDOW } from "../fenster-saal/measures.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { plaster, rim, uneven, type Patch } from "../zimmer-huelle/plaster.ts";
import { circleStones, inlays, slabs } from "./floor.ts";
import { ARCHES, DADO, DOOR, FRONT, LAP, PIER, ROOM, SUNK } from "./measures.ts";
import { ashlar, facing, pier, portal, voussoirs } from "./stone.ts";
import { handwork, roll } from "./story.ts";
import { pew } from "./pew.ts";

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
const windowHole = (grow = 0): V2[] => capsule(grow).map(([x, y]) => [x + WINDOW.x, y + WINDOW.sill]);
const doorHole = (grow = 0): V2[] => box(DOOR.z - DOOR.half - grow, DOOR.z + DOOR.half + grow, -SUNK * 0.9, DOOR.height + grow);

const PATCHES: Record<Side, Patch[]> = {
  back: [{ at: [0.78, 3.02], r: [0.16, 0.3], seed: "regal" }, { at: [3.24, 1.62], r: [0.1, 0.2], seed: "fenster" }, { at: [5.8, 4.28], r: [0.16, 0.12], seed: "bogen" }],
  left: [{ at: [4.6, 2.3], r: [0.42, 0.5], seed: "links" }], right: [{ at: [1.95, 3.0], r: [0.24, 0.34], seed: "tuer" }, { at: [3.7, 2.1], r: [0.4, 0.3], seed: "rechts" }], front: [],
};
const lengthOf = (side: Side) => (side === "back" || side === "front" ? W : FRONT);
/** Seitenwände von der Rückwand aus gezählt, die linke läuft in ihrer Ansicht andersherum */
const alongOf = (side: Side, z: number) => (side === "left" ? FRONT - z : z);

/** Alter Putz: große Flecken, oben Ruß, unter den Bögen Schlieren von feuchten Wintern */
function weather(kit: Kit, side: Side, g: BufferGeometry): BufferGeometry {
  const seed = ["back", "left", "right", "front"].indexOf(side) * 5.1 + 4, { noise } = kit, length = lengthOf(side);
  kit.paint(g, { tone: 0.6, where: ([x, y]) => Math.max(0, noise(x * 0.8 + seed, y * 0.9, 0.4) - 0.5) * 2 });
  kit.paint(g, { tone: -0.9, where: ([x, y]) => Math.max(0, 0.53 - noise(x * 0.7, y * 0.8 + seed, 1.3)) * 2.2 });
  kit.paint(g, { tone: -0.7, dirt: 0.4, where: ([x, y]) => Math.max(0, (y - 3.7) / 1.5, 0.7 - x / 0.6, 0.7 - (length - x) / 0.6) * 0.8 });
  return wall(kit.paint(g, { dirt: 0.5, tone: -0.5, where: ([x, y]) => Math.max(0, noise(x * 5.2 + seed, y * 0.35, 3) - 0.56) * 3 * Math.min(1, Math.max(0, (y - 1.1) / 1.2)) }));
}

type Parts = { plaster: BufferGeometry[]; bricks: BufferGeometry[]; stone: BufferGeometry[]; more: Goods[] };
const holesOf = (side: Side): V2[][] => (side === "back" ? [windowHole()] : side === "right" ? [doorHole()] : []);

function oneWall(kit: Kit, side: Side, parts: Parts): void {
  const stand = (g: BufferGeometry) => Object.assign(kit.place(g, STAND[side]), { userData: { ...g.userData } }), length = lengthOf(side), plain = side === "front";
  const { face, edges, bricks } = plaster(kit, box(-LAP, length + LAP, -SUNK, H + 0.04), holesOf(side), PATCHES[side], plain ? 1.4 : 0.2);
  parts.plaster.push(stand(weather(kit, side, side === "left" ? uneven(kit, face, [length, H], 3) : face)), ...edges.map((g) => stand(wall(g))));
  parts.bricks.push(...bricks.map((g) => stand(wall(kit.paint(g, { tone: -0.5, dirt: 0.25 })))));
  if (plain) return void parts.stone.push(...ashlar(kit, length, side).map((g) => facing(stand(g), [0, 0, -1])));
  const gap = side === "right" ? [{ from: DOOR.z - DOOR.half - 0.2, to: DOOR.z + DOOR.half + 0.2 }] : [];
  parts.stone.push(...ashlar(kit, length, side, gap).map(stand));
  const places = side === "back" ? PIER.back : PIER.side.slice(1).map((z) => alongOf(side, z));
  parts.stone.push(...places.flatMap((x, i) => pier(kit, x, i + length)).map(stand));
}

function walls(kit: Kit): Parts {
  const parts: Parts = { plaster: [], bricks: [], stone: [], more: [] }, right = STAND.right, left = STAND.left;
  for (const side of ["back", "left", "right", "front"] as const) oneWall(kit, side, parts);
  parts.stone.push(...ARCHES.flatMap((a, i) => voussoirs(kit, a, i)));
  // Blendbögen der Seitenwände, die ersten Joche schmaler: Tür und Namenstafeln
  for (const [place, side] of [[right, "right"], [left, "left"]] as const) for (const [i, z] of [1.24, 3.6, 5.9].entries())
    parts.stone.push(...voussoirs(kit, { x: alongOf(side, z), rx: i ? 0.93 : 0.99, ry: 0.95 }, i + 4).map((g) => kit.place(g, place)));
  parts.stone.push(...portal(kit, DOOR.z, DOOR.half, DOOR.height).map((g) => kit.place(g, right)));
  const reveal = kit.paint(kit.refine(rim(doorHole(), [0.002, -0.2, -DOOR.deep - 0.1]), 0.2), { tone: -0.5 });
  parts.plaster.push(kit.place(wall(reveal), right));
  parts.more.push(handwork(kit, true), handwork(kit, false), put(kit, roll(kit, FRONT - 1.3), left));
  return parts;
}

/** Vier schwere Balken und Bretter, fast ohne Licht. Nur von unten und vom Fenster her: Die Kamera kann über die Decke steigen. Ohne Fasen, die sähe man von oben als dunkle Striche. */
const ceiling = (kit: Kit): BufferGeometry[] => [
  ...[1.6, 3.4, 5.2, 7].map((z) => facing(kit.place(kit.board(W + 0.2, 0.3, 0.26, { bevel: 0, rim: 0, tone: -0.3 }), { at: [W / 2, H - 0.14, z] }), [0, -0.94, -0.34])),
  ...Array.from({ length: 31 }, (_, i) => facing(kit.place(kit.board(FRONT + 0.4, 0.03, 0.296, { bevel: 0, rim: 0, tone: -0.6 }), { at: [i * 0.3, H + 0.005, FRONT / 2], rotate: [0, 90, 0] }), [0, -1, 0], 0.5)),
];
/** Zweite Haut hinter Wänden, Boden und Decke: dicht für die Sonne. Im Türloch hält das Blatt sie ab, dahinter liegt der Korridor. */
const skin = (kit: Kit): BufferGeometry[] => [
  kit.place(sheet(kit, box(-1, W + 1, -SUNK, H + 0.3), [windowHole(0.05).reverse()], 9), { at: [0, 0, -WINDOW.depth - 0.03] }),
  kit.place(plate(kit, FRONT + 1.6, H + 0.6), { at: [-0.2, H / 2, FRONT / 2 - 0.3], rotate: [0, 90, 0] }),
  kit.place(sheet(kit, box(-1.1, FRONT + 0.5, -0.3, H + 0.3), [doorHole().reverse()], 9), { at: [W + 0.56, 0, 0], rotate: [0, -90, 0] }),
  kit.place(plate(kit, W + 1.6, FRONT + 1.6), { at: [W / 2, -0.09, FRONT / 2 - 0.3], rotate: [-90, 0, 0] }),
  kit.place(plate(kit, W + 1.6, FRONT + 1.6), { at: [W / 2, H + 0.16, FRONT / 2 - 0.3], rotate: [90, 0, 0] }),
].map((g) => kit.paint(g, { tone: -1, dirt: 1 }));

export default defineAsset({
  id: "pruefungssaal-huelle",
  budget: { triangles: 355000, size: [10.8, 5.4, 10.3], tolerance: 0.6 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const { plaster: faces, bricks, stone, more } = walls(kit);
    return kit.group(
      kit.mesh(wall(kit.merge(faces)), "putz"),
      kit.mesh(wall(kit.merge(bricks)), "ziegel"),
      kit.mesh(own(kit.merge(slabs(kit))), "stein"),
      kit.mesh(own(kit.merge([...ceiling(kit), ...skin(kit)])), "holz-dunkel"),
      // Eigene Knoten: So verdecken Pfeiler und Einlagen die Flächen dahinter nicht zu schwarzen Flecken.
      kit.pivot("pfeiler", [0, 0, 0], kit.mesh(kit.merge(stone), "stein")),
      kit.pivot("pruefungskreis", [0, 0, 0], kit.mesh(own(kit.merge(circleStones(kit))), "stein"), ...shelve(kit, inlays(kit)).map((m) => { m.castShadow = false; return m; })),
      kit.pivot("tafeln", [0, 0, 0], ...shelve(kit, stack(...more))),
      kit.pivot("gestuehl", [0, 0, 0], ...shelve(kit, stack(put(kit, pew(kit, 1.72), { at: [0.06, 0, 5.9], rotate: [0, 90, 0] }), put(kit, pew(kit, 2.4), { at: [2.3, 0, FRONT - 0.06], rotate: [0, 180, 0] })))),
      kit.marker("emit", "staub", [WINDOW.x - 1.2, 2, 1.6]),
      kit.marker("anchor", "gurt", [W / 2, DADO.top, 0.1]),
    );
  },
});
