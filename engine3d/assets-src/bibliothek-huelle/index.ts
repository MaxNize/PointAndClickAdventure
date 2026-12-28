// Hülle der Bibliothek: Quadersockel, dunkler Putz und Ständer wie im Lehrsaal, Balkendecke mit Schacht um die Luke, Dielen und ein
// großer, abgetretener Teppich. Raumfest, Ursprung = Ecke hinten links, alle Flächen zeigen nach innen.
// Nicht hier: Glas und Gitter der Luke (`bibliothek-oberlicht`), Regale, Türen, Lageplan und Schild.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { slab } from "../lehrsaal-huelle/slab.ts";
import { facing, portal } from "../pruefungssaal-huelle/stone.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { plaster, rim, type Patch } from "../zimmer-huelle/plaster.ts";
import { carpet } from "./carpet.ts";
import { DOOR, FRONT, HATCH, LAP, PLINTH, RACK, ROOM, SKIN, SUNK } from "./measures.ts";
import { ceiling, floor, frame, shaftTop } from "./timber.ts";

const { w: W, h: H } = ROOM;
type Side = "back" | "left" | "right" | "front";
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
const STAND: Record<Side, { at: V3; rotate: V3 }> = {
  back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [W, 0, 0], rotate: [0, -90, 0] },
  left: { at: [0, 0, FRONT], rotate: [0, 90, 0] }, front: { at: [W, 0, FRONT], rotate: [0, 180, 0] },
};
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
/** Mitte der Tür in der Ansicht ihrer Wand, die linke läuft andersherum */
const doorAt = (side: Side): number => (side === "left" ? FRONT - DOOR.z : DOOR.z);
const hole = (x: number): V2[] => box(x - DOOR.half, x + DOOR.half, -SUNK * 0.9, DOOR.height);
const lengthOf = (side: Side): number => (side === "back" || side === "front" ? W : FRONT);

/** Dunkler, oft ausgebesserter Putz: große Flecken, helle Flicken, oben grau vom Staub der Bücher */
function weather(kit: Kit, side: Side, g: BufferGeometry): BufferGeometry {
  const seed = ["back", "left", "right", "front"].indexOf(side) * 5.7 + 3, { noise } = kit, length = lengthOf(side);
  kit.paint(g, { tone: -0.75 });
  kit.paint(g, { tone: 0.2, where: ([x, y]) => Math.max(0, noise(x * 0.8 + seed, y * 0.9, 0.4) - 0.48) * 2 });
  kit.paint(g, { tone: -0.9, where: ([x, y]) => Math.max(0, 0.52 - noise(x * 0.6, y * 0.7 + seed, 1.3)) * 2 });
  kit.paint(g, { tone: 0.3, where: ([x, y]) => Math.max(0, Math.min(1, (noise(x * 1.7 + seed, y * 2.1, 8) - 0.67) * 14)) * 0.6 });
  g.userData.uv = "wall";
  return own(kit.paint(g, { tone: -0.7, dirt: 0.5, where: ([x, y]) => Math.max(0, (y - 3.9) / 1.4, 0.7 - x / 0.5, 0.7 - (length - x) / 0.5) * 0.8 }));
}
const PATCHES: Partial<Record<Side, Patch[]>> = {
  back: [{ at: [7.2, 3.5], r: [0.3, 0.34], seed: "plan" }, { at: [9.45, 2.7], r: [0.2, 0.42], seed: "schild" }, { at: [6.5, 1.0], r: [0.16, 0.2], seed: "sockel" }],
  right: [{ at: [2.1, 3.2], r: [0.24, 0.34], seed: "gitter" }], left: [{ at: [FRONT - 2.2, 3.4], r: [0.3, 0.3], seed: "tuer" }],
};
/** Sockel aus zwei Lagen Quadern, oben eine Deckplatte. Hinten endet beides am Putz: Guttas Nische im Lehrgang ist von der anderen Seite 38 cm tief in dieselbe Wand gebaut. */
function plinth(kit: Kit, from: number, to: number, seed: string): BufferGeometry[] {
  const random = kit.rng(`sockel-${seed}`), out: BufferGeometry[] = [], high = (PLINTH.high - 0.07) / 2;
  for (let r = 0; r < 2; r++) for (let x = from; x < to - 0.02;) {
    const w = Math.min(0.5 + random() * 0.35, to - x), rest = to - x - w < 0.2 ? to - x : w;
    const proud = PLINTH.deep + random() * 0.012, d = proud - 0.004;
    const g = kit.place(slab(kit, rest - 0.008, high - 0.008, d, { bevel: 0.014, rows: 2 }), { at: [x + rest / 2, (r + 0.5) * high, proud - d / 2], rotate: [0, (random() - 0.5) * 0.8, 0] });
    out.push(own(kit.paint(kit.paint(g, { tone: -0.35 + random() * 0.55, wear: 0.15 }), { tone: -0.6, dirt: 0.4, where: ([, y]) => Math.max(0, 1 - y / 0.3) * 0.8 })));
    x += rest;
  }
  out.push(own(kit.paint(facing(kit.place(kit.bevelBox(to - from, 0.07, 0.103, { bevel: 0.014, segments: 1, rim: 0 }), { at: [(from + to) / 2, PLINTH.high - 0.035, 0.0385] }), [0, 0, 1], -0.5), { tone: 0.1, wear: 0.3 })));
  return out;
}

