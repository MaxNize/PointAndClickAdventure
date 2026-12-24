// Hülle der Rotunde: runde Quaderwand, Kuppel mit Rippen, Kassetten und Opaion, Mosaikboden, Treppe zum
// Eingang. Alle Flächen zeigen nach innen. Säulen und Pfeiler: assets-src/saeulen. Türen: tuer-*, Tor und Tafel: tor, siegeltafel.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { buildDome } from "./dome.ts";
import { buildFloor } from "./floor.ts";
import { buildFront } from "./front.ts";
import { at, DOORS, FOUNTAIN, MIDDLE, SHOW, WINDOW, WINDOWS } from "./plan.ts";
import { buildStubs } from "./stubs.ts";
import { buildShell } from "./shell.ts";
import { own } from "./surface.ts";
import { buildWall } from "./wall.ts";

export default defineAsset({
  id: "foyer-huelle",
  budget: { triangles: 46000, size: [12.7, 12.8, 12.95], tolerance: 0.35 },
  build(kit) {
    kit.ambient({ distance: 0.55, growth: 0.03, detail: 0.2, ground: false, wall: false });
    const wall = buildWall(kit), dome = buildDome(kit), floor = buildFloor(kit), front = buildFront(kit), all = (list: BufferGeometry[]) => own(kit.merge(list));
    const tiles = (g: BufferGeometry, tile: number) => { const m = kit.mesh(own(g), "fliese"); m.userData.tile = tile; return m; };
    // Abendhimmel: am Rand des Ausschnitts warm, zur Mitte hell. Nachts Sterne, siehe `userData.night`.
    const oculus = kit.paint(kit.paint(dome.sky.oculus, { tone: -1 }), { tone: 1, where: ([x, , z]) => 1 - Math.hypot(x - MIDDLE[0], z - MIDDLE[1]) / 2.4 });
    const panes = [...dome.sky.windows, front.door.sky].map((g) => kit.paint(kit.paint(g, { tone: -1 }), { tone: 1, where: ([, y]) => (y > 4 ? (y - WINDOW.sill) / 1.6 : (y - 0.2) / 1.6) }));
    const sky = kit.mesh(own(kit.merge(oculus, ...panes)), "himmel", { castShadow: false });
    sky.userData.night = 0;
    const shell = buildShell([
      ...DOORS.map((deg) => ({ deg, half: 6.5, bottom: -0.1, top: 2.4 })), { deg: 0, half: 14, bottom: -0.1, top: 2.95 }, { deg: 180, half: 11, bottom: -2, top: 1.33 },
      ...WINDOWS.map((deg) => ({ deg, half: 6, bottom: 6, top: 7.6 })),
    ]);
    return kit.group(
      kit.mesh(all([...wall.plaster, ...dome.plaster]), "putz"),
      kit.mesh(all([...wall.stone, ...dome.stone, ...front.stone, ...buildStubs(kit)]), "stein"),
      // Eigene Drehpunkte, damit sie Wand und Kassetten dahinter nicht verdecken (dunkle Flecken)
      kit.pivot("gelaender", [0, 0, 0], kit.mesh(all(front.railing), "stein", { fade: true })),
      kit.pivot("sterne", [0, 0, 0], kit.mesh(kit.merge(...dome.gold, ...front.trim), "gold", { castShadow: false })),
      kit.mesh(all(shell), "putz"),
      kit.mesh(all(front.cloth), "samt", { castShadow: false }),
      kit.mesh(kit.merge(...front.rods, ...front.door.metal, ...hook(kit)), "messing"),
      kit.mesh(kit.merge(...dome.iron, ...front.door.iron), "gusseisen"),
      kit.mesh(kit.merge(...front.door.wood), "holz-dunkel"),
      tiles(floor.small, 0.036), tiles(floor.checker, 0.4), tiles(floor.slabs, 0.09),
      kit.pivot("himmel", [0, 0, 0], sky),
      ...WINDOWS.map((deg, i) => kit.marker("light", `kuppelfenster-${i + 1}`, at(deg, WINDOW.plane - 0.1, 6.8), beam(deg))),
      ...WINDOWS.map((deg, i) => kit.marker("emit", `staub-${i + 1}`, at(deg, 5.6, 6.75), beam(deg))),
      ...SHOW.map(([name, spot, up]) => kit.marker("emit", name, spot, up)), kit.marker("light", "feuerwerk", [MIDDLE[0], 5.6, 3.4], [0, -1, 0]),
      kit.marker("light", "opaion", [MIDDLE[0], 11, MIDDLE[1]], [0, -1, 0]), kit.marker("light", "eingang", [MIDDLE[0], 0.8, 11.7], [0, 0, -1]),
      kit.marker("anchor", "kronleuchter-haken", HOOK, [0, -1, 0]), kit.marker("anchor", "siegeltafel", [MIDDLE[0], 3.6, 0], [0, 0, 1]),
      ...[-19, 19].map((deg, i) => kit.marker("anchor", i ? "fackel-rechts" : "fackel-links", at(deg, 6, 2.1), at(deg, -1, 0).map((v, k) => v - [MIDDLE[0], 0, MIDDLE[1]][k]) as unknown as V3)),
    );
  },
});

/** Aufhängung des Kronleuchters am Ring des Opaions, über (1200, 900) des Grundrisses. */
const HOOK: V3 = [MIDDLE[0], 10.02, 4.5];
const hook = (kit: Parameters<typeof buildWall>[0]): BufferGeometry[] => [
  kit.place(kit.lathe([[0, 0], [0.05, 0], [0.12, 0.035], [0.13, 0.06], [0, 0.06]], { segments: 20 }), { at: [HOOK[0], 10.075, HOOK[2]] }),
  kit.place(kit.lathe([[0.035, -0.011], [0.057, -0.011], [0.057, 0.011], [0.035, 0.011]], { segments: 16, bevel: 0.004 }), { at: HOOK, rotate: [90, 0, 0] }),
];
/** Richtung der Lichtbahn: vom Fenster zum Boden vor dem Brunnen. */
const beam = (deg: number): V3 => { const from = at(deg, WINDOW.plane, 6.8), to: V3 = [FOUNTAIN.x + (from[0] - 6) * 0.25, 0, 5.6]; return to.map((v, k) => v - from[k]) as unknown as V3; };
