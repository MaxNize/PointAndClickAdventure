// Namenslampen über den Tischen im Festsaal: ein Kasten aus dunklem Blech, der Name ist vorn und hinten hineingeschnitten, dahinter brennt eine Kerze.
// Man liest also das Licht selbst. Was leuchtet, ist je Lampe ein eigenes Raumteil `part:lampe-<id>`.
import { BufferAttribute, type BufferGeometry, type Object3D } from "three";
import { visible } from "../kit/hidden.ts";
import { defineAsset, type Kit } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { rim } from "../zimmer-huelle/plaster.ts";
import { cutsOf } from "./letters.ts";
import { CEILING, LAMPS, PLATE, rowsOf, type Lamp } from "./plan.ts";

const [W, H, D] = PLATE.size, X = W / 2, Y = H / 2, Z = D / 2;
/** Kerzenschein auf dem Hornblatt hinter den Schnitten: Das Leuchten ist dort am hellsten, wo die Fläche zum Auge zeigt. Hier zeigen nur die
 * Normalen nahe der Flamme nach vorn, nach außen kippen sie weg. So wird das Licht zum Rand hin schwächer, wie es eine einzige Kerze macht. */
function horn(kit: Kit, z: number, flame: V2): BufferGeometry {
  const g = kit.refine(kit.place(kit.extrude([[-X + 0.01, -Y + 0.01], [X - 0.01, -Y + 0.01], [X - 0.01, Y - 0.01], [-X + 0.01, Y - 0.01]], { depth: 0.001, bevel: 0 }), { at: [0, 0, z] }), 0.11);
  const face = visible(g, (_, n) => n[2] > 0.9), at = face.attributes.position!, normal = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) { const x = (at.getX(i) - flame[0]) * 5.4, y = (at.getY(i) - flame[1]) * 7.5, k = Math.hypot(x, y, 1); normal.set([x / k, y / k, 1 / k], i * 3); }
  face.setAttribute("normal", new BufferAttribute(normal, 3));
  return face;
}

type Side = { tin: BufferGeometry; edge: BufferGeometry; light: BufferGeometry };
/** Eine Schauseite von vorn gesehen: Blech mit Schnitten, die glühenden Kanten der Schnitte und das Hornblatt dahinter */
function side(kit: Kit, name: string, seed: string): Side {
  const random = kit.rng(`schnitt-${seed}`), jag = () => (random() - 0.5) * 0.006;
  const cuts = rowsOf(name).flatMap((row) => cutsOf({ ...row, most: W - 0.11 }, random));
  const holes = cuts, plate = kit.extrude({ outline: [[-X, -Y + jag()], [X, -Y + jag()], [X, Y], [-X, Y]], holes: holes.map((h) => [...h].reverse()) }, { depth: 0.004, bevel: 0 });
  const edge = kit.merge(cuts.map((h) => rim(h, [0, -0.012])));
  // Rußig: Das Blech selbst bleibt dunkel, nur der Schnitt ist hell
  const tin = kit.paint(kit.refine(visible(plate, (_, n) => n[2] > 0.9), 0.3), { tone: -1, dirt: 0.75 });
  tin.userData.painted = true;
  return { tin: kit.place(tin, { at: [0, 0, Z - 0.004] }), edge: kit.place(edge, { at: [0, 0, Z] }), light: horn(kit, Z - 0.03, [(random() - 0.5) * 0.14, -0.05 + random() * 0.04]) };
}
/** Dach mit Abzug, Seiten mit schmalen Schlitzen, umgeschlagene Kanten */
function housing(kit: Kit): BufferGeometry[] {
  const bar = (size: V3, at: V3, turn: V3 = [0, 0, 0]) => kit.place(kit.bevelBox(...size, { bevel: 0, rim: 0 }), { at, rotate: turn }), out: BufferGeometry[] = [];
  const slope = Math.atan2(0.055, Z + 0.02), long = Math.hypot(0.055, Z + 0.02);
  for (const s of [-1, 1]) {
    out.push(bar([W + 0.05, 0.006, long], [0, Y + 0.03, (s * (Z + 0.02)) / 2], [(s * slope * 180) / Math.PI, 0, 0]));
    for (const z of [-0.075, 0, 0.075]) out.push(bar([0.005, H, 0.056], [s * (X - 0.0025), 0, z]));
    out.push(bar([0.012, 0.014, D + 0.012], [s * X, -Y, 0]), bar([W + 0.012, 0.014, 0.012], [0, -Y, s * Z]), bar([0.012, H, 0.012], [s * X, 0, Z]), bar([0.012, H, 0.012], [s * X, 0, -Z]));
  }
  return [...out, bar([0.3, 0.05, 0.05], [0, Y + 0.07, 0])];
}
/** Kette aus langen Gliedern, wie sie der Schmied für Lampen macht: Stab, Öse, Stab */
function chain(kit: Kit, from: V3, to: V3, seed: number): BufferGeometry[] {
  const long = to[1] - from[1], n = Math.round(long / 0.3), at = (t: number): V3 => [from[0] + (to[0] - from[0]) * t, from[1] + long * t, from[2] + (to[2] - from[2]) * t];
  return Array.from({ length: n }, (_, i) => {
    const a = at(i / n), b = at((i + 1) / n), eye = kit.place(kit.tube(Array.from({ length: 7 }, (_, k): V3 => [Math.cos((k * Math.PI) / 3) * 0.014, Math.sin((k * Math.PI) / 3) * 0.018, 0]), 0.0035, { radial: 3 }), { at: b, rotate: [0, (i + seed) % 2 ? 90 : 10, 0] });
    return kit.merge(kit.tube([[a[0], a[1] + 0.016, a[2]], [b[0], b[1] - 0.016, b[2]]], 0.0042, { radial: 4 }), eye);
  });
}

