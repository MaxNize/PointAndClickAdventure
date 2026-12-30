// Hülle der Halle: gekalkte Tonne quer über den Raum, Gurtbögen auf Wandpfeilern, dunkler Steinsockel, eine Nische in der Rückwand.
// Raumfest, Ursprung = Ecke hinten links. Alle Flächen zeigen nach innen, dahinter liegt eine zweite Haut gegen die Sonne.
// Nicht hier: Fenster samt Laibung (`halle-fenster`), Kellertür, Treppe, Möbel. Hier sind nur ihre Öffnungen.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { KALK, limewash } from "../kit/kalk.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { ceilingAt, vault } from "../kit/vault.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { type Patch, plaster, rim, uneven } from "../zimmer-huelle/plaster.ts";
import { slabs } from "./floor.ts";
import { arch, CELLAR, CROSSWISE, FRONT, LAP, moved, NICHE, ROOM, STAIR, SUNK, TUN, WINDOW } from "./measures.ts";
import { cornice, dado, frame, runs, surround } from "./stonework.ts";

const { w: W } = ROOM, SPRING = TUN.spring, TOP = SPRING + TUN.rise;
type Side = "back" | "left" | "right" | "front";
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
const STAND: Record<Side, { at: V3; rotate: V3 }> = { back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [W, 0, 0], rotate: [0, -90, 0] }, left: { at: [0, 0, FRONT], rotate: [0, 90, 0] }, front: { at: [W, 0, FRONT], rotate: [0, 180, 0] } };
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const wall = (g: BufferGeometry): BufferGeometry => { g.userData.uv = "wall"; return own(g); };
const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
const window = (grow = 0) => moved(arch(WINDOW.half, WINDOW.spring, grow, -grow), FRONT - WINDOW.z, WINDOW.sill), cellar = box(FRONT - CELLAR.z - CELLAR.half, FRONT - CELLAR.z + CELLAR.half, -SUNK / 2, CELLAR.top);
const HOLES: Record<Side, V2[][]> = { back: [moved(arch(NICHE.half, NICHE.spring, 0, -SUNK / 2), NICHE.x, 0)], left: [window(), cellar], right: [moved(arch(STAIR.half, STAIR.spring, 0, -SUNK / 2), STAIR.z, 0)], front: [] };
/** Abgeplatzter Kalk, nur weit weg von Klickzielen und Strahl */
const PATCHES: Record<Side, Patch[]> = { back: [{ at: [13.1, 2.7], r: [0.24, 0.3], seed: "halle-r" }, { at: [1.15, 2.95], r: [0.26, 0.2], seed: "halle-l" }], left: [{ at: [FRONT - 1.2, 3.1], r: [0.28, 0.2], seed: "halle-keller" }], right: [{ at: [4.2, 3.3], r: [0.32, 0.22], seed: "halle-treppe" }], front: [] };
/** Stirnwand mit dem Bogen der Tonne, hinten und vorn ein Streifen bis zum Kämpfer */
const gable = (grow: number, steps = 30): V2[] => [[-LAP, -SUNK], [FRONT + LAP, -SUNK], [FRONT + LAP, SPRING], ...Array.from({ length: steps + 1 }, (_, i): V2 => { const u = (FRONT / 2) * (1 + Math.cos((Math.PI * i) / steps)); return [u, ceilingAt(TUN, u, 0) + grow]; }), [-LAP, SPRING]];
const isGable = (side: Side) => side === "left" || side === "right", lengthOf = (side: Side) => (isGable(side) ? FRONT : W);

