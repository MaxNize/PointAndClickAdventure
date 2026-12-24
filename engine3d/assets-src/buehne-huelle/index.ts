// Hülle der Bühne: Zuschauersaal als Fächer mit Stuck und Holzsockel, Podest mit zwei Seitentreppen, Bühnenhaus, Decke und
// Vorderwand mit Loge. Raumfest, Ursprung = Raumpunkt (0, 0). Portal, Rüstwand, Gestühl und Technik sind eigene Assets.
import type { BufferGeometry } from "three";
import { defineAsset, type V3 } from "../kit/index.ts";
import { layBoards } from "./boden.ts";
import { FRONT, HEIGHT, leftWallAt, near, own, SEATS, STAGE, WIDTH } from "./plan.ts";
import { podium, stairs } from "./podest.ts";
import { ceiling, house, houseShell, lambris, plate, stucco, wallBodies, walls } from "./saal.ts";
import { frontWall } from "./vorderwand.ts";

const OLD_ROW = 5.62;
/** Laufwege: von der Tür an der Reihe entlang, zu beiden Treppen, hinter den Stühlen. */
const path = (x: number, z: number) => Math.max(near(z, 4.02, 0.5) * 0.85, near(x, 2.275, 0.4) * near(z, 3.8, 0.5), near(x, 7.325, 0.4) * near(z, 3.8, 0.5), near(z, 5.95, 0.6) * 0.3, near(x, 1.3, 0.6) * near(z, 3.6, 0.8) * 0.8);
/** Zwei Kuhlen vor jedem Stuhl, wo die Schuhe scharren. */
const heels = (x: number, z: number) => { const i = Math.round((x - SEATS.x(0)) / 0.5); return i < 0 || i >= SEATS.count ? 0 : Math.max(...[-0.1, 0.1].map((o) => Math.max(0, 1 - Math.hypot((x - SEATS.x(i) - o) / 0.12, (z - 4.36) / 0.2)))); };

