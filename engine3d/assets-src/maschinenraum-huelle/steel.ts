// Stahlbau: Hauptträger, Querträger, Wandstützen mit Knotenblech, Eckwinkel, Sockelleiste.
import type { BufferGeometry, Object3D } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { rivet } from "./plates.ts";
import { COLUMNS, CROSS, CROSS_WIDTH, DOOR, FRONT, GIRDER, H, W } from "./layout.ts";

/** So weit stecken die Wände im Boden. */
export const SINK = 0.08;

/** I-Profil entlang +Z, Mitte im Ursprung. */
function beam(kit: Kit, w: number, h: number, length: number, flange = 0.018, web = 0.014): BufferGeometry {
  const a = w / 2, b = h / 2, c = web / 2, d = b - flange;
  const half: V2[] = [[a, -b], [a, -d], [c, -d], [c, d], [a, d], [a, b]];
  return kit.extrude([...half, ...half.map(([x, y]): V2 => [-x, -y])], { depth: length, bevel: 0.004, segments: 1, rim: 0, center: true });
}
/** Blank nur auf der Fase und in Stücken: Die Profile haben keinen Randstreifen, sonst liefe die Abnutzung über den ganzen Steg. */
const cast = (kit: Kit, parts: BufferGeometry[]): BufferGeometry => {
  const g = kit.paint(kit.paint(kit.merge(parts), { tone: 0.1 }), { wear: 0.6, where: ([x, y, z], n) => (Math.max(...n.map(Math.abs)) < 0.93 ? Math.max(0, kit.noise(x * 3, y * 3, z * 3) * 2.4 - 0.7) : 0) });
  g.userData.painted = true;
  return g;
};
const heads = (kit: Kit, at: V3[], rotate: V3, r = 0.014): BufferGeometry[] => { const one = kit.paint(rivet(r), { wear: 0.7, where: (_, n) => (n[2] > 0.8 ? 1 : 0.2) }); return at.map((p) => kit.place(one, { at: p, rotate })); };

export function girders(kit: Kit): Object3D[] {
  const y = (GIRDER.bottom + GIRDER.top) / 2, z = (GIRDER.z0 + GIRDER.z1) / 2, tall = GIRDER.top - GIRDER.bottom, wide = GIRDER.z1 - GIRDER.z0;
  // Aussteifungen im Steg, unregelmäßig dichter an den Auflagern
  const ribs = [0.4, 1.35, 2.55, 3.45, 4.12, 5.05, 6.1, 7.2, 8.08, 8.9].map((x) => kit.place(kit.bevelBox(0.012, tall - 0.04, wide / 2 - 0.015, { bevel: 0.003, segments: 1, rim: 0 }), { at: [x, y, z + wide / 4] }));
  const plates = [2.98, 6.62].map((x) => kit.place(kit.bevelBox(0.42, tall - 0.07, 0.012, { bevel: 0.003, segments: 1, rim: 0 }), { at: [x, y, z + 0.014] }));
  const cross = CROSS.map((x) => kit.place(beam(kit, CROSS_WIDTH, H - GIRDER.top, FRONT), { at: [x, (H + GIRDER.top) / 2, FRONT / 2] }));
  const angles = CROSS.flatMap((x) => [-1, 1].map((s) => kit.place(kit.bevelBox(0.07, 0.012, 0.16, { bevel: 0.003, segments: 1, rim: 0 }), { at: [x + s * 0.09, GIRDER.top + 0.008, z] })));
  const row = Array.from({ length: 47 }, (_, i): V3 => [0.2 + i * 0.2, GIRDER.bottom + 0.018 + 0.001, GIRDER.z1]);
  return [
    kit.mesh(cast(kit, [kit.place(beam(kit, wide, tall, W), { at: [W / 2, y, z], rotate: [0, 90, 0] }), ...ribs, ...plates, ...cross, ...angles]), "gusseisen"),
    kit.mesh(kit.merge(
      ...heads(kit, row.map(([x]) => [x, GIRDER.bottom, GIRDER.z1 - 0.03]), [90, 0, 0]),
      ...heads(kit, [2.98, 6.62].flatMap((x) => [-0.16, -0.06, 0.06, 0.16].flatMap((dx) => [-0.055, 0.055].map((dy): V3 => [x + dx, y + dy, z + 0.02]))), [0, 0, 0]),
    ), "gusseisen", { castShadow: false }),
  ];
}

