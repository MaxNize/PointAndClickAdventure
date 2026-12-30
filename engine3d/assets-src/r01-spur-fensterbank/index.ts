// Spur auf der Fensterbank: eine Lücke in Staub und Ruß, an ihrem Rand feine Striche. Sie liegt links neben der Rolle, dort scheint die Sonne darauf. Nur
// das dunkelste Material hebt sich in diesem Licht vom Stein ab.
import { defineAsset } from "../kit/index.ts";
import { type Field, film, ragged } from "../r01-spur-pult/film.ts";

const SIZE = [0.42, 0.25] as const, MID = [-0.112, -0.04] as const, GAP = 0.047;
/** Striche, als hätte jemand etwas nach rechts weggezogen: Winkel am Rand der Lücke in Grad, Länge, Richtung in Grad */
const STROKES = [[-52, 0.031, 6], [-34, 0.052, 9], [-19, 0.038, 5], [-3, 0.061, 8], [12, 0.044, 12], [30, 0.055, 10], [49, 0.027, 14], [171, 0.024, 187]] as const;
const RAD = Math.PI / 180;
const stroke: Field = (x, z) => Math.max(...STROKES.map(([rim, long, way]) => {
  const px = x - GAP * Math.cos(rim * RAD), pz = z - (GAP / 1.15) * Math.sin(rim * RAD), along = px * Math.cos(way * RAD) + pz * Math.sin(way * RAD), off = Math.abs(pz * Math.cos(way * RAD) - px * Math.sin(way * RAD));
  return along < -0.008 || along > long ? -1 : (0.0019 * (1 - along / long) + 0.0009 - off) / 0.0026;
}));

export default defineAsset({
  id: "r01-spur-fensterbank",
  budget: { triangles: 34000, size: [0.34, 0.003, 0.205], tolerance: 0.03 },
  build(kit) {
    kit.ambient(false);
    const edge = ragged(kit, SIZE, 0.06, 11), field = film({ size: SIZE, step: 0.0027, high: 0.0012, ground: () => -0.01, amount: (x, z) => Math.min(edge(x, z), (Math.hypot(x, z * 1.15) - GAP) / 0.0036, -stroke(x, z)) });
    return kit.group(
      kit.part("staub-fensterbank", kit.mesh(kit.place(field, { at: [MID[0], 0, MID[1]] }), "schnitt", { castShadow: false })),
      kit.hotspot("hotspot-spur-fensterbank", kit.place(kit.bevelBox(0.38, 0.12, 0.16, { bevel: 0 }), { at: [0, 0.04, -0.03] })),
    );
  },
});
