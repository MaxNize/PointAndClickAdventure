// Hülle des Kellerflügels: Kreuzgewölbe aus gekalktem Ziegel, drei Mündungen in der Rückwand, je ein Bogen in den Seitenwänden, ein
// Schacht nach oben und der Fuß der Treppe. Raumfest, Ursprung = Ecke hinten links. Alle Flächen zeigen nach innen.
// Nicht hier: Gangstücke in den Mündungen, Tür, Blenden (`kellerfluegel-blenden`), Gitter, Einbauten, Eimer.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { ceiling } from "./ceiling.ts";
import { slabs } from "./floor.ts";
import { FRONT, MOUTHS, ROOM, SHAFT, STAND } from "./measures.ts";
import { skin } from "./skin.ts";
import { masonry, ribs } from "./stones.ts";
import { hollows } from "./tunnel.ts";
import { wallOf } from "./walls.ts";

/** Klickkörper, dieselben Orte wie im grauen Raum: Klänge und Wege hängen daran */
const CLICKS: Record<string, readonly { size: V3; at: V3 }[]> = {
  "hotspot-muendung-links": [{ size: [1.3, 2.4, 0.2], at: [MOUTHS.x[0], 1.2, 0.15] }],
  "hotspot-muendung-mitte": [{ size: [1.3, 2.4, 0.2], at: [MOUTHS.x[1], 1.2, 0.15] }],
  "hotspot-muendung-rechts": [{ size: [1.3, 2.4, 0.2], at: [MOUTHS.x[2], 1.2, 0.15] }],
  "hotspot-nische": [{ size: [0.4, 2, 1.2], at: [8.7, 1, 4.5] }],
  "hotspot-treppe": [{ size: [1.4, 0.5, 0.6], at: [1.25, 0.25, 7.4] }],
};
const wall = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, uv: "wall", painted: true } });

export default defineAsset({
  id: "kellerfluegel-huelle",
  budget: { triangles: 110000, size: [11.7, 5.3, 11.6], tolerance: 0.4 },
  build(kit) {
    kit.ambient({ distance: 0.5, growth: 0.05, detail: 0.22, ground: false, wall: false });
    const lime: BufferGeometry[] = [], bricks: BufferGeometry[] = [], rubbed: BufferGeometry[] = [], top = ceiling(kit), behind = hollows(kit), ground = slabs(kit);
    for (const side of ["back", "left", "right"] as const) {
      const made = wallOf(kit, side), put = (g: BufferGeometry) => wall(kit.place(g, STAND[side]));
      lime.push(...made.lime.map(put)); bricks.push(...made.bricks.map(put)); rubbed.push(...made.rubbed.map((g) => kit.place(g, STAND[side])));
    }
    // Die Vorderwand sieht nie jemand, sie hält nur das Licht im Raum
    lime.push(wall(kit.place(kit.paint(plate(kit, ROOM.w + 0.4, 3.7), { tone: -0.5, dirt: 0.5 }), { at: [ROOM.w / 2, 1.75, FRONT], rotate: [0, 180, 0] })));
    return kit.group(
      kit.mesh(wall(kit.merge([...lime, ...top.lime])), "putz", { castShadow: false }),
      kit.mesh(wall(kit.merge([...bricks.map(wall), ...behind.bricks, ...top.shaft])), "ziegel", { castShadow: false }),
      kit.mesh(kit.merge([...ground.stones, ground.bed, ...behind.stones, ...rubbed]), "stein", { castShadow: false }),
      kit.mesh(kit.merge(skin(kit)), "holz-dunkel"),
      kit.mesh(kit.merge(behind.black), "bild", { castShadow: false }),
      kit.pivot("keller-tragwerk", [0, 0, 0], kit.mesh(kit.merge([...masonry(kit), ...top.stones]), "putz"), kit.mesh(wall(kit.merge(ribs(kit).map(wall))), "ziegel", { castShadow: false })),
      ...Object.entries(CLICKS).map(([id, boxes]) => kit.hotspot(id, kit.merge(boxes.map(({ size, at }) => kit.place(kit.bevelBox(...size, { bevel: 0 }), { at }))))),
      kit.marker("emit", "keller-staub", [SHAFT.x, 1.8, SHAFT.z]),
    );
  },
});