/** Alter Kalk. Unter dem Fenster läuft Regen herab, der Kalk ist dort streifig dunkel. */
function weather(kit: Kit, side: Side, g: BufferGeometry): BufferGeometry {
  limewash(kit, g, { size: [lengthOf(side), isGable(side) ? TOP : SPRING], seed: side.length * 5.7 + 3, damp: 0 });
  if (side === "left") kit.paint(g, { tone: -0.5, dirt: 0.5, where: ([x, y]) => Math.max(0, 1 - Math.abs(x - FRONT + WINDOW.z) / 1.4) * Math.max(0, Math.min(1, (WINDOW.sill - y) * 6)) * Math.max(0, 1 - (WINDOW.sill - y) / 1.5) * kit.noise(x * 13, y * 0.7, 2) * 1.2 });
  return wall(g);
}
/** Halbrunde Nische mit Muschelgewölbe, im Ton dunkler als die Wand */
function niche(kit: Kit): BufferGeometry {
  const { half, spring, depth } = NICHE, across = 28, low = 9, high = 10, points: number[] = [], index: number[] = [], n = across + 1;
  for (let k = 0; k <= low + high; k++) for (let i = 0; i <= across; i++) {
    const a = Math.PI * (1 - i / across), b = (Math.PI / 2) * Math.max(0, (k - low) / high), y = k <= low ? -SUNK / 2 + ((spring + SUNK / 2) * k) / low : spring + Math.sin(b) * half;
    points.push(NICHE.x + Math.cos(a) * half * Math.cos(b), y, -Math.sin(a) * depth * Math.cos(b));
  }
  for (let k = 0; k < low + high; k++) for (let i = 0; i < across; i++) { const a = k * n + i, b = a + n; index.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = finish({ points, index }, { crease: 60 });
  kit.paint(g, { tone: -0.35, dirt: 0.22 });
  kit.paint(g, { tone: -0.8, dirt: 0.5, where: ([x, y, z]) => Math.min(1, Math.max(0, -z / depth - 0.4) * 0.9 + Math.max(0, kit.noise(x * 1.4, y * 1.6, 7) - 0.5) * 1.4) });
  return wall(g);
}
/** Laibung und dunkle Rückwand hinter der Kellertür, damit die offene Tür in die Tiefe führt */
const recess = (kit: Kit): BufferGeometry[] => [rim(cellar, [0.002, -0.2, -CELLAR.depth]), kit.place(plate(kit, 2 * CELLAR.half, CELLAR.top + 0.1), { at: [FRONT - CELLAR.z, CELLAR.top / 2, -CELLAR.depth] })].map((g) => wall(kit.place(kit.paint(g, { tone: -1, dirt: 0.7 }), STAND.left)));

const flipped = (g: BufferGeometry): BufferGeometry => { const i = g.index!.array, out = i.slice(); for (let k = 0; k < i.length; k += 3) { out[k + 1] = i[k + 2]!; out[k + 2] = i[k + 1]!; } g.index!.array.set(out); g.computeVertexNormals(); return g; };
/** Zweite Haut hinter Wänden, Boden und Tonne: dicht für die Sonne. Hinter der Fensterwand doppelt, dicht am Putz und außen an der Laibung: Eine allein ließe schräges Licht neben dem Fenster durch die Wand. Nichts davon ragt in den Raum, sonst steht ein schwarzer Strich über dem Gesims. */
function skin(kit: Kit): BufferGeometry[] {
  const over = (grow: number) => { const g = vault({ ...TUN, w: FRONT + 2 * grow, rise: TUN.rise + grow }, { across: 24, along: 5, lap: 0.7 }); return kit.place(g, { at: [0, 0, FRONT + grow], rotate: [0, 90, 0] }); };
  const holed = (holes: V2[][], z: number) => kit.place(kit.place(sheet(kit, box(-1, FRONT + 1, -0.2, TOP + 0.3), holes, 9), { at: [0, 0, z] }), STAND.left);
  return [holed([window(0.006), cellar], -0.032), holed([window(0.04)], -WINDOW.depth - 0.06), kit.place(plate(kit, W + 1.6, SPRING + 0.6), { at: [W / 2, SPRING / 2, FRONT + 0.05], rotate: [0, 180, 0] }),
    kit.place(plate(kit, W + 1.6, SPRING + 0.6), { at: [W / 2, SPRING / 2, -NICHE.depth - 0.1] }), kit.place(plate(kit, W + 1.6, FRONT + 2.4), { at: [W / 2, -0.09, FRONT / 2], rotate: [-90, 0, 0] }), over(0.12), flipped(over(0.14)),
    ...[-0.74, FRONT + 0.74].map((z) => kit.place(plate(kit, W + 1.6, 1.4), { at: [W / 2, SPRING + 0.12, z], rotate: [90, 0, 0] }))].map((g) => own(kit.paint(g, { tone: -1, dirt: 1 })));
}
/** Sockel, Gesims und Gewände der Stirnwände. Am Fenster setzt das Gesims aus, sonst läge es quer im Strahl. */
function trim(kit: Kit): BufferGeometry[] {
  const put = (side: Side) => (g: BufferGeometry) => kit.place(g, STAND[side]), seam = (side: Side, u: number, half: number, over: V2[] = []) => [...cornice(kit, runs(FRONT, over)), ...dado(kit, runs(FRONT, [[u, half]]), side)].map(put(side));
  return [...seam("left", FRONT - CELLAR.z, CELLAR.half + 0.16, [[FRONT - WINDOW.z, WINDOW.half + 0.2]]), ...seam("right", STAIR.z, STAIR.half + 0.17), ...surround(kit, "halle-treppe", { half: STAIR.half, spring: STAIR.spring }).map((g) => put("right")(kit.place(g, { at: [STAIR.z, 0, 0] })))];
}

export default defineAsset({
  id: "halle-huelle",
  budget: { triangles: 115000, size: [16, 6.9, 13.4], tolerance: 0.8 },
  build(kit) {
    kit.ambient({ distance: 0.5, growth: 0.05, detail: 0.22, ground: false, wall: false });
    const plain: BufferGeometry[] = [niche(kit), ...recess(kit)], bricks: BufferGeometry[] = [], ground = slabs(kit);
    for (const side of ["back", "left", "right", "front"] as const) {
      const put = (g: BufferGeometry) => Object.assign(kit.place(g, STAND[side]), { userData: { ...g.userData } }), length = lengthOf(side), seen = side !== "front";
      const made = plaster(kit, isGable(side) ? gable(0.05) : box(-LAP, W + LAP, -SUNK, SPRING + 0.05), HOLES[side], PATCHES[side], side === "back" ? 0.3 : seen ? 0.42 : 1.6);
      plain.push(put(weather(kit, side, seen ? uneven(kit, made.face, [length, isGable(side) ? TOP : SPRING], side.length * 3.1) : made.face)), ...made.edges.map((g) => put(wall(g))));
      bricks.push(...made.bricks.map((g) => put(wall(kit.paint(g, KALK.brick)))));
    }
    const top = kit.deform(vault(TUN, { across: 46, along: 48, lap: 0.02 }), (p) => { p.y -= 0.016 * kit.noise(p.x * 1.3, 1, p.z * 1.4) * Math.min(1, Math.max(0, (p.y - SPRING) / 0.4)); }, { crease: 34 });
    kit.paint(top, { tone: KALK.vault });
    kit.paint(top, { ...KALK.soot, where: ([x, , z]) => Math.max(0, kit.noise(x * 0.6, 3, z * 0.7) - 0.5) * 2.2 });
    plain.push(wall(kit.place(top, CROSSWISE)));
    return kit.group(
      kit.mesh(wall(kit.merge(plain)), "putz", { castShadow: false }), kit.mesh(wall(kit.merge(bricks)), "ziegel", { castShadow: false }),
      kit.mesh(own(kit.merge(ground.pale)), "putz", { castShadow: false }), kit.mesh(own(kit.merge([...ground.dark, ground.bed])), "stein", { castShadow: false }),
      kit.mesh(own(kit.merge(skin(kit))), "holz-dunkel"),
      kit.pivot("halle-tragwerk", [0, 0, 0], kit.mesh(kit.merge([...frame(kit), ...trim(kit)]), "stein")),
      kit.marker("emit", "halle-staub", [6.2, 2.4, 2.2]),
    );
  },
});
