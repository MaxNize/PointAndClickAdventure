// Der Kompass im Kardanring: Kupferkessel, Messinglünette, dunkles Blatt mit Windrose, Nadel. Alles in der Ebene z = 0 mit
// Blick nach +Z, Norden ist +Y. Der Ständer steht aufrecht im Raum und trägt die Zapfen des Rings.
import type { BufferGeometry, Mesh } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { spindle, walnut } from "../kit/joinery.ts";
import { star } from "../kit/showcaseParts.ts";
import { facesFront } from "../kit/statue.ts";

/** Halbmesser des Blatts und des Kardanrings. */
const R = 0.262, RING = 0.314, RAD = Math.PI / 180, FACE = 0.0208;
const at = (deg: number, r: number, z: number): V3 => [Math.sin(deg * RAD) * r, Math.cos(deg * RAD) * r, z];

export function dial(kit: Kit): Mesh[] {
  const turn = (g: BufferGeometry) => kit.place(g, { rotate: [90, 0, 0] }), spun = (line: V2[], segments = 44, crease = 34) => turn(kit.lathe(line, { segments, bevel: 0, crease }));
  const band = (r: number, w: number) => facesFront(spun([[r, FACE - 0.002], [r + w, FACE - 0.002], [r + w, FACE + 0.0008], [r, FACE + 0.0008]], 48));
  // Striche als flache Einlagen: Grade alle 5, betont alle 15 und 45
  const tick = (i: number) => { const big = i % 9 === 0, mid = i % 3 === 0, l = big ? 0.026 : mid ? 0.02 : 0.011; return kit.place(facesFront(kit.bevelBox(big ? 0.0075 : mid ? 0.005 : 0.0034, l, 0.002, { bevel: 0 })), { rotate: [0, 0, -i * 5], at: at(i * 5, R - 0.02 - l / 2, FACE) }); };
  const letters = ["N", "O", "S", "W"].map((t, i) => kit.place(facesFront(kit.text7(t, { height: 0.046, depth: 0.0024, weight: 0.17, bevel: 0 })), { at: ((p: V3): V3 => [p[0], p[1] - 0.023, p[2]])(at(i * 90, R - 0.08, FACE)) }));
  const pin = (deg: number, r: number, l: number) => kit.place(kit.lathe([[0, 0], [0.011, 0], [0.011, l * 0.3], [0.007, l * 0.36], [0.007, l], [0, l]], { segments: 10, bevel: 0 }), { rotate: [0, 0, -deg], at: at(deg, r, 0.024) });
  const quiet = (g: BufferGeometry) => kit.paintWear(g, { amount: 0.1, dirt: 0.1 });
  return [
    // Kessel mit Schwungkugel, damit er im Ring pendelt
    kit.mesh(kit.paintWear(spun([[0, -0.132], [0.012, -0.131], [0.019, -0.122], [0.012, -0.113], [0.05, -0.11], [0.12, -0.1], [0.18, -0.079], [0.232, -0.043], [0.264, 0.002], [0.272, 0.018]], 26, 50), { amount: 0.3, dirt: 0.55 }), "kupfer"),
    kit.mesh(kit.paintWear(spun([[0.262, 0.012], [0.287, 0.014], [0.294, 0.021], [0.294, 0.033], [0.289, 0.037], [0.291, 0.041], [0.286, 0.049], [0.277, 0.051], [0.268, 0.044], [R + 0.001, 0.032], [R, FACE]], 32), { amount: 0.35, dirt: 0.6 }), "messing"),
    kit.mesh(kit.paint(facesFront(spun([[0, FACE - 0.003], [R + 0.004, FACE - 0.003], [R + 0.004, FACE], [0, FACE]])), { tone: -0.75 }), "tafel"),
    ...[band(R - 0.014, 0.0042), band(R - 0.052, 0.003), band(0.068, 0.0045)].map((g) => kit.mesh(quiet(g), "messing")),
    kit.mesh(kit.paintWear(kit.place(star(4, 0.15, 0.0001, 0.04, 0.0045), { rotate: [0, 0, 45], at: [0, 0, FACE] }), { amount: 0.2, dirt: 0 }), "kupfer"),
    kit.mesh(quiet(kit.place(star(4, 0.176, 0.0001, 0.046, 0.007), { at: [0, 0, FACE] })), "messing"),
    ...Array.from({ length: 72 }, (_, i) => kit.mesh(quiet(tick(i)), "messing")), ...letters.map((g) => kit.mesh(quiet(g), "messing")),
    // Kardanring: Kessel hängt oben und unten darin, der Ring links und rechts am Ständer
    kit.mesh(kit.paintWear(spun([[RING - 0.005, 0.014], [RING + 0.005, 0.014], [RING + 0.008, 0.018], [RING + 0.008, 0.03], [RING + 0.005, 0.034], [RING - 0.005, 0.034]], 36), { amount: 0.5, dirt: 0.3 }), "messing"),
    ...[pin(0, 0.29, 0.024), pin(180, 0.29, 0.024)].map((g) => kit.mesh(g, "messing")),
  ];
}

