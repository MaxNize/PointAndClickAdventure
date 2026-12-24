// Schnürboden über der Kulisse: Zugstangen an Seilen, zwei Balken mit Rollen, rechts die Leiste, an der alles festgemacht ist.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { DEPTH, HANG, LEFT, RIGHT, STAGE } from "./pappen.ts";

const GRID = 5.9, RAILING = 2.05, WALL = 7.12;
const BARS = [{ z: 0.19, y: HANG.drops + 0.03 }, { z: DEPTH.moon, y: HANG.moon + 0.02 }, { z: DEPTH.cloud, y: HANG.cloud + 0.02 }, { z: DEPTH.stars, y: HANG.stars + 0.02 }];
const BEAMS = [3.05, 6.55];

export function rigging(kit: Kit): Object3D[] {
  const wood: BufferGeometry[] = [], rope: BufferGeometry[] = [], iron: BufferGeometry[] = [], line = (path: readonly V3[]) => rope.push(kit.tube(path, 0.006, { radial: 5 }));
  for (const x of BEAMS) wood.push(kit.place(kit.board(0.1, 0.14, 1.5, { bevel: 0.004, rim: 0 }), { at: [x, GRID + 0.12, 0.78] }));
  // Leiste mit Belegnägeln an der rechten Seitenwand, darunter das aufgeschossene Seil
  wood.push(kit.place(kit.board(0.035, 0.12, 1.05, { bevel: 0.004, rim: 0 }), { at: [WALL - 0.02, RAILING, 0.68] }));
  BARS.forEach(({ z, y }, i) => {
    wood.push(kit.place(kit.board(RIGHT - LEFT - 0.12, 0.045, 0.045, { bevel: 0.004, rim: 0 }), { at: [(LEFT + RIGHT) / 2, y + 0.0225, z] }));
    const pinAt: V3 = [WALL - 0.075, RAILING, 0.3 + i * 0.25];
    for (const x of BEAMS) {
      line([[x, y + 0.045, z], [x, GRID - 0.02, z]]);
      iron.push(kit.place(kit.lathe([[0, -0.018], [0.035, -0.018], [0.024, 0], [0.035, 0.018], [0, 0.018]], { segments: 10, bevel: 0 }), { at: [x + 0.034, GRID, z], up: [0, 0, 1] }));
    }
    line([[BEAMS[0] + 0.03, GRID + 0.034, z], [BEAMS[1] + 0.05, GRID + 0.03, z], [WALL - 0.1, GRID - 0.12, z * 0.5 + pinAt[2] * 0.5], [pinAt[0], RAILING + 0.05, pinAt[2]]]);
    wood.push(kit.place(kit.lathe([[0, -0.1], [0.011, -0.095], [0.013, 0.02], [0.02, 0.05], [0.014, 0.1], [0, 0.105]], { segments: 8, bevel: 0 }), { at: pinAt }));
    // Zwei Schläge um den Nagel, dann hängt der Rest als Schlaufe
    for (let k = 0; k < 2; k++) rope.push(kit.place(kit.tube(Array.from({ length: 9 }, (_, j): V3 => { const a = (j / 9) * Math.PI * 2; return [Math.cos(a) * 0.021, Math.sin(a) * 0.045 * (k ? 1 : -1), Math.sin(a) * 0.02]; }), 0.006, { radial: 5, closed: true }), { at: [pinAt[0], pinAt[1] - 0.035 + k * 0.03, pinAt[2]] }));
    const long = 0.42 + 0.12 * ((i * 7) % 3);
    for (let k = 0; k < 3; k++) rope.push(kit.tube(Array.from({ length: 12 }, (_, j): V3 => { const a = (j / 12) * Math.PI * 2; return [pinAt[0] - 0.006 - k * 0.011, pinAt[1] - 0.05 - long * (0.5 - Math.cos(a) / 2) * (1 - k * 0.07), pinAt[2] + Math.sin(a) * (0.055 + k * 0.009)]; }), 0.006, { radial: 5, closed: true }));
  });
  // Gegengewicht: zwei Sandsäcke stehen unter der Leiste
  const sack = kit.lathe([[0, 0], [0.09, 0], [0.13, 0.05], [0.12, 0.15], [0.06, 0.23], [0.028, 0.25], [0.045, 0.3], [0, 0.305]], { segments: 12, bevel: 0 });
  return [
    kit.mesh(kit.merge(...wood), "holz-dunkel"), kit.mesh(kit.merge(...rope), "papier"), kit.mesh(kit.merge(...iron), "gusseisen"),
    kit.mesh(kit.merge(kit.place(sack, { at: [WALL - 0.17, STAGE, 0.98] }), kit.place(sack, { at: [WALL - 0.2, STAGE, 1.27], rotate: [0, 70, 0], scale: 0.86 })), "leder"),
  ];
}
