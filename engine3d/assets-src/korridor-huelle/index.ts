// Hülle des Korridors: verputzte Wände über einem Sockel aus Quadern, vier Schildbögen, zwei Portale, polierter Fliesenboden.
// Raumfest. Eigene Assets: Fenster (`fenster-hoch-*`), Aussicht, Wandpfeiler, vordere Säulen, Leuchter, Türblätter.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { type Patch, plaster, rim, uneven } from "../zimmer-huelle/plaster.ts";
import { floor, inlays } from "./floor.ts";
import { COLUMN, DADO, DOOR, FRONT, LAP, PILLAR, ROOM, SKIN, SUNK, WINDOW, windowHole } from "./measures.ts";
import { yearPlates } from "./story.ts";
import { archStones, plinth, portal } from "./stone.ts";

const { left: X0, right: X1, middle: M, height: H } = ROOM;
type Side = "back" | "left" | "right" | "front";
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
const STAND: Record<Side, { at: V3; rotate: V3 }> = {
  back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [X1, 0, 0], rotate: [0, -90, 0] },
  left: { at: [X0, 0, FRONT], rotate: [0, 90, 0] }, front: { at: [X0 + X1, 0, FRONT], rotate: [0, 180, 0] },
};
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const wall = (g: BufferGeometry): BufferGeometry => { g.userData.uv = "wall"; return own(g); };
const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
/** Seitenwände von der Rückwand aus gezählt, die linke läuft in ihrer Ansicht andersherum */
const alongOf = (side: Side, z: number) => (side === "left" ? FRONT - z : z);
const doorHole = (side: Side): V2[] => box(alongOf(side, DOOR.z) - DOOR.half, alongOf(side, DOOR.z) + DOOR.half, -SUNK * 0.9, DOOR.height);
const spanOf = (side: Side): V2 => (side === "back" || side === "front" ? [X0, X1] : [0, FRONT]);

const PATCHES: Record<Side, Patch[]> = {
  back: [{ at: [4.84, 1.5], r: [0.07, 0.24], seed: "gang-a" }, { at: [8.72, 2.86], r: [0.06, 0.3], seed: "gang-b" }, { at: [6.72, 1.12], r: [0.07, 0.14], seed: "gang-c" }],
  left: [{ at: [FRONT - 2.3, 1.7], r: [0.22, 0.34], seed: "gang-links" }], right: [{ at: [2.35, 2.2], r: [0.24, 0.4], seed: "gang-rechts" }], front: [],
};

/** Alter Putz: große Flecken, oben Ruß der Leuchter, unter den Fenstern feuchte Schlieren */
function weather(kit: Kit, side: Side, g: BufferGeometry): BufferGeometry {
  const seed = ["back", "left", "right", "front"].indexOf(side) * 4.3 + 2, { noise } = kit, [from, to] = spanOf(side);
  kit.paint(g, { tone: 0.55, where: ([x, y]) => Math.max(0, noise(x * 0.8 + seed, y * 0.9, 0.4) - 0.5) * 2 });
  kit.paint(g, { tone: -0.85, where: ([x, y]) => Math.max(0, 0.53 - noise(x * 0.75, y * 0.8 + seed, 1.3)) * 2.2 });
  kit.paint(g, { tone: -0.7, dirt: 0.4, where: ([x, y]) => Math.max(0, (y - 3.6) / 1.6, 0.6 - (x - from) / 0.5, 0.6 - (to - x) / 0.5) * 0.8 });
  if (side === "back") kit.paint(g, { dirt: 0.7, tone: -0.9, where: ([x, y]) => Math.max(...PILLAR.x.map((p) => Math.max(0, 1 - Math.abs(x - p) / 0.34))) * Math.max(0, 1 - Math.abs(y - 2.7) / 0.7) * 0.8 });
  return wall(kit.paint(g, { dirt: 0.5, tone: -0.5, where: ([x, y]) => Math.max(0, noise(x * 5.4 + seed, y * 0.35, 3) - 0.56) * 3 * Math.min(1, Math.max(0, (y - 0.8) / 1.1)) }));
}

type Parts = { plaster: BufferGeometry[]; bricks: BufferGeometry[]; stone: BufferGeometry[] };
const holesOf = (side: Side): V2[][] => (side === "back" ? WINDOW.x.map((x) => windowHole(x)) : side === "front" ? [] : [doorHole(side)]);

