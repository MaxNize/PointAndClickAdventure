// Hülle des Salons der Gründerfamilie: dunkle Täfelung bis 3,2 m, darüber Samt auf der Wand, Kassettendecke, Fischgrät mit Teppich und vier
// schmale Fenster aus Milchglas hinter den Vorhängen. Raumfest, Ursprung = Ecke hinten links. Alle Flächen zeigen nach innen.
// Nicht hier: Vorhänge (`anwesen-vorhang-*`), Türblatt (`anwesen-tuer`), Möbel. Kein Gold im ganzen Raum, auch kein Messing und kein Kupfer.
import type { BufferGeometry } from "three";
import { edges } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { rim } from "../zimmer-huelle/plaster.ts";
import { carpet, ground, herringbone } from "./floor.ts";
import { box, DADO, DOOR, FRONT, LAP, ROOM, SUNK, WINDOW, windows } from "./measures.ts";
import { battens, doorCasing, fielded, overDoor, panelled, type Run, sashes, underWindow, windowCasing } from "./panelling.ts";

const { w: W, h: H } = ROOM;
type Side = "back" | "left" | "right";
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
const STAND: Record<Side | "front", { at: V3; rotate: V3 }> = {
  back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [W, 0, 0], rotate: [0, -90, 0] },
  left: { at: [0, 0, FRONT], rotate: [0, 90, 0] }, front: { at: [W, 0, FRONT], rotate: [0, 180, 0] },
};
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const stand = (kit: Kit, side: Side | "front") => (g: BufferGeometry): BufferGeometry => Object.assign(kit.place(g, STAND[side]), { userData: { ...g.userData } });
const DOOR_AT = FRONT - DOOR.z;
/** Wandstücke zwischen den Öffnungen, samt deren Rahmen von 12 cm */
function runsOf(side: Side): Run[] {
  const length = side === "back" ? W : FRONT, holes = side === "back" ? WINDOW.x.map((x) => [x, WINDOW.half + 0.12]) : side === "left" ? [[DOOR_AT, DOOR.half + 0.12]] : [];
  return [...holes, [length, 0]].map(([x, half], i) => ({ from: i ? holes[i - 1]![0]! + holes[i - 1]![1]! : 0, to: x! - half! }));
}
/** Bespannung über der Täfelung: oben vom Ruß der Kerzen dunkler */
function hangings(kit: Kit, length: number, holes: boolean): BufferGeometry {
  const g = kit.paint(sheet(kit, box(-LAP, length + LAP, DADO - 0.08, H + 0.1), holes ? windows(0.01).map((h) => h.map(([x, y]): [number, number] => [x, Math.max(y, DADO - 0.05)])) : [], 0.3), { tone: -0.35 });
  kit.paint(g, { tone: -0.8, where: ([x, y]) => Math.max(0, kit.noise(x * 0.9 + length, y * 1.1, 2) - 0.45) * 1.8 });
  return own(kit.paint(g, { tone: -1, dirt: 0.4, where: ([, y]) => Math.max(0, (y - 4.3) / 0.8) }));
}
/** Kassetten: Balken längs und quer, dazwischen je eine Füllung */
function ceiling(kit: Kit): BufferGeometry[] {
  const nx = 8, nz = 6, a = W / nx, b = FRONT / nz, out: BufferGeometry[] = [], down = (g: BufferGeometry, x: number, y: number, z: number) => kit.place(g, { at: [x, y, z], rotate: [90, 0, 0] });
  const beam = (long: number, seed: number) => plankOf(kit, 0.2, long, 0.22, { bevel: 0.014, rows: Math.round(long / 0.8), ends: false, tone: -0.35 + (seed % 3) * 0.12 });
  for (let i = 0; i <= nx; i++) out.push(edges(kit, down(beam(FRONT + 0.4, i), i * a, H - 0.11, FRONT / 2), 0.4));
  for (let k = 0; k <= nz; k++) out.push(edges(kit, down(lying(kit, beam(W + 0.4, k + 1), [0, 0, 0]), W / 2, H - 0.105, k * b), 0.4));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) out.push(kit.paint(down(fielded(kit, a - 0.19, b - 0.19, "x", i * 1.7 + k), (i + 0.5) * a, H - 0.03, (k + 0.5) * b), { tone: -0.5 + kit.noise(i * 3.1, k * 2.3, 1) * 0.4 }));
  return out;
}
/** Milchglas im Schneelicht des Abends: unten heller, zum Himmel hin tief blau */
const panes = (kit: Kit): BufferGeometry => {
  const { half, sill, top, pane } = WINDOW, high = top - sill;
  const g = kit.merge(WINDOW.x.map((x) => kit.place(kit.refine(plate(kit, 2 * half, high), 0.3), { at: [x, (sill + top) / 2, pane] })));
  return own(kit.paintColor(kit.paintColor(g, "#3d5288", { occlusion: 0 }), "#8ea6dc", { occlusion: 0, where: ([, y]) => Math.max(0, 1 - (y - sill) / (high * 0.8)) }));
};
/** Zweite Haut: hinter der Rückwand beidseitig und nur mit den Fenstern darin, sonst fiele das Licht von draußen durch die Wand. */
const skin = (kit: Kit): BufferGeometry[] => [
  ...[[0.03, -WINDOW.deep - 0.02], [0.006, -0.03]].map(([grow, z]) => kit.place(sheet(kit, box(-1, W + 1, -0.2, H + 0.4), windows(grow).map((h) => [...h].reverse()), 9), { at: [0, 0, z!] })),
  kit.place(sheet(kit, box(-1, W + 1, -0.2, H + 0.4), windows(0.03).map((h) => h.map(([x, y]): [number, number] => [W - x, y])), 9), { at: [W, 0, -0.035], rotate: [0, 180, 0] }),
  kit.place(plate(kit, W + 1.6, FRONT + 1.4), { at: [W / 2, H + 0.12, FRONT / 2], rotate: [90, 0, 0] }), kit.place(plate(kit, W + 1.6, FRONT + 1.4), { at: [W / 2, -0.09, FRONT / 2], rotate: [-90, 0, 0] }),
].map((g) => own(kit.paint(g, { tone: -1, dirt: 1 })));

