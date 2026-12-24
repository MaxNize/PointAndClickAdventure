// Stilprobe: die Werkstatt als leere Hülle, an der sich Licht und Materialien messen. Raumfest wie
// `werkstatt-huelle` (Ursprung = Ecke hinten links, 1 : 1 im Grundriss), damit die Lichtwerte unverändert ins Spiel passen.
// Nur zum Vergleichen: Im Spiel steht werkstatt-huelle.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { finish } from "../kit/solid.ts";
import { archway, looseBricks, mortar, SUNK, voussoirs, wall } from "./bricks.ts";
import { crate, pipe, post, windowUnit } from "./fittings.ts";
import { layPlanks } from "./planks.ts";

const W = 9.6, D = 5.4, H = 4.4, WALL = 0.4, BEAM = 4;
const SILL = 2.45, WINDOW = { width: 2.6, spring: 3.4, crown: 3.85 };
const DOOR = { at: 1.5, width: 1.1, spring: 1.95, crown: 2.35 };
/** Mitte der Presse und ihr Rohrflansch. */
const PRESS = { x: 7, z: 0.6, flange: [7, 0.475] as [number, number], top: 2.412 };

/** Nagelkopf: flacher Kegel aus sechs Dreiecken. */
const NAIL = finish({ points: [0, 0.0014, 0, ...Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * 0.006, 0.0002, -Math.sin((i * Math.PI) / 3) * 0.006]).flat()], index: Array.from({ length: 6 }, (_, i) => [0, 1 + i, 1 + ((i + 1) % 6)]).flat() });

/** Selbst bemalt: `kit.mesh` soll nicht noch einmal Kanten malen. */
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

const near = (a: number, b: number, r: number) => Math.max(0, 1 - Math.abs(a - b) / r);
/** Lauf vor der Presse, zur Tür und durch die Raummitte. */
const path = (x: number, z: number) => Math.max(near(z, 1.5, 0.55) * (x > 5.6 ? 1 : 0.3), near(z, 3, 0.7) * 0.5, near(x, 6.1, 0.5) * near(z, 1.6, 1));
const oil = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) => Math.max(0, 1 - Math.hypot((x - cx) / rx, (z - cz) / rz));

