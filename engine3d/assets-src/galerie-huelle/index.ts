// Saal der Tiefe, Hülle: Wände, Kassettendecke mit Laterne, Gurtbogen, Boden und Vorderwand. Raumfest, Ursprung = Ecke hinten links.
// In der Rückwand ist das Loch für das begehbare Gemälde (`PICTURE`), Rahmen und Stufe bringt `gemaelde` mit.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { long, occlude, own, stone } from "./bau.ts";
import { floor } from "./boden.ts";
import { arch } from "./bogen.ts";
import { ceiling } from "./decke.ts";
import { entablature, RAIL_PROFILE, RUNS } from "./gebaelk.ts";
import { D, DADO, DOOR, H, PICTURE, PILASTERS, RAIL, SUNK, X0, X1 } from "./masse.ts";
import { against, lines, moulding, sheet, type Side } from "./relief.ts";
import { dusk, frontWall } from "./vorderwand.ts";
import { bayFrame, BAYS, dado, DADOS, damask, ground, pattern, pilaster } from "./wand.ts";

export default defineAsset({
  id: "galerie-huelle",
  budget: { triangles: 70000, size: [7.36, H + SUNK + 0.5, D + 0.16], tolerance: 0.3 },
  build(kit) {
    kit.ambient(false); // Verdeckung rechnet `occlude` nur für das Relief, große Flächen bleiben ohne Zacken
    // Drei Zonen in einer Ebene, ohne offene Stöße: unten Putz hinter dem Lambris, in der Mitte Stoff, oben Putz hinter dem Gebälk
    const zones = (xs: number[], open: (x: number, y: number) => boolean = () => false, stops: number[] = []) => [[-SUNK, DADO.top], [DADO.top, RAIL + 0.04], [RAIL + 0.04, H]].map(([a, b]) => sheet(xs, lines([a, ...stops.filter((y) => y > a && y < b), b], 0.6), open));
    const walls = ([
      ["hinten", zones(lines([X0 - SUNK, PICTURE.x0, PICTURE.x1, X1 + SUNK], 0.6), (x, y) => x > PICTURE.x0 && x < PICTURE.x1 && y > PICTURE.y0 && y < PICTURE.y1, [PICTURE.y0, PICTURE.y1])],
      ["links", zones(lines([-D - SUNK, -DOOR.to, -DOOR.from, SUNK], 0.6), (x, y) => -x > DOOR.from && -x < DOOR.to && y < DOOR.top, [DOOR.top])],
      ["rechts", zones(lines([-SUNK, D + SUNK], 0.6))], ["vorn", zones(lines([-X1 - SUNK, -X0 + SUNK], 0.6))],
    ] as [Side, BufferGeometry[]][]).map(([side, list]) => list.map((g) => against(kit, side, g, 0)));
    const plaster = walls.flatMap(([low, , high]) => [low, high]).map((g) => own(kit.paint(g, { tone: -1, dirt: 0.8 })));

    const dados = DADOS.map(([side, a, b], i) => dado(kit, side, a, b, `${side}-${i}`)), pilasters = PILASTERS.map(([side, at]) => pilaster(kit, side, at)), frames = BAYS.map((bay) => bayFrame(kit, bay));
    const rails = RUNS.map(([side, a, b]) => against(kit, side, own(long(kit, moulding(b - a, RAIL_PROFILE))), (a + b) / 2)), order = RUNS.flatMap(([side, a, b, marks]) => entablature(kit, side, a, b, marks));
    const gate = arch(kit), roof = ceiling(kit), base = floor(kit), front = frontWall(kit);
    const relief = occlude(kit, {
      wood: [...dados.flatMap((d) => d.wood), ...frames.map((f) => f.wood), ...rails, ...roof.wood, ...front.wood],
      stone: [...pilasters.flatMap((p) => p.stone), ...gate.stone, ...front.stone],
      plaster: [...order, ...gate.stucco, ...roof.plaster, ...front.plaster],
      gold: [...[...dados, ...frames].map((d) => d.gold), ...pilasters.flatMap((p) => p.gold), ...gate.gold, ...roof.gold, ...front.gold],
      cloth: [pattern(kit, kit.merge(...BAYS.flatMap((bay) => damask(kit, bay)), ...front.cloth))],
    });

    return kit.group(
      kit.mesh(kit.merge(...plaster, relief.plaster), "putz"), kit.mesh(kit.merge(ground(kit, kit.merge(...walls.map((z) => z[1]))), relief.cloth), "samt"),
      kit.mesh(kit.merge(...base.tiles), "fliese"), stone(kit, [...gate.core, ...base.border, relief.stone]), kit.mesh(kit.merge(...base.brass), "messing", { castShadow: false }),
      kit.mesh(relief.wood, "holz-dunkel"), kit.mesh(relief.gold, "gold", { castShadow: false }),
      kit.mesh(kit.merge(...front.wax), "wachs", { castShadow: false }), kit.mesh(kit.merge(...front.flame), "leuchten-flamme", { castShadow: false }),
      dusk(kit.mesh(roof.pane, "himmel", { castShadow: false }), 0.55, 0.15), dusk(kit.mesh(front.window, "himmel", { castShadow: false }), 0.5, 0.35),
      kit.marker("light", "oberlicht", [5.42, 9, 1.2], [0, -8.3, -0.5]),
      ...[-1, 1].map((s) => kit.marker("light", s < 0 ? "wandarm-links" : "wandarm-rechts", [4.8 + s * 2.44, 2.6, 14.7], [0, 0, -1])),
      kit.marker("anchor", "fluchtpunkt", [4.8, 2.2, 0]),
    );
  },
});
