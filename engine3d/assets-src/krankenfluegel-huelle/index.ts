// Hülle des Krankenflügels: gekalkter Putz über einem Holzsockel, flache Tonne mit Gurtbögen, heller Plattenboden.
// Raumfest, Ursprung = Ecke hinten links. Alle Flächen zeigen nach innen, dahinter liegt eine zweite Haut gegen die Sonne.
// Nicht hier: Fenster samt Laibung (`krankenfluegel-fenster-*`), Vorhänge, Tür (`krankenfluegel-tuer`), Möbel.
import type { BufferGeometry } from "three";
import { edges } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { plankOf } from "../lehrsaal-huelle/slab.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { plaster, uneven, type Patch } from "../zimmer-huelle/plaster.ts";
import { slabs } from "./floor.ts";
import { arch, DADO, FRONT, LAP, ROOM, SUNK, VAULT, vaultLine, WINDOW } from "./measures.ts";
import { barrel, frame } from "./vault.ts";

const { w: W } = ROOM;
type Side = "back" | "left" | "right" | "front";
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
const STAND: Record<Side, { at: V3; rotate: V3 }> = {
  back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [W, 0, 0], rotate: [0, -90, 0] },
  left: { at: [0, 0, FRONT], rotate: [0, 90, 0] }, front: { at: [W, 0, FRONT], rotate: [0, 180, 0] },
};
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const wall = (g: BufferGeometry): BufferGeometry => { g.userData.uv = "wall"; return own(g); };
const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
const windows = (grow = 0) => WINDOW.x.map((x) => arch(WINDOW.half, WINDOW.spring, grow, -grow).map(([u, v]): V2 => [u + x, v + WINDOW.sill]));
const lengthOf = (side: Side) => (side === "left" || side === "right" ? FRONT : W);
/** Umriss der Wand: hinten und vorn ein Streifen, an den Seiten mit dem Bogen der Tonne */
const outlineOf = (side: Side): V2[] => (side === "back" || side === "front" ? box(-LAP, W + LAP, -SUNK, VAULT.spring + 0.05) : [[-LAP, -SUNK], [FRONT + LAP, -SUNK], [FRONT + LAP, VAULT.spring], ...vaultLine(28, 0.04).reverse(), [-LAP, VAULT.spring]]);
const PATCHES: Record<Side, Patch[]> = { back: [{ at: [9.42, 2.9], r: [0.2, 0.28], seed: "krank-r" }], left: [{ at: [FRONT - 1.5, 2.7], r: [0.3, 0.2], seed: "krank-l" }], right: [{ at: [2.9, 3.2], r: [0.34, 0.2], seed: "krank-tuer" }], front: [] };

/** Alter Kalk, jedes Jahr überstrichen: wolkig, unter den Fensterbänken von Regen gestreift, über dem Sockel abgegriffen */
function weather(kit: Kit, side: Side, g: BufferGeometry): BufferGeometry {
  const { noise } = kit, seed = ["back", "left", "right", "front"].indexOf(side) * 5.7 + 3, length = lengthOf(side);
  kit.paint(g, { tone: 0.85 });
  kit.paint(g, { tone: 0.15, where: ([x, y]) => Math.max(0, noise(x * 0.7 + seed, y * 0.8, 1.2) - 0.46) * 2.4 });
  kit.paint(g, { tone: 1, wear: 0.4, where: ([x, y]) => Math.max(0, Math.min(1, (noise(x * 1.3 + seed, y * 1.9, 6) - 0.62) * 10)) * 0.6 });
  kit.paint(g, { tone: -0.35, dirt: 0.3, where: ([x, y]) => Math.max(0, (y - 3.5) / 1.6, 0.6 - x / 0.7, 0.6 - (length - x) / 0.7) * 0.8 });
  if (side === "back") kit.paint(g, { tone: -0.5, dirt: 0.55, where: ([x, y]) => Math.max(...WINDOW.x.flatMap((w) => [-1, 1].map((s) => Math.max(0, 1 - Math.abs(x - w - s * (WINDOW.half + 0.06)) / 0.12)))) * Math.max(0, 1 - Math.abs(y - 1.0) / 0.5) * noise(x * 14, y * 0.8, 2) * 1.4 });
  return wall(kit.paint(g, { tone: 0.2, wear: 0.5, dirt: 0.2, where: ([x, y]) => Math.max(0, 1 - Math.abs(y - 1.25) / 0.3) * Math.max(0, noise(x * 2.3 + seed, y * 3, 9) - 0.42) * 1.5 }));
}