export default defineAsset({
  id: "stilprobe",
  budget: { triangles: 125000, size: [W + 1, H + WALL, D + WALL], tolerance: 0.3 },
  build(kit) {
    kit.ambient({ distance: 0.45, growth: 0.12, detail: 0.15, ground: false, wall: false });
    const window = archway(W / 2, WINDOW.width, SILL, WINDOW.spring, WINDOW.crown), door = archway(DOOR.at, DOOR.width, -0.01, DOOR.spring, DOOR.crown);
    // Rechte Wand: gebaut in XY, dann gedreht. Lokal x = z, Vorderseite zeigt nach −X.
    const right = { at: [W, 0, 0] as [number, number, number], rotate: [0, -90, 0] as [number, number, number] };
    const rightWall = kit.refine(kit.extrude([[0, -SUNK], ...door.outline.slice(0, 1).map(([x]) => [x, -SUNK] as [number, number]), ...[...door.outline.slice(2)].reverse(), [door.outline[1][0], -SUNK], [D, -SUNK], [D, H], [0, H]], { depth: WALL, bevel: 0.004, segments: 1, rim: 0 }), 0.35);

    const floor = layPlanks(kit, { width: W, length: D, board: 0.155, seed: "boden", pieces: [1.3, 2.7], tone: 0.42, rough: 0.0022, step: (x, z) => (x > 6.1 && x < 7.9 && z > 0.6 && z < 1.8 ? 0.06 : 0.45) }, (g) => {
      kit.paint(g, { wear: 0.12 });
      kit.paint(g, { wear: 0.8, where: ([x, , z]) => path(x, z) * (0.55 + 0.45 * kit.noise(x * 3, 0, z * 2)) });
      kit.paint(g, { dirt: 0.5, where: ([, , z]) => Math.max(0, 1 - z / 0.5) * 0.7 });
      return kit.paint(g, { dirt: 1, where: ([x, , z]) => Math.min(1, 2.2 * Math.max(oil(x, z, 6.95, 1.27, 0.62, 0.3), oil(x, z, 7.42, 1.42, 0.24, 0.14))) });
    });
    const nails = floor.flatMap((b) => (b.x > 4 && b.from < 4.6 ? [b.from + 0.035, b.to - 0.035].filter((z) => z > 0.05 && z < D - 0.05).flatMap((z) => [-0.045, 0.045].map((o) => [b.x + o, 0.0012, z] as [number, number, number])) : []));
    const ceiling = layPlanks(kit, { width: D, length: W, board: 0.2, seed: "decke", pieces: [2.6, 3.4], tone: 0.2, rough: 0.004 }).map((b) => kit.place(kit.paint(b.geometry, { tone: -0.7, where: () => 0.8 }), { at: [0, H, 0], rotate: [180, 90, 0] }));
    const bricks: BufferGeometry[] = [
      ...looseBricks(kit, [W, H], [window], 1.3, "hinten"), ...voussoirs(kit, window, "fenster"), mortar(kit, window),
      ...[...looseBricks(kit, [D, H], [door], 1.2, "rechts"), ...voussoirs(kit, door, "tuer"), mortar(kit, door)].map((g) => kit.place(g, right)),
    ];
    const bricked = own(kit.merge(bricks));
    bricked.userData.uv = "wall";
    const skirting = (length: number) => kit.board(length, 0.12, 0.024, { bevel: 0.006 }), doorZ = [DOOR.at - DOOR.width / 2, DOOR.at + DOOR.width / 2];
    const leaf = Array.from({ length: 7 }, (_, i) => kit.place(kit.board(DOOR.width / 7 - 0.004, 2.34 - 0.055 * (i - 3) ** 2 * 0.72, 0.045), { at: [(i - 3) * (DOOR.width / 7), 1.17 - 0.02 * (i - 3) ** 2, 0] }));
    return kit.group(
      kit.mesh(wall(kit, [W, H], [window], WALL), "ziegel"),
      kit.mesh(kit.place(kit.place(rightWall, { at: [0, 0, -WALL] }), right), "ziegel"),
      kit.mesh(kit.place(kit.refine(kit.extrude([[0, -SUNK], [D, -SUNK], [D, H], [0, H]], { depth: WALL, bevel: 0, rim: 0 }), 0.35), { at: [-WALL, 0, D], rotate: [0, 90, 0] }), "ziegel"),
      // Ecken hinten schließen, sonst fällt dort ein Streifen Sonne in den Raum
      kit.mesh(kit.merge([-WALL / 2, W + WALL / 2].map((x) => kit.place(kit.bevelBox(WALL + 0.01, H, WALL, { bevel: 0 }), { at: [x, H / 2, -WALL / 2 - 0.002] }))), "holz-dunkel"),
      // Als `pivot:`, damit sie die Wand nicht verdecken: Wandpunkte hinter einem Stein würden sonst schwarze Flecken.
      kit.pivot("steine", [0, 0, 0], kit.mesh(bricked, "ziegel")),
      kit.mesh(own(kit.merge(floor.map((b) => b.geometry))), "dielen"),
      kit.mesh(kit.merge(nails.map((at) => kit.place(NAIL, { at }))), "eisen-matt", { castShadow: false }),
      kit.mesh(kit.merge(ceiling), "holz-dunkel"),
      // Unterboden und Dach, dicht für die Sonne. `schnitt` wirft keinen Schatten, deshalb Holz.
      kit.mesh(kit.merge(kit.place(kit.bevelBox(W + 0.8, 0.05, D + WALL, { bevel: 0 }), { at: [W / 2, -0.075, D / 2 - WALL / 2] }), kit.place(kit.bevelBox(W + 0.8, 0.1, D + WALL, { bevel: 0 }), { at: [W / 2, H + 0.09, D / 2 - WALL / 2] })), "holz-dunkel"),
      kit.mesh(kit.merge(kit.place(kit.board(W, 0.24, 0.25, { bevel: 0.014 }), { at: [W / 2, BEAM + 0.12, 0.425] }), ...[1.6, 4.8, 8].map((x) => kit.place(kit.paint(kit.board(0.2, 0.26, D - 0.02, { bevel: 0.012 }), { tone: -0.9, dirt: 0.6 }), { at: [x, H - 0.13, D / 2] }))), "holz-dunkel"),
      kit.mesh(kit.merge(kit.place(skirting(W - 0.02), { at: [W / 2, 0.06, 0.013] }), kit.place(skirting(D - 0.02), { at: [0.013, 0.06, D / 2], rotate: [0, 90, 0] }), kit.place(skirting(D - doorZ[1] - 0.14), { at: [W - 0.013, 0.06, (D + doorZ[1] + 0.14) / 2], rotate: [0, 90, 0] }), kit.place(skirting(doorZ[0] - 0.14), { at: [W - 0.013, 0.06, (doorZ[0] - 0.14) / 2], rotate: [0, 90, 0] })), "holz-dunkel"),
      post(kit, 0.1, BEAM), post(kit, W - 0.1, BEAM),
      windowUnit(kit, window, SILL, WINDOW.width, WINDOW.crown),
      pipe(kit, 3.965, PRESS.flange, PRESS.top),
      // Türblatt mit Bändern, tief in der Laibung
      kit.mesh(kit.merge(leaf.map((g) => kit.place(g, { at: [W + 0.3, 0, DOOR.at], rotate: [0, -90, 0] }))), "holz"),
      kit.mesh(kit.merge([0.5, 1.6].map((y) => kit.place(kit.bevelBox(DOOR.width - 0.14, 0.07, 0.012), { at: [W + 0.27, y, DOOR.at + 0.05], rotate: [0, -90, 0] }))), "gusseisen"),
      kit.mesh(kit.merge(kit.rivets([0.5, 1.6].flatMap((y) => [-0.4, -0.2, 0, 0.2, 0.4].map((z) => [W + 0.264, y, DOOR.at + 0.05 + z] as [number, number, number])), { radius: 0.012, up: [-1, 0, 0] }), kit.place(kit.lathe([[0.03, -0.008], [0.046, -0.008], [0.046, 0.008], [0.03, 0.008]], { segments: 28 }), { at: [W + 0.255, 1.05, DOOR.at - 0.4], rotate: [0, 0, 90] })), "messing"),
      kit.mesh(kit.place(kit.board(0.42, 0.03, DOOR.width, { along: "z" }), { at: [W + 0.2, 0.008, DOOR.at] }), "holz-dunkel"),
      Object.assign(crate(kit, 0.68, 0.46, 0.5), { name: "" }).translateX(9.02).translateZ(0.42).rotateY(-0.09),
      Object.assign(crate(kit, 0.46, 0.32, 0.36), { name: "" }).translateX(8.95).translateY(0.485).translateZ(0.36).rotateY(0.21),
    );
  },
});
