// Hülle des Festsaals: dunkler Putz über einem Sockel aus Brettern, blinde Spitzbögen in den Seitenwänden, Dielen auf das Fenster zu, offener Dachstuhl.
// Raumfest, Ursprung = Ecke hinten links. Alle Flächen zeigen nach innen, Schatten werfen sie trotzdem. Nicht hier: Fenster samt Gewände, Bühne, Möbel.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { type Patch, plaster, rim } from "../zimmer-huelle/plaster.ts";
import { BLIND, DADO, DOOR, FINE, FRONT, LAP, opening, pointed, ROOM, SUNK, WINDOW } from "./measures.ts";
import { doorframe, floors, posts, roof, wainscot } from "./timber.ts";

const { w: W, eaves: EAVES, ridge: RIDGE } = ROOM;
type Side = "back" | "left" | "right";
const STAND: Record<Side, { at: V3; rotate: V3 }> = { back: { at: [0, 0, 0], rotate: [0, 0, 0] }, left: { at: [0, 0, FINE], rotate: [0, 90, 0] }, right: { at: [W, 0, 0], rotate: [0, -90, 0] } };
const wall = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, uv: "wall", painted: true } });
const shift = (line: V2[], x: number, y = 0): V2[] => line.map(([u, v]) => [u + x, v + y]);
const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
/** Abstand einer Stelle z von der linken Kante der Wandansicht */
const along = (side: Side, z: number) => (side === "left" ? FINE - z : z);
const blinds = (side: Side): V2[][] => (side === "back" ? [] : BLIND.z.map((z) => shift(pointed({ ...BLIND }, 0, 7), along(side, z))));
const PATCHES: Record<Side, Patch[]> = {
  back: [{ at: [1.7, 3.4], r: [0.5, 0.3], seed: "saal-hinten-links" }, { at: [15.1, 4.3], r: [0.42, 0.3], seed: "saal-hinten-rechts" }],
  left: [{ at: [along("left", 1.6), 3], r: [0.32, 0.44], seed: "saal-links" }], right: [{ at: [1.9, 4.1], r: [0.4, 0.3], seed: "saal-rechts" }],
};
/** Alter Putz, grau und kühl wie das Silber im Fenster: große Flecken, Regenläufer von der Traufe, Ruß über Tafeln und Sockel, dunkle Ecken */
function weather(kit: Kit, g: BufferGeometry, long: number, seed: number): BufferGeometry {
  const { noise } = kit;
  kit.paint(kit.paint(g, { tone: -0.7 }), { tone: -0.3, where: ([x, y]) => Math.max(0, noise(x * 0.7 + seed, y * 0.8, 0.4) - 0.5) * 2.2 });
  kit.paint(g, { tone: -1, where: ([x, y]) => Math.max(0, 0.52 - noise(x * 0.5, y * 0.6 + seed, 1.3)) * 2.2 });
  kit.paint(g, { tone: -0.2, wear: 0.15, where: ([x, y]) => Math.max(0, Math.min(1, (noise(x * 1.5 + seed, y * 1.9, 8) - 0.67) * 14)) * 0.6 });
  kit.paint(g, { tone: -1, dirt: 0.45, where: ([x, y]) => Math.max(0, noise(x * 4.6 + seed, y * 0.3, 3) - 0.56) * 3 * Math.min(1, Math.max(0, (y - 2) / 2)) });
  return wall(kit.paint(g, { tone: -1, dirt: 0.4, where: ([x, y]) => Math.max(0, (y - 5) / 1.4, 0.7 - x / 0.8, 0.7 - (long - x) / 0.8, 0.5 - (y - DADO) / 0.7) * 0.8 }));
}
type Parts = { plaster: BufferGeometry[]; bricks: BufferGeometry[]; stone: BufferGeometry[]; wood: BufferGeometry[] };
/** Bogen aus Werksteinen um einen blinden Bogen, darunter eine Bank */
function trim(kit: Kit, x: number, seed: number): BufferGeometry[] {
  const random = kit.rng(`blindbogen-${seed}`), inner = pointed({ ...BLIND }, 0, 5).slice(1), outer = pointed({ ...BLIND }, 0.15, 5).slice(1), out: BufferGeometry[] = [];
  for (let i = 0; i + 1 < inner.length; i++) out.push(kit.paint(kit.extrude([inner[i]!, outer[i]!, outer[i + 1]!, inner[i + 1]!].map(([u, v]): V2 => [u + x, v]), { depth: 0.045 + random() * 0.012, bevel: 0.01, segments: 1, rim: 0 }), { tone: -0.75 + random() * 0.4, wear: 0.1 }));
  return [...out, kit.place(kit.bevelBox(BLIND.half * 2 + 0.4, 0.09, 0.16, { bevel: 0.014, segments: 1, rim: 0 }), { at: [x, BLIND.low - 0.045, 0.03] })];
}
function oneWall(kit: Kit, side: Side, parts: Parts): void {
  const stand = (g: BufferGeometry) => Object.assign(kit.place(g, STAND[side]), { userData: { ...g.userData } }), long = side === "back" ? W : FINE, seed = ["back", "left", "right"].indexOf(side) * 7.3 + 2;
  const gable: V2[] = side === "back" ? [[-LAP, -SUNK], [W + LAP, -SUNK], [W + LAP, EAVES + 0.1], [W / 2, RIDGE + 0.2], [-LAP, EAVES + 0.1]] : box(-LAP, long + LAP, -SUNK, EAVES + 0.15);
  const holes = side === "back" ? [shift(opening(), WINDOW.x), box(DOOR.x - DOOR.half - 0.01, DOOR.x + DOOR.half + 0.01, 0.001, DOOR.height + 0.02)] : blinds(side), { face, edges, bricks } = plaster(kit, gable, holes, PATCHES[side], side === "back" ? 0.26 : 0.34);
  parts.plaster.push(stand(weather(kit, face, long, seed)), ...edges.map((g) => stand(wall(g))));
  parts.bricks.push(...bricks.map((g) => stand(wall(kit.paint(g, { tone: -0.4, dirt: 0.25 })))));
  if (side !== "back") for (const [i, z] of BLIND.z.entries()) {
    const hole = holes[i]!, x = along(side, z), back = kit.place(sheet(kit, hole, [], 0.25), { at: [0, 0, -BLIND.deep] });
    parts.plaster.push(...[kit.paint(kit.refine(rim(hole, [0.002, -BLIND.deep]), 0.2), { tone: -0.4 }), kit.paint(back, { tone: -0.7, dirt: 0.2 })].map((g) => stand(wall(g))));
    parts.stone.push(...trim(kit, x, seed + i).map((g) => stand(wall(g))));
  }
  parts.wood.push(...wainscot(kit, side === "back" ? [{ from: 0, to: 3.55 }, { from: 3.85, to: 12.15 }, { from: 12.45, to: DOOR.x - DOOR.half - 0.2 }, { from: DOOR.x + DOOR.half + 0.2, to: W }] : [{ from: 0, to: long }], side).map(stand));
}
/** Hinter der Kamera: grobe Wände, damit der Saal für das Licht geschlossen ist */
const beyond = (kit: Kit): BufferGeometry[] => [
  kit.place(sheet(kit, box(-0.2, FRONT - FINE + 0.3, -SUNK, EAVES + 0.15), [], 1.4), { at: [0, 0, FRONT], rotate: [0, 90, 0] }),
  kit.place(sheet(kit, box(-0.2, FRONT - FINE + 0.3, -SUNK, EAVES + 0.15), [], 1.4), { at: [W, 0, FINE - 0.1], rotate: [0, -90, 0] }),
  kit.place(sheet(kit, [[-LAP, -SUNK], [W + LAP, -SUNK], [W + LAP, EAVES + 0.1], [W / 2, RIDGE + 0.2], [-LAP, EAVES + 0.1]], [], 1.6), { at: [W, 0, FRONT], rotate: [0, 180, 0] }),
].map((g) => wall(kit.paint(g, { tone: -0.6, dirt: 0.3 })));

export default defineAsset({
  id: "festsaal-huelle",
  budget: { triangles: 140000, size: [16.8, 9.9, 17.4], tolerance: 1 },
  build(kit) {
    kit.ambient({ distance: 0.5, growth: 0.05, detail: 0.26, ground: false, wall: false });
    const parts: Parts = { plaster: beyond(kit), bricks: [], stone: [], wood: [...posts(kit), ...doorframe(kit)] };
    for (const side of ["back", "left", "right"] as const) oneWall(kit, side, parts);
    return kit.group(
      kit.mesh(wall(kit.merge(parts.plaster)), "putz"), kit.mesh(wall(kit.merge(parts.bricks)), "ziegel"), kit.mesh(kit.merge(floors(kit)), "dielen"),
      // Eigene Knoten: So verdecken aufgesetzte Teile die Flächen dahinter nicht zu schwarzen Flecken.
      kit.pivot("tragwerk", [0, 0, 0], kit.mesh(kit.merge(roof(kit)), "holz-dunkel")),
      kit.pivot("sockel", [0, 0, 0], kit.mesh(kit.merge(parts.wood), "holz-dunkel"), kit.mesh(wall(kit.merge(parts.stone)), "putz")),
    );
  },
});