function lamp(kit: Kit, { id, name, at }: Lamp, i: number): Object3D[] {
  const random = kit.rng(`lampe-${id}`), hang = { at: [at[0], at[1] - PLATE.below, at[2]] as V3, rotate: [0, (random() - 0.5) * 5, (random() - 0.5) * 2.6] as V3 }, turned = { rotate: [0, 180, 0] as V3 };
  const front = side(kit, name, `${id}-vorn`), back = side(kit, name, `${id}-hinten`), both = (k: keyof Side) => kit.place(kit.merge(front[k], kit.place(back[k], turned)), hang);
  // Von unten sieht man in den offenen Kasten: eine Kerze und das helle Horn auf der Innenseite
  const inner = kit.merge([0, 180].map((y) => kit.place(horn(kit, -Z + 0.031, [0, -0.04]), { rotate: [0, y, 0] })));
  const flame = kit.lathe([[0, 0], [0.011, 0.012], [0.009, 0.03], [0, 0.055]], { segments: 7, bevel: 0 }), candle = kit.lathe([[0, -0.1], [0.021, -0.1], [0.02, 0], [0, 0.002]], { segments: 9, bevel: 0 });
  const low = (g: BufferGeometry) => kit.place(kit.place(g, { at: [0, -0.07, 0] }), hang), off = { castShadow: false }, dish = kit.place(kit.bevelBox(0.05, 0.008, D, { bevel: 0, rim: 0 }), { at: [0, -0.172, 0] });
  const glow = (o: Object3D, value: number) => { o.userData.glow = value; return o; };
  const hooks = [-1, 1].flatMap((s) => chain(kit, [at[0] + s * 0.27, at[1] - PLATE.below + Y + 0.03 + s * (random() - 0.5) * 0.012, at[2]], [at[0] + s * (0.27 + (random() - 0.5) * 0.12), CEILING, at[2] + (random() - 0.5) * 0.1], i + s));
  return [
    kit.part(`lampe-${id}`, glow(kit.mesh(kit.merge(both("light"), kit.place(inner, hang)), "leuchten-gold", off), 1), glow(kit.mesh(kit.merge(both("edge")), "leuchten-glut", off), 1), glow(kit.mesh(low(flame), "leuchten-mond", off), 1)),
    kit.mesh(kit.merge(both("tin"), ...housing(kit).map((g) => kit.place(g, hang)), kit.place(dish, hang), ...hooks), "gusseisen", off), kit.mesh(low(candle), "papier", off),
    kit.hotspot(`hotspot-lampe-${id}`, kit.place(kit.bevelBox(W, H, D, { bevel: 0, rim: 0 }), { at: [at[0], at[1] - PLATE.below, at[2]] })),
  ];
}

export default defineAsset({
  id: "festsaal-lampen",
  budget: { triangles: 75000, size: [7.34, 3.63, 3.88], tolerance: 0.08 },
  build: (kit) => kit.group(...LAMPS.flatMap((l, i) => lamp(kit, l, i))),
});
