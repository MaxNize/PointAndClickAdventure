// Zweite, schwarze Haut hinter der Hülle. Nur sie wirft Schatten: Mondlicht fällt allein durch den Schacht herein. Vorn zeigt sie nur nach
// innen, denn dort schaut die Kamera von außen durch.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { vault } from "../kit/vault.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { porch, punch, shaft, shaftRect } from "./ceiling.ts";
import { FRONT, HOLES, type Hole, lengthOf, MOUTHS, outlineOf, ROOM, SHAFT, type Side, STAND, STEPS, VAULT } from "./measures.ts";
import { tube } from "./tunnel.ts";

const OUT = 0.12;
/** Dieselbe Fläche, zur anderen Seite gewandt: Licht von außen trifft so immer eine Vorderseite */
const flipped = (g: BufferGeometry): BufferGeometry => { const i = g.index!.array, out = i.slice(); for (let k = 0; k < i.length; k += 3) { out[k + 1] = i[k + 2]!; out[k + 2] = i[k + 1]!; } const o = g.clone(); o.index!.array.set(out); o.computeVertexNormals(); return o; };
function behindHole(kit: Kit, side: Side, hole: Hole): BufferGeometry[] {
  const floor = side === "back" ? -MOUTHS.pit - 0.06 : -0.1, slope = hole.deep === STEPS.deep ? STEPS.rise / STEPS.run : 0, to = -hole.deep - 0.08, wide = 2 * hole.half + 0.6, top = hole.spring + hole.half + 0.4 + slope * hole.deep;
  const shell = [tube(hole, { grow: 0.12, floor, from: -0.03, to, slope, rille: false }), kit.place(plate(kit, wide, top - floor), { at: [0, (top + floor) / 2, to] }), kit.place(plate(kit, wide, hole.deep + 0.1), { at: [0, floor, to / 2], rotate: [-90, 0, 0] })];
  return [...shell, ...shell.map(flipped)].map((g) => kit.place(kit.place(g, { at: [hole.at, 0, 0] }), STAND[side]));
}
export function skin(kit: Kit): BufferGeometry[] {
  const wall = (side: Side) => { const flat = kit.place(sheet(kit, [[-0.3, -0.1], [lengthOf(side) + 0.3, -0.1], [lengthOf(side) + 0.3, 3.7], [-0.3, 3.7]], HOLES[side].map((h) => outlineOf(h, 0.1, -0.095).map(([u, y]): [number, number] => [u + h.at, y]).reverse()), 9), { at: [0, 0, side === "front" ? -0.03 : -0.045] }); return [flat, flipped(flat)].map((g) => kit.place(g, STAND[side])); };
  const over = kit.place(vault({ ...VAULT, w: ROOM.w + 2 * OUT, d: ROOM.d + 2 * OUT, rise: VAULT.rise + OUT }, { across: 26 }), { at: [-OUT, 0, -OUT] }), chimney = shaft(0.05, SHAFT.top);
  const top = [punch(over, shaftRect(0.05)), porch(FRONT + 0.1, OUT), chimney], floor = kit.place(plate(kit, ROOM.w + 0.6, FRONT + 0.6), { at: [ROOM.w / 2, -0.1, FRONT / 2], rotate: [-90, 0, 0] });
  return [...(["back", "left", "right"] as const).flatMap((side) => [...wall(side), ...HOLES[side].flatMap((h) => behindHole(kit, side, h))]), wall("front")[0]!, ...top, ...top.map(flipped), floor].map((g) => Object.assign(kit.paint(g, { tone: -1, dirt: 1 }), { userData: { painted: true } }));
}
