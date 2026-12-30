// Taschenuhr aus Messing, an die Flaschen gelehnt: Zifferblatt mit Strichen, zwei Zeiger, Krone mit Bügel und eine kurze Kette.
import type { Object3D } from "three";
import { cast } from "../kit/fittings.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const R = 0.034;
/** Blick nach +Z, Mitte im Ursprung. Dicke 12 mm. */
export function watch(kit: Kit): Object3D[] {
  const flat = { rotate: [90, 0, 0] as V3 }, case_ = kit.place(kit.lathe([[0, -0.006], [R * 0.7, -0.0055], [R, -0.001], [R, 0.003], [R - 0.0022, 0.0062], [R - 0.0045, 0.0062], [R - 0.0055, 0.0042], [0, 0.0042]], { segments: 48, bevel: 0.0004 }), flat);
  const dial = kit.paint(kit.place(kit.lathe([[0, 0], [R - 0.0055, 0], [R - 0.0055, 0.0006], [R * 0.6, 0.0007], [R * 0.4, 0.0007], [R * 0.2, 0.0008], [0, 0.0008]], { segments: 40, bevel: 0 }), { at: [0, 0, 0.0042], ...flat }), { tone: 1, dirt: 0 });
  dial.userData.painted = true;
  const mark = (turn: number, from: number, to: number, wide: number, z: number) => kit.place(kit.bevelBox(wide, to - from, 0.0006, { bevel: 0 }), { at: [Math.sin(turn) * ((from + to) / 2), Math.cos(turn) * ((from + to) / 2), z], rotate: [0, 0, (-turn * 180) / Math.PI] });
  const hour = Math.PI * 2, ticks = Array.from({ length: 12 }, (_, i) => mark((i / 12) * hour, R * (i % 3 ? 0.68 : 0.58), R * 0.77, i % 3 ? 0.0011 : 0.002, 0.0052)), hands = [mark(0.86 * hour, -0.004, R * 0.46, 0.0022, 0.0058), mark(0.33 * hour, -0.005, R * 0.7, 0.0014, 0.0064)];
  const crown = kit.place(kit.lathe([[0, 0], [0.0035, 0], [0.0035, 0.004], [0.0056, 0.0048], [0.0056, 0.0105], [0.0025, 0.012], [0, 0.0122]], { segments: 16, bevel: 0 }), { at: [0, R - 0.001, 0] }), bow = kit.tube(kit.circle(0.0085, 22).map(([x, y]): V3 => [x, y + R + 0.0135, 0]), 0.0013, { closed: true, radial: 7 });
  return [kit.mesh(cast(kit.merge(case_, crown, bow), { wear: 0.7, dirt: 0.2 }), "messing"), kit.mesh(dial, "papier"), kit.mesh(kit.merge(...ticks, ...hands), "gummi")];
}
/** Kette auf dem Tisch, von der Uhr weg in einem Bogen */
export const chain = (kit: Kit, path: V3[]): Object3D => kit.mesh(kit.chain({ path, length: 0.008, width: 0.005, wire: 0.0011 }), "messing");
