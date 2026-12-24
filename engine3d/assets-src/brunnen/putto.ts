// Der Putto als Ganzes. Eigene Achsen: Füße bei y 0, Blick nach +Z.
import { Object3D, type BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { MaterialName } from "../../src/materials/names.ts";
import type { Placement } from "../kit/solid.ts";
import { board, boardHand, lens, LENS, lensHand } from "./props.ts";
import { figLeaf, POSE, puttoBody, puttoFeet } from "./puttoBody.ts";
import { puttoHead } from "./puttoHead.ts";
import { wing } from "./wings.ts";

/** Baut ihn an seinen Platz. Die Lupe bekommt einen eigenen Drehpunkt in der Faust, damit er sie bewegen kann. */
export function putto(kit: Kit, spot: Placement): Object3D[] {
  const wings = [...wing(kit, 1, [0.046, 0.376, -0.036], -24, 44), ...wing(kit, -1, [-0.04, 0.37, -0.04], 9, 34)];
  const flesh = [puttoBody(kit), ...puttoFeet(kit), figLeaf(kit), lensHand(kit, POSE.wristL), boardHand(kit, POSE.wristR)];
  const head = kit.paint(kit.paintWear(puttoHead(kit), { amount: 0.22, dirt: 0 }), { tone: 0.12 });
  const mesh = (list: BufferGeometry[], material: MaterialName) => list.map((g) => kit.mesh(kit.place(g, spot), material));
  const stone = [head, ...flesh.map((g) => kit.paint(kit.paintWear(g, { amount: 0.45, dirt: 0 }), { tone: 0.12 })), ...wings.map((g) => kit.paint(kit.paintWear(g, { amount: 0.75, dirt: 0 }), { tone: 0.2 }))];
  const glass = lens(kit), clip = board(kit), hold = new Object3D(), holder = new Object3D();
  holder.position.set(...(spot.at ?? [0, 0, 0])); holder.rotation.set(0, ((spot.rotate?.[1] ?? 0) * Math.PI) / 180, 0);
  hold.position.set(...LENS.at); hold.rotation.set(...(LENS.rotate.map((v) => (v * Math.PI) / 180) as [number, number, number]));
  holder.add(hold); holder.updateMatrixWorld(true);
  const pivot = kit.pivot("lupe", [0, 0, 0], ...glass.brass.map((g) => kit.mesh(g, "messing")), ...glass.glass.map((g) => kit.mesh(g, "glas")));
  hold.matrixWorld.decompose(pivot.position, pivot.quaternion, pivot.scale);
  return [...mesh(stone, "stein"), ...mesh(clip.copper, "kupfer"), ...mesh(clip.gold, "messing"), ...mesh(clip.paper.map((g) => kit.paint(g, { tone: 1 })), "stein"), pivot];
}
