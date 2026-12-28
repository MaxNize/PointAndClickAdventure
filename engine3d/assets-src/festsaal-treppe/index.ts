// Treppe vom Festsaal hinunter in den Gang: hinter dem Türrahmen ein schmaler Schacht mit Podest, Stufen und einem Handlauf, der in die Tiefe führt.
// Ursprung: Mitte der Tür auf dem Boden, Innenseite der Rückwand. Der Türrahmen gehört zur Hülle, der Schacht liegt hinter ihrer Öffnung.
import type { BufferGeometry } from "three";
import { defineAsset, type Kit } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { DOOR } from "../festsaal-huelle/measures.ts";

const X = DOOR.half + 0.03, TOP = DOOR.height + 0.05, LAND = -0.42, RISE = 0.19, RUN = 0.25, STEPS = 9, END = LAND - RUN * STEPS, FALL = RISE / RUN, LOW = -RISE * (STEPS + 1);
const own = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, painted: true } });
const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);
/** Decke über dem Lauf: bis zur ersten Stufe gerade, dann fällt sie mit der Treppe */
const roofAt = (z: number) => TOP - Math.max(0, LAND + 0.15 - z) * FALL;

function shaft(kit: Kit): BufferGeometry[] {
  const side: V2[] = [[0, -0.05], [0, TOP], [-(LAND + 0.15), TOP], [-END, roofAt(END)], [-END, LOW], [-LAND, LOW]];
  // Außen dick und über Eck verschränkt, sonst scheint die Sonne durch die Fugen
  const wall = (s: number) => kit.place(kit.refine(kit.extrude(side, { depth: 0.12, bevel: 0 }), 0.4), { at: [s < 0 ? -X - 0.12 : X, 0, 0], rotate: [0, 90, 0] });
  const slope = Math.hypot(LAND + 0.15 - END, TOP - roofAt(END)) + 0.3, soffit = kit.place(kit.refine(kit.bevelBox(2 * X + 0.3, 0.2, slope, { bevel: 0 }), 0.4), { at: [0, (TOP + roofAt(END)) / 2 + 0.125, (LAND + 0.15 + END) / 2], rotate: [(-Math.atan(FALL) * 180) / Math.PI, 0, 0] });
  const flat = kit.place(kit.bevelBox(2 * X + 0.3, 0.2, 0.36, { bevel: 0 }), { at: [0, TOP + 0.1, -0.19] }), end = kit.place(kit.refine(kit.bevelBox(2 * X + 0.3, roofAt(END) - LOW + 0.3, 0.1, { bevel: 0 }), 0.4), { at: [0, (roofAt(END) + LOW) / 2, END - 0.05] });
  return [wall(-1), wall(1), soffit, flat, end].map((g) => Object.assign(own(kit.paint(kit.paint(g, { tone: -0.75, dirt: 0.2 }), { tone: -0.95, dirt: 0.35, where: ([x, y, z]) => Math.max(near(y + Math.max(0, LAND - z) * FALL, 0.3), kit.noise(x * 2, y * 2, z * 2) - 0.45) }))));
}
function steps(kit: Kit): BufferGeometry[] {
  const plank = (size: V3, at: V3, tone: number) => own(kit.paint(kit.place(kit.paintWear(kit.paint(kit.refine(kit.uv(kit.bevelBox(...size, { bevel: 0.01, segments: 1, rim: 0 }), "grain", { along: "x", offset: [at[2] * 5, at[1]] }), 0.5), { tone }), { amount: 0.8, dirt: 0.4, radius: 0.014 }), { at }), { tone: 0.5, wear: 0.5, where: ([x, , z]) => near(x, 0.45) * (0.5 + 0.6 * kit.noise(x * 6, 1, z * 6)) }));
  const out = [plank([2 * X + 0.1, 0.12, 0.44], [0, -0.06, LAND / 2 - 0.02], -0.1)];
  for (let i = 0; i < STEPS; i++) out.push(plank([2 * X, 0.04, RUN + 0.03], [0, -RISE * (i + 1) - 0.02, LAND - RUN * (i + 0.5)], -0.2 + (i % 3) * 0.12), plank([2 * X, RISE - 0.03, 0.02], [0, -RISE * (i + 0.5) - 0.01, LAND - RUN * i - 0.015], -0.45));
  return out;
}
/** Handlauf rechts an der Wand, die man vom Saal aus sieht, und die Wange der Treppe darunter */
function rail(kit: Kit): { wood: BufferGeometry[]; iron: BufferGeometry[] } {
  const run = (y: number, off: number): V3[] => [[X - off, y, 0.02], [X - off, y, LAND + 0.05], [X - off, y - (LAND - END) * FALL, END + 0.05]], wood = [kit.tube(run(0.95, 0.075), 0.025, { radial: 9, bend: 0.12 })];
  const brackets = [0, 0.9, 1.8].map((t): V3 => [X, 0.9 - t * FALL * 0.98, LAND + 0.05 - t]).map(([x, y, z]) => kit.tube([[x, y - 0.06, z], [x - 0.07, y - 0.05, z], [x - 0.075, y + 0.03 , z]], 0.008, { radial: 6, bend: 0.02 }));
  const string = kit.place(kit.bevelBox(0.03, 0.2, Math.hypot(LAND - END, (LAND - END) * FALL), { bevel: 0.006, segments: 1, rim: 0 }), { at: [X - 0.014, 0.05 - ((LAND - END) * FALL) / 2, (LAND + END) / 2], rotate: [(-Math.atan(FALL) * 180) / Math.PI, 0, 0] });
  return { wood: [...wood.map((g) => kit.paint(g, { tone: -0.1, wear: 0.15 })), kit.paint(kit.uv(string, "grain", { along: "z" }), { tone: -0.1 })], iron: brackets };
}

export default defineAsset({
  id: "festsaal-treppe",
  budget: { triangles: 12000, size: [1.56, 4.6, 2.95], tolerance: 0.15 },
  build(kit) {
    kit.ambient({ distance: 0.4, growth: 0.1, ground: false, wall: false });
    const { wood, iron } = rail(kit);
    return kit.group(
      kit.mesh(own(kit.merge(shaft(kit))), "putz"), kit.mesh(own(kit.merge(steps(kit), wood)), "holz-dunkel"), kit.mesh(kit.merge(iron), "gusseisen", { castShadow: false }),
      kit.hotspot("hotspot-treppe-hinab", kit.place(kit.bevelBox(DOOR.half * 2, 2.3, 0.04, { bevel: 0 }), { at: [0, 1.15, 0.03] })),
    );
  },
});
