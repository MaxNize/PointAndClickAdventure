// Vier Riegel quer über den Lichtspalt, einer je Siegel. Jeder ist eine Zahnstange, ein Ritzel mit Stern zieht ihn zurück.
// Weg und Drehung stehen in world3d/foyer/tor.json, `turnOf` rechnet sie zusammen.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V2 } from "../kit/index.ts";
import { cast, facetStar, turned } from "../siegelpresse/parts.ts";
import { BOLTS, LEAF } from "./plan.ts";

const { axis: Z, radius: R, at: AT, travel, pinion } = BOLTS, FACE = LEAF.front, PITCH = (pinion.teeth * pinion.module) / 2, RACK = R + 0.0135;
/** Drehung des Ritzels in Grad, wenn der Riegel um `x` Meter zur Angel fährt. */
export const turnOf = (x: number): number => ((x / PITCH) * 180) / Math.PI;

/** Zahnstange über der Riegelstange: gerade Flanken, unter dem Ritzel steht in Ruhe eine Lücke. */
function rack(kit: Kit): BufferGeometry {
  const p = Math.PI * pinion.module, h = pinion.module, from = Math.round((travel + 0.02) / p), to = 1, line: V2[] = [];
  for (let k = -from; k <= to; k++) { const x = AT + (k + 0.5) * p; line.push([x - p * 0.33, RACK - 1.2 * h], [x - p * 0.14, RACK + 0.9 * h], [x + p * 0.14, RACK + 0.9 * h], [x + p * 0.33, RACK - 1.2 * h]); }
  return kit.place(kit.extrude([[AT - (from + 0.6) * p, R - 0.006], [AT + (to + 1.6) * p, R - 0.006], [AT + (to + 1.6) * p, RACK - 1.2 * h], ...line.reverse(), [AT - (from + 0.6) * p, RACK - 1.2 * h]], { depth: 0.018, bevel: 0.0008, segments: 1, rim: 0 }), { at: [0, 0, -0.009] });
}

/** Ritzel mit geraden Flanken: 6 mm Modul, da spart die Evolvente des Kits nichts Sichtbares, kostet aber je Rad 700 Dreiecke. */
function pinionWheel(kit: Kit): BufferGeometry {
  const { teeth, module: m } = pinion, line = Array.from({ length: teeth }, (_, i) => ([[-0.34, -1.2], [-0.13, 0.95], [0.13, 0.95], [0.34, -1.2]] as const).map(([along, out]): V2 => { const a = ((i + along) / teeth) * 2 * Math.PI, r = PITCH + out * m; return [Math.cos(a) * r, Math.sin(a) * r]; })).flat();
  return kit.place(kit.extrude(line, { depth: 0.016, bevel: 0.001, segments: 1, rim: 0 }), { at: [0, 0, -0.008] });
}

/** Öse aus Schmiedeeisen, durch die der Riegel läuft. */
const staple = (kit: Kit, x: number, y: number, w = 0.036): BufferGeometry => kit.place(kit.extrude(kit.rect(w, 0.092, 0.006, 2), { depth: Z + R + 0.014 - FACE, bevel: 0.004, segments: 1, rim: 0 }), { at: [x, y + 0.004, FACE] });

/** Teile am rechten Flügel (Riegel, Ritzel) und am linken (Fallen). */
export function bolts(kit: Kit): { right: Object3D[]; left: Object3D[] } {
  const right: Object3D[] = [], left: Object3D[] = [], iron: BufferGeometry[] = [], keepers: BufferGeometry[] = [], screws: BufferGeometry[] = [];
  const bar = kit.place(kit.lathe([[0, -0.098], [R - 0.005, -0.098], [R, -0.09], [R, 0.365], [R + 0.006, 0.367], [R + 0.006, 0.385], [R - 0.004, 0.39], [0, 0.39]], { segments: 10, bevel: 0, crease: 50 }), { rotate: [0, 0, -90] });
  kit.paint(bar, { dirt: 0.4, where: ([x]) => (x > 0.31 ? 1 : 0) });
  const wheel = pinionWheel(kit), hub = turned(kit, [[0, -0.02], [0.018, -0.02], [0.02, 0.008], [0.03, 0.01], [0.03, 0.016], [0.0265, 0.019], [0, 0.019]], 9), star = kit.place(facetStar(0.024, 0.008, 0.002, 0.002), { at: [0, 0, 0.0195] });
  BOLTS.heights.forEach((y, i) => {
    const plate = kit.place(kit.extrude(kit.rect(0.365, 0.128, 0.02, 2), { depth: 0.006, bevel: 0.0022, segments: 1, rim: 0 }), { at: [0.2125, y + 0.014, FACE] });
    iron.push(plate, staple(kit, 0.062, y), staple(kit, 0.357, y));
    keepers.push(kit.place(kit.extrude(kit.rect(0.12, 0.108, 0.02, 2), { depth: 0.006, bevel: 0.0022, segments: 1, rim: 0 }), { at: [-0.085, y, FACE] }), staple(kit, -0.062, y, 0.07));
    screws.push(kit.rivets([[0.045, 0.066], [0.38, 0.066], [0.105, -0.036], [0.31, -0.036]].map(([x, dy]) => [x, y + dy, FACE + 0.0055]), { radius: 0.0062, segments: 5 }), kit.rivets([[-0.132, 0.036], [-0.132, -0.036]].map(([x, dy]) => [x, y + dy, FACE + 0.0055]), { radius: 0.0062, segments: 5 }));
    right.push(kit.pivot(`riegel-${i + 1}`, [0, y, Z], kit.mesh(kit.merge(bar.clone(), rack(kit)), "stahl-blank")));
    right.push(kit.pivot(`ritzel-${i + 1}`, [AT, y + RACK + PITCH, Z], kit.mesh(kit.merge(wheel.clone(), hub.clone()), "messing"), kit.mesh(star.clone(), "kupfer")));
  });
  const forged = (list: BufferGeometry[]) => kit.mesh(kit.merge(list.map((g) => cast(kit, g, { wear: 0.75 }))), "gusseisen");
  return { right: [...right, forged(iron), ...screws.filter((_, i) => i % 2 === 0).map((g) => kit.mesh(g, "messing"))], left: [...left, forged(keepers), ...screws.filter((_, i) => i % 2 === 1).map((g) => kit.mesh(g, "messing"))] };
}