export default defineAsset({
  id: "buehne-huelle",
  budget: { triangles: 36000, size: [12.9, 8.9, 7.56], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.5, growth: 0.06, detail: 0.2, ground: false, wall: false });
    const floor = layBoards(kit, {
      x: [0.004, WIDTH - 0.004], board: 0.2, seed: "saal", pieces: [1.5, 2.9],
      run: (x) => [x > STAGE.left && x < STAGE.right ? STAGE.front - 0.1 : Math.max(1.4, wallStart(Math.min(x, WIDTH - x) + 0.13)), FRONT - 0.002],
      step: (_, z) => (z < 3.1 ? 0.8 : z < 4.05 ? 0.38 : z < 4.7 ? 0.19 : z > 5.3 && z < 5.8 ? 0.22 : 0.7),
    }).map((plank) => {
      // An der Schräge läuft der Schnitt mit der Wand
      const g = kit.uv(kit.deform(plank, (p) => { p.z = Math.max(p.z, wallStart(Math.min(p.x, WIDTH - p.x))); }), "grain", { along: "z", offset: [plank.attributes.uv.getX(0), plank.attributes.uv.getY(0)] });
      kit.paint(g, { wear: 0.8, where: ([x, , z]) => path(x, z) * (0.55 + 0.45 * kit.noise(x * 3, 0, z * 2)) });
      kit.paint(g, { wear: 1, where: ([x, , z]) => heels(x, z) });
      kit.paint(g, { dirt: 0.45, where: ([x, , z]) => Math.max(near(z, 2.6, 0.5), near(x, leftWallAt(z), 0.5), near(WIDTH - x, leftWallAt(z), 0.5), near(z, 4.8, 0.3) * 0.7) });
      // Wo die zweite Reihe stand, blieb das Holz dunkel
      return own(kit.paint(g, { tone: -0.5, where: ([x, , z]) => (x > 2.2 && x < 7.4 ? near(z, OLD_ROW, 0.22) * 1.3 : 0) }));
    });
    const hole = kit.place(kit.lathe([[0.013, 0], [0.006, 0.0025], [0, 0.0025]], { segments: 7, bevel: 0 }), {}), holes: BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) for (const o of [-0.19, 0.19]) for (const z of [-0.11, 0.11]) holes.push(kit.place(hole, { at: [2.8 + i * 0.5 + o, 0.001, OLD_ROW + z] }));
    const old = (g: BufferGeometry) => own(kit.paint(g, { tone: -0.8, dirt: 0.55 }));
    const leaflet = (at: V3, turn: number) => [0, 1].map((k) => kit.place(old(kit.bevelBox(0.1, 0.0012, 0.148, { bevel: 0 })), { at: [at[0] + Math.cos((turn * Math.PI) / 180) * (k ? 0.049 : -0.049), at[1] + 0.012, at[2] - Math.sin((turn * Math.PI) / 180) * (k ? 0.049 : -0.049)], rotate: [0, turn, k ? 13 : -9] }));
    const cross = (x: number, z: number, turn: number) => [turn, turn + 84].map((a) => kit.place(old(kit.bevelBox(0.21, 0.0012, 0.04, { bevel: 0 })), { at: [x, STAGE.h + 0.002 + (a === turn ? 0 : 0.0012), z], rotate: [0, a, 0] }));
    const stage = podium(kit), steps = stairs(kit), ornament = stucco(kit), front = frontWall(kit);
    return kit.group(
      kit.mesh(own(kit.merge(...floor, ...stage.boards, ...steps.boards)), "dielen"),
      kit.mesh(own(kit.merge(...walls(kit), ...front.plaster)), "putz"),
      // Als `pivot:`, sonst werfen Stuck und Pilaster schwarze Flecken auf die Wandpunkte daneben
      kit.pivot("stuck", [0, 0, 0], kit.mesh(own(kit.merge(...ornament.plaster, ...front.relief, ...ceiling(kit))), "putz"), kit.mesh(own(kit.merge(...ornament.gold, ...front.gold)), "gold", { castShadow: false })),
      kit.mesh(kit.merge(...lambris(kit), ...stage.dark, ...steps.dark, ...front.wood, ...holes), "holz-dunkel"),
      // Was nur Licht und Blicke abhält. Als `pivot:`, sonst wäre es ein Netz mit dem Holz und nähme dem Boden den Platz in der Lichtkarte
      kit.pivot("wandkoerper", [0, 0, 0], kit.mesh(own(kit.merge(...wallBodies(kit), ...[plate(kit, -0.09, 0.05), plate(kit, HEIGHT + 0.002, 0.1), ...houseShell(kit)].map(own))), "holz-dunkel")),
      kit.mesh(own(kit.merge(...house(kit))), "ziegel"),
      kit.mesh(kit.merge(...front.cloth), "samt"),
      kit.mesh(own(kit.merge(...cross(3.8, 2.12, 40), ...cross(5.7, 2.05, 52), ...leaflet([5.62, 0, 5.3], 24), ...leaflet([8.35, 0, 5.7], 70))), "papier", { castShadow: false }),
      kit.mesh(front.cut, "schnitt"),
      kit.marker("light", "buehne", [4.8, 3.3, 1.1], [0, -0.3, 1]), kit.marker("light", "saal", [4.8, 5.6, 4.1], [0, -1, 0]), kit.marker("light", "loge", [4.8, 3.9, 6.45], [0, 0, -1]),
      kit.marker("anchor", "buehne", [4.8, 2, 2.1]), kit.marker("anchor", "saal", [4.8, 1.4, 4.2]), kit.marker("emit", "staub-saal", [4.8, 3, 3.6]),
    );
  },
});

/** z, ab dem `inside` Meter neben der geraden Seitenwand der Saalboden beginnt, 4 cm unter der Schrägwand. */
function wallStart(inside: number): number { return 4.5 - (Math.max(0, inside) / 1.5) * 2.85 - 0.09; }