type Parts = { plaster: BufferGeometry[]; stone: BufferGeometry[]; bricks: BufferGeometry[] };
function oneWall(kit: Kit, side: Side, parts: Parts): void {
  const stand = (g: BufferGeometry) => Object.assign(kit.place(g, STAND[side]), { userData: { ...g.userData } }), length = lengthOf(side), door = side === "left" || side === "right", x = doorAt(side);
  const { face, edges, bricks } = plaster(kit, box(-LAP, length + LAP, -SUNK, H + 0.04), door ? [hole(x)] : [], PATCHES[side] ?? [], side === "front" ? 1.4 : 0.24);
  parts.plaster.push(stand(weather(kit, side, face)), ...edges.map((g) => stand(own(g))));
  parts.bricks.push(...bricks.map((g) => stand(own(kit.paint(g, { tone: -0.4, dirt: 0.25 })))));
  if (side === "front") return;
  // An der Rückwand nur neben den Regalen
  const gap = DOOR.half + 0.27, runs: V2[] = side === "back" ? [[-0.2, 1.45 - RACK.wide / 2 - 0.02], [5.05 + RACK.wide / 2 + 0.02, W + 0.2]] : [[-0.2, x - gap], [x + gap, length + 0.2]];
  parts.stone.push(...runs.flatMap(([a, b], i) => plinth(kit, a, b, `${side}-${i}`)).map(stand));
  if (!door) return;
  parts.stone.push(...portal(kit, x, DOOR.half, DOOR.height).map(stand));
  parts.plaster.push(stand(own(kit.paint(kit.refine(rim(hole(x), [0.002, -DOOR.deep]), 0.2), { tone: -0.6 }))));
}
/** Zweite Haut hinter allen Flächen: dicht, und in den Fugen dunkel. Offen sind nur die Türen und die Luke. */
function skin(kit: Kit): BufferGeometry[] {
  const { x, z, half: h } = HATCH, w = W + 2 * SKIN;
  return [
    kit.place(plate(kit, w, H + 0.6), { at: [W / 2, H / 2, -0.06] }),
    ...(["left", "right"] as const).map((side) => kit.place(sheet(kit, box(-0.5, FRONT + 0.5, -0.3, H + 0.3), [hole(doorAt(side)).reverse()], 9), { at: side === "left" ? [-0.06, 0, FRONT] : [W + 0.06, 0, 0], rotate: STAND[side].rotate })),
    kit.place(plate(kit, w, FRONT + 1.6), { at: [W / 2, -0.09, FRONT / 2], rotate: [-90, 0, 0] }),
    kit.place(sheet(kit, box(-SKIN, W + SKIN, -0.8, FRONT + 0.8), [box(x - h, x + h, z - h, z + h).reverse()], 9), { at: [0, H + 0.05, 0], rotate: [90, 0, 0] }),
  ].map((g) => own(kit.paint(g, { tone: -1, dirt: 1 })));
}

export default defineAsset({
  id: "bibliothek-huelle",
  budget: { triangles: 130000, size: [10.8, 5.8, 11.6], tolerance: 0.5 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const parts: Parts = { plaster: [], stone: [], bricks: [] };
    for (const side of ["back", "left", "right", "front"] as const) oneWall(kit, side, parts);
    const { wool, inlay } = carpet(kit);
    return kit.group(
      // Der Putz wirft keinen Schatten: Dicht ist die Haut dahinter, und das spart 74.000 Dreiecke je Schattenkarte.
      kit.mesh(kit.merge(parts.plaster), "putz", { castShadow: false }), kit.mesh(kit.merge(parts.bricks), "ziegel"),
      kit.mesh(own(kit.merge(floor(kit))), "dielen"), kit.mesh(own(kit.merge([...ceiling(kit), ...skin(kit)])), "holz-dunkel"),
      // Eigene Knoten: So verdecken aufgesetzte Teile die Flächen dahinter nicht zu schwarzen Flecken.
      kit.pivot("tragwerk", [0, 0, 0], kit.mesh(kit.merge(frame(kit)), "holz-dunkel"), kit.mesh(kit.merge([...parts.stone, ...shaftTop(kit)]), "stein")),
      kit.pivot("teppich", [0, 0, 0], kit.mesh(wool, "tafel", { castShadow: false }), kit.mesh(own(kit.paint(inlay, { tone: -0.5, dirt: 0.55 })), "eisen-matt", { castShadow: false })),
      kit.marker("emit", "staub", [3.95, 2.7, 2.1]),
    );
  },
});