/** Sockel aus stehenden Brettern mit Fuß- und Deckleiste. Dunkel, damit das weiße Eisen der Betten davor steht. */
function dado(kit: Kit, length: number, seed: string): BufferGeometry[] {
  const random = kit.rng(`sockel-${seed}`), out: BufferGeometry[] = [], count = Math.round(length / 0.135), w = length / count;
  for (let i = 0; i < count; i++) {
    const g = kit.paint(kit.place(plankOf(kit, w - 0.004, DADO - 0.04, 0.026, { bevel: 0.007, rows: 3, ends: false, sides: false }), { at: [w * (i + 0.5), DADO / 2, 0.012 + random() * 0.004] }), { tone: -0.3 + random() * 0.4 });
    kit.paint(g, { wear: 0.5, where: ([x, y]) => Math.max(0, kit.noise(x * 6, y * 3, 5) - 0.5) * 2 });
    out.push(edges(kit, kit.paint(g, { dirt: 0.5, tone: -0.6, where: ([, y]) => Math.max(0, 1 - y / 0.3) }), 0.6));
  }
  const strip = (h: number, d: number, y: number, tone: number) => out.push(edges(kit, kit.place(kit.board(length, h, d, { bevel: 0.008, rim: 0, tone }), { at: [length / 2, y, d / 2 - 0.004] }), 0.8));
  strip(0.14, 0.045, 0.07, -0.45); strip(0.04, 0.075, DADO, 0.1); strip(0.045, 0.045, DADO - 0.05, -0.1);
  return out;
}

/** Zweite Haut hinter Wänden, Boden und Gewölbe: dicht für die Sonne. Hinter der Rückwand doppelt, dicht am Putz und außen an der Laibung: Eine
 * allein ließe steiles Licht unter der Fensterbank durch die Wand. */
const skin = (kit: Kit): BufferGeometry[] => [
  ...[[0.04, -WINDOW.depth - 0.03], [0.006, -0.032]].map(([grow, z]) => kit.place(sheet(kit, box(-1, W + 1, -0.2, 6.2), windows(grow).map((h) => [...h].reverse()), 9), { at: [0, 0, z] })),
  kit.place(plate(kit, FRONT + 1.8, 6.6), { at: [-0.12, 3, FRONT / 2 - 0.3], rotate: [0, 90, 0] }), kit.place(plate(kit, FRONT + 1.8, 6.6), { at: [W + 0.12, 3, FRONT / 2 - 0.3], rotate: [0, -90, 0] }),
  kit.place(plate(kit, W + 1.6, FRONT + 1.8), { at: [W / 2, -0.09, FRONT / 2 - 0.3], rotate: [-90, 0, 0] }), barrel(-0.8, W + 0.8, 3, { grow: 0.14, inside: false, steps: 20 }), barrel(-0.8, W + 0.8, 3, { grow: 0.12, steps: 20 }),
  kit.place(plate(kit, W + 1.6, 0.9), { at: [W / 2, VAULT.spring + 0.1, -0.2], rotate: [90, 0, 0] }),
].map((g) => own(kit.paint(g, { tone: -1, dirt: 1 })));

export default defineAsset({
  id: "krankenfluegel-huelle",
  budget: { triangles: 115000, size: [12, 6.6, 10.6], tolerance: 1 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const plain: BufferGeometry[] = [], bricks: BufferGeometry[] = [], boards: BufferGeometry[] = [], { wood, stone } = frame(kit), ground = slabs(kit);
    for (const side of ["back", "left", "right", "front"] as const) {
      const put = (g: BufferGeometry) => Object.assign(kit.place(g, STAND[side]), { userData: { ...g.userData } }), length = lengthOf(side), seen = side !== "front";
      const wallOf = plaster(kit, outlineOf(side), side === "back" ? windows() : [], PATCHES[side], seen ? (side === "back" ? 0.2 : 0.26) : 1.4);
      plain.push(put(weather(kit, side, seen ? uneven(kit, wallOf.face, [length, VAULT.spring], side.length * 3.1) : wallOf.face)), ...wallOf.edges.map((g) => put(wall(g))));
      bricks.push(...wallOf.bricks.map((g) => put(wall(kit.paint(g, { tone: -0.3, dirt: 0.3 })))));
      if (seen) boards.push(...dado(kit, length, side).map(put));
    }
    const vault = kit.paint(uneven(kit, barrel(-LAP, W + LAP, 0.24), [W, 9], 4), { tone: 0.7 });
    kit.paint(vault, { tone: -0.2, dirt: 0.35, where: ([x, , z]) => Math.max(0, kit.noise(x * 0.6, 3, z * 0.8) - 0.5) * 2.2 });
    return kit.group(
      kit.mesh(wall(kit.merge([...plain, wall(vault)])), "putz", { castShadow: false }),
      kit.mesh(wall(kit.merge(bricks)), "ziegel", { castShadow: false }),
      kit.mesh(own(kit.merge(ground.pale)), "putz", { castShadow: false }),
      Object.assign(kit.mesh(own(kit.merge(ground.dark)), "fliese", { castShadow: false }), { userData: { tile: 0.6 } }),
      kit.mesh(own(ground.bed), "stein", { castShadow: false }),
      kit.mesh(own(kit.merge(skin(kit))), "holz-dunkel"),
      kit.pivot("tragwerk", [0, 0, 0], kit.mesh(kit.merge(wood), "holz-dunkel"), kit.mesh(kit.merge(stone), "stein")),
      kit.pivot("sockel", [0, 0, 0], kit.mesh(kit.merge(boards), "holz", { castShadow: false })),
      kit.marker("emit", "staub", [4.6, 2, 2.2]),
    );
  },
});