/** Ständer, Fuß bei y = 0, Zapfen in Höhe `h` auf z = `z`: Fußplatte aus Nussbaum, zwei gedrehte Säulen mit Kugel. */
export function stand(kit: Kit, h: number, z: number): Mesh[] {
  const x = RING + 0.034, post = kit.lathe([[0, 0.02], [0.03, 0.02], [0.031, 0.027], [0.019, 0.034], [0.013, 0.046], [0.021, 0.066], [0.022, 0.078], [0.012, 0.1], [0.009, h - 0.04], [0.014, h - 0.03], [0.011, h - 0.02], [0.019, h - 0.008], [0.019, h + 0.008], [0.01, h + 0.018], [0.007, h + 0.026], [0.01, h + 0.031], [0, h + 0.038]], { segments: 10, bevel: 0, crease: 48 });
  const axle = kit.lathe([[0, 0], [0.008, 0], [0.008, 0.03], [0, 0.03]], { segments: 10, bevel: 0 });
  return [
    kit.mesh(walnut(kit, kit.place(spindle(kit, [[0, 0], [0.2, 0], [0.206, 0.005], [0.206, 0.011], [0.199, 0.015], [0.19, 0.02], [0, 0.02]], 30), { scale: [1.98, 1, 0.62], at: [0, 0, z] }), -0.4), "holz-dunkel"),
    ...[-1, 1].flatMap((s) => [kit.mesh(kit.place(post, { at: [s * x, 0, z] }), "messing"), kit.mesh(kit.place(axle, { rotate: [0, 0, -90], at: [s > 0 ? RING + 0.004 : -x, h, z] }), "messing")]),
  ];
}

/** Magnetnadel, 43 cm: rote Spitze, goldenes Ende, First in der Mitte, Drehknopf mit Ring. */
export function needle(kit: Kit): Mesh[] {
  const box = (x: number, y: number, z: number, p: V3) => kit.place(kit.bevelBox(x, y, z, { bevel: 0 }), { at: p });
  const half = (s: number, l: number) => kit.csg.hull([box(0.003, 0.003, 0.003, [0, s * l, 0]), box(0.05, 0.003, 0.003, [0, s * 0.045, 0]), box(0.02, 0.003, 0.003, [0, s * 0.004, 0]), box(0.003, 0.003, 0.02, [0, s * 0.045, 0.002])]);
  return [
    kit.mesh(kit.paintWear(half(1, 0.23), { amount: 0.1 }), "lack-rot"), kit.mesh(half(-1, 0.2), "gold"),
    kit.mesh(kit.place(kit.lathe([[0, -0.026], [0.012, -0.026], [0.012, 0.008], [0.026, 0.01], [0.026, 0.0145], [0.019, 0.0165], [0.014, 0.024], [0, 0.029]], { segments: 18, bevel: 0, crease: 34 }), { rotate: [90, 0, 0] }), "messing"),
  ];
}