function oneWall(kit: Kit, side: Side, parts: Parts): void {
  const stand = (g: BufferGeometry) => Object.assign(kit.place(g, STAND[side]), { userData: { ...g.userData } }), [from, to] = spanOf(side);
  const { face, edges, bricks } = plaster(kit, box(from - LAP, to + LAP, -SUNK, H + 0.04), holesOf(side), PATCHES[side], side === "front" ? 1.2 : 0.16);
  parts.plaster.push(stand(weather(kit, side, side === "left" ? uneven(kit, face, [FRONT, H], 5) : face)), ...edges.map((g) => stand(wall(g))));
  parts.bricks.push(...bricks.map((g) => stand(wall(kit.paint(g, { tone: -0.5, dirt: 0.25 })))));
  if (side === "front") return;
  if (side === "back") return void parts.stone.push(...plinth(kit, from, to, side), ...WINDOW.x.flatMap((x, i) => archStones(kit, x, i)));
  const door = alongOf(side, DOOR.z), edge = DOOR.half + 0.17;
  parts.stone.push(...[...plinth(kit, from, door - edge, side), ...plinth(kit, door + edge, to, `${side}-b`), ...portal(kit, door, DOOR.half, DOOR.height)].map(stand));
  parts.plaster.push(stand(wall(kit.paint(kit.refine(rim(doorHole(side), [0.002, -0.2, -0.4]), 0.2), { tone: -0.5 }))));
}

/** Kappen und Gurte der Decke, nur von unten zu sehen. Die Kamera steigt beim Drehen über sie hinweg. */
function ceiling(kit: Kit): BufferGeometry[] {
  const down = (w: number, d: number, at: V3) => kit.place(kit.refine(plate(kit, w, d), 0.6), { at, rotate: [90, 0, 0] });
  return [down(X1 - X0 + 0.8, FRONT + 0.6, [M, H, FRONT / 2]), ...PILLAR.x.map((x) => down(0.26, FRONT, [x, H - 0.05, FRONT / 2]))].map((g) => wall(kit.paint(g, { tone: -0.7, dirt: 0.3 })));
}
/** Zweite Haut hinter Wänden, Boden und Decke: dicht für die Sonne */
function skin(kit: Kit): BufferGeometry[] {
  const w = X1 - X0 + 2 * SKIN, holes = WINDOW.x.map((x) => windowHole(x, 0.04).reverse()), d = FRONT + 1.4, deep = -WINDOW.depth - 0.03;
  const side = (x: number, turn: number) => kit.place(sheet(kit, box(-1, FRONT + 0.6, -SUNK, H + 0.3), [box(...(turn > 0 ? [FRONT - DOOR.z - DOOR.half, FRONT - DOOR.z + DOOR.half] : [DOOR.z - DOOR.half, DOOR.z + DOOR.half]) as V2, -SUNK * 0.8, DOOR.height).reverse()], 9), { at: [x, 0, turn > 0 ? FRONT : 0], rotate: [0, turn, 0] });
  return [
    kit.place(sheet(kit, box(X0 - SKIN, X1 + SKIN, -SUNK, H + 0.3), holes, 9), { at: [0, 0, deep] }), side(X0 - SKIN, 90), side(X1 + SKIN, -90),
    kit.place(plate(kit, w, d), { at: [M, -0.09, FRONT / 2 - 0.2], rotate: [-90, 0, 0] }), kit.place(plate(kit, w, d), { at: [M, H + 0.16, FRONT / 2 - 0.2], rotate: [90, 0, 0] }),
  ].map((g) => kit.paint(g, { tone: -1, dirt: 1 }));
}

export default defineAsset({
  id: "korridor-huelle",
  budget: { triangles: 175000, size: [10.4, 5.4, 11.3], tolerance: 0.6 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.05, detail: 0.2, ground: false, wall: false });
    const parts: Parts = { plaster: [], bricks: [], stone: [] };
    for (const side of ["back", "left", "right", "front"] as const) oneWall(kit, side, parts);
    return kit.group(
      kit.mesh(wall(kit.merge([...parts.plaster, ...ceiling(kit)])), "putz"),
      kit.mesh(wall(kit.merge(parts.bricks)), "ziegel"),
      kit.mesh(own(kit.merge(skin(kit))), "holz-dunkel"),
      ...floor(kit),
      // Eigene Knoten: So verdecken Steine und Einlagen die Flächen dahinter nicht zu schwarzen Flecken.
      kit.pivot("steinwerk", [0, 0, 0], kit.mesh(kit.merge(parts.stone), "stein")),
      kit.pivot("einlagen", [0, 0, 0], kit.mesh(own(inlays(kit)), "messing", { castShadow: false })),
      kit.pivot("jahrgaenge", [0, 0, 0], kit.mesh(own(kit.merge(yearPlates(kit))), "messing", { castShadow: false })),
      kit.marker("emit", "staub", [M, 1.8, 1.8]),
      kit.marker("anchor", "schwelle", [M, 0, COLUMN.z]),
      kit.marker("anchor", "gurt", [M, DADO.top, 0.06]),
    );
  },
});