export function columns(kit: Kit): Object3D[] {
  const deep = 0.12, foot = 0.02;
  const gusset: V2[] = [[0, 0], [0, -0.52], [0.06, -0.52], [0.42, -0.1], [0.42, 0]];
  return [
    kit.mesh(cast(kit, COLUMNS.flatMap((x) => [
      kit.place(beam(kit, 0.12, deep, GIRDER.bottom - 0.01, 0.014, 0.012), { at: [x, GIRDER.bottom / 2, deep / 2 + 0.012], rotate: [90, 0, 0] }),
      kit.place(kit.bevelBox(0.26, foot, 0.2, { bevel: 0.004, segments: 1, rim: 0 }), { at: [x, foot / 2, 0.11] }),
      kit.place(kit.bevelBox(0.17, 0.3, 0.014, { bevel: 0.004, segments: 1, rim: 0 }), { at: [x, 0.19, deep + 0.018] }),
      // Knotenblech zum Hauptträger
      kit.place(kit.extrude(gusset, { depth: 0.014, bevel: 0.003, segments: 1, rim: 0, center: true }), { at: [x, GIRDER.bottom, 0.125], rotate: [0, -90, 0] }),
    ])), "gusseisen"),
    kit.mesh(kit.merge(...COLUMNS.flatMap((x) => [
      ...heads(kit, [-0.042, 0.042].flatMap((dx) => Array.from({ length: 13 }, (_, i): V3 => [x + dx, 0.5 + i * 0.27, deep + 0.012])), [0, 0, 0], 0.011),
      ...heads(kit, [-0.055, 0.055].flatMap((dx) => [0.09, 0.17, 0.25].map((y): V3 => [x + dx, y, deep + 0.025])), [0, 0, 0], 0.013),
      ...heads(kit, [-0.095, 0.095].map((dx): V3 => [x + dx, foot, 0.165]), [-90, 0, 0], 0.014),
    ])), "gusseisen", { castShadow: false }),
  ];
}

export function skirting(kit: Kit): Object3D[] {
  const t = 0.022, tall = 0.12, strip = (length: number) => kit.bevelBox(length, tall, t, { bevel: 0.006, segments: 1 }), y = tall / 2 - 0.004, off = t / 2 + 0.016, gap = 0.14;
  const right = (from: number, to: number) => kit.place(strip(to - from), { at: [W - off, y, (from + to) / 2], rotate: [0, 90, 0] });
  // Vorn nur eine Fläche nach innen: Ein Kasten stünde von außen als dunkler Balken vor dem Raum
  const front = finish({ points: [0, -0.004, FRONT - 0.022, W, -0.004, FRONT - 0.022, W, tall - 0.004, FRONT - 0.022, 0, tall - 0.004, FRONT - 0.022], index: [0, 2, 1, 0, 3, 2] });
  // Eckwinkel hinten, dort stoßen die Bleche zusammen
  const leg = 0.07, corner = (x: number, z: number, turn: number) => kit.place(kit.extrude([[0, 0], [leg, 0], [leg, 0.01], [0.01, 0.01], [0.01, leg], [0, leg]], { depth: H, bevel: 0.002, segments: 1, rim: 0 }), { at: [x, H, z], rotate: [90, 0, turn] });
  return [
    kit.mesh(kit.merge(kit.place(strip(W), { at: [W / 2, y, off] }), front, kit.place(strip(FRONT), { at: [off, y, FRONT / 2], rotate: [0, 90, 0] }), right(0, DOOR.from - gap), right(DOOR.to + gap, FRONT)), "gusseisen"),
    kit.mesh(cast(kit, [corner(0.026, 0.026, 0), corner(W - 0.026, 0.026, 90)]), "gusseisen"),
  ];
}
