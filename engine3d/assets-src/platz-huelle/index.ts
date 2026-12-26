// Hülle des Platzes am Incendium: Steinkranz mit Brüstung, Mulde, der Stein, zwei Flügel des Rings und die Mauer mit dem Tor.
// Stand Graukasten: Licht und Form stehen, Oberflächen folgen. Nur Boden und Brüstung nehmen Licht und Schatten der Figuren an.
import type { Object3D } from "three";
import { defineAsset, type V3 } from "../kit/index.ts";
import { BREATH, BREATH_WAY, CHILD_BREATH, EXIT, HEARTHS, MID, POSTS, RAIL, RING_Z, TORCH, WIDTH } from "./plan.ts";
import { ring } from "./ring.ts";
import { stone } from "./stone.ts";

const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "platz-huelle",
  budget: { triangles: 280000, size: [112, 70, 67], tolerance: 14 },
  build(kit) {
    kit.ambient(false);
    const roll = kit.rng("platten"), far = { castShadow: false }, { rock, glow: cracks } = stone(kit);
    const slab = (size: V3, at: V3, bevel = 0.012) => kit.place(kit.bevelBox(...size, { bevel }), { at });
    // Platten in Reihen, jede Reihe versetzt, kaum merklich uneben
    const plates = [];
    for (let row = 0, z = 0.35; z < RING_Z + 7; row++, z += 1.2) for (let x = z > RING_Z ? 16.8 : -(row % 2) * 0.8; x < (z > RING_Z ? 23 : WIDTH); ) { const wide = 1.35 + 0.7 * roll(); plates.push(slab([wide - 0.025, 0.12, 1.175], [x + wide / 2, -0.06 - 0.012 * roll(), z + 0.6])); x += wide; }
    const rail = [];
    for (let x: number = RAIL.from; x < RAIL.to - 0.05; ) { const wide = Math.min(RAIL.to - x, 1.2 + 0.5 * roll()); rail.push(slab([wide - 0.02, RAIL.tall - 0.14, RAIL.deep - 0.08], [x + wide / 2, (RAIL.tall - 0.14) / 2, RAIL.z - RAIL.deep / 2], 0.02), slab([wide - 0.012, 0.14, RAIL.deep], [x + wide / 2, RAIL.tall - 0.07, RAIL.z - RAIL.deep / 2], 0.03)); x += wide; }
    rail.push(slab([2.4, 0.42, 0.08], [MID - 0.7, 0.36, RAIL.z - 0.03], 0.015));
    const body = (id: string, size: V3, at: V3) => kit.hotspot(id, slab(size, at, 0));
    return kit.group(
      kit.mesh(kit.uv(kit.merge(...plates, slab([WIDTH, 0.1, RING_Z], [MID, -0.2, RING_Z / 2], 0)), "wall"), "stein"),
      kit.mesh(kit.uv(kit.merge(...rail), "wall"), "stein"),
      kit.mesh(ring(kit).done(), "bild", far), kit.mesh(rock, "bild", far),
      glow(kit.mesh(kit.merge(...cracks), "leuchten-glut", far), 1.5),
      body("hotspot-incendium", [26, 24, 0.4], [MID, 14, -21]),
      body("hotspot-bruestung", [4, 0.3, RAIL.deep + 0.1], [MID - 0.8, 0.7, RAIL.z - RAIL.deep / 2]),
      body("hotspot-inschrift", [2.5, 0.46, 0.2], [MID - 0.7, 0.32, RAIL.z + 0.04]),
      body("hotspot-wache", [0.9, 2.1, 0.8], [POSTS[2].guard[0] - 0.1, 1.05, POSTS[2].guard[2]]),
      body("hotspot-bogengang", [2.1, 3.1, 0.3], [EXIT.x, 1.6, EXIT.z]),
      ...[...POSTS.map((p) => p.fire), ...HEARTHS.slice(0, 2)].map(([x, y, z], i) => kit.marker("emit", `feuer-${i + 1}`, [x, y + 1.06, z], [0, 1, 0])),
      kit.marker("emit", "fackel", [TORCH[0], TORCH[1] - 0.1, TORCH[2]], [0, 1, 0]),
      ...Object.entries(BREATH).map(([who, at]) => kit.marker("emit", `atem-${who}`, [...at], BREATH_WAY[who as keyof typeof BREATH] ?? [0, -0.15, -1])),
      ...Object.entries(CHILD_BREATH).map(([who, at], i) => kit.marker("emit", `atem-${who}`, [...at], [i ? -1 : 1, -0.1, 0])),
      ...([[14, -3.2, -12], [22, -3.6, -16], [27, -3.4, -11]] as V3[]).map((at, i) => kit.marker("emit", `funken-${i + 1}`, at, [0, 1, 0])),
    );
  },
});