export default defineAsset({
  id: "anwesen-huelle",
  budget: { triangles: 105000, size: [13.6, 5.5, 10.9], tolerance: 0.8 },
  build(kit) {
    kit.ambient({ distance: 0.35, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const wood: BufferGeometry[] = [], cloth: BufferGeometry[] = [];
    for (const side of ["back", "left", "right"] as const) {
      const put = stand(kit, side), length = side === "back" ? W : FRONT;
      cloth.push(put(hangings(kit, length, side === "back")));
      wood.push(...[...runsOf(side).flatMap((run) => panelled(kit, run, side)), ...battens(kit, length, H)].map(put));
    }
    wood.push(...WINDOW.x.flatMap((x) => [...windowCasing(kit, x), ...underWindow(kit, x), ...sashes(kit, x)]), ...[...doorCasing(kit, DOOR_AT), ...overDoor(kit, DOOR_AT)].map(stand(kit, "left")));
    // Hinter Fenstern und Tür: Laibungen und die Fläche hinter dem Türblatt. Vorderwand grob, sie steht hinter der Kamera.
    const deep = [...windows().map((h) => kit.refine(rim(h, [0.002, -WINDOW.deep]), 0.4)), stand(kit, "left")(sheet(kit, box(DOOR_AT - DOOR.half - 0.02, DOOR_AT + DOOR.half + 0.02, -SUNK, DOOR.height + 0.02), [], 0.6)), stand(kit, "front")(sheet(kit, box(-LAP, W + LAP, -SUNK, H + 0.1), [], 1.4))];
    return kit.group(
      kit.mesh(kit.merge(cloth), "samt", { castShadow: false }), kit.mesh(own(kit.merge(deep.map((g) => own(kit.paint(g, { tone: -0.6, dirt: 0.2 }))))), "holz-dunkel", { castShadow: false }),
      kit.mesh(panes(kit), "bild", { castShadow: false }), kit.mesh(own(kit.merge(skin(kit))), "holz-dunkel"),
      kit.mesh(kit.merge([ground(kit)]), "holz-dunkel", { castShadow: false }), kit.mesh(own(kit.merge(herringbone(kit))), "dielen", { castShadow: false }),
      // Eigene Knoten: So verdecken aufgesetzte Teile die Flächen dahinter nicht zu schwarzen Flecken.
      kit.pivot("teppich", [0, 0, 0], kit.mesh(own(kit.merge(carpet(kit))), "samt", { castShadow: false })),
      kit.pivot("getaefel", [0, 0, 0], kit.mesh(kit.merge(wood), "holz-dunkel")),
      kit.pivot("kassetten", [0, 0, 0], kit.mesh(kit.merge(ceiling(kit)), "holz-dunkel")),
    );
  },
});
