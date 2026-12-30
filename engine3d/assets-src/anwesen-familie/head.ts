// Kopf der Tischgesellschaft im Salon: ein ruhiges Gesicht mit gesenkten Lidern, das Haar streng nach hinten gekämmt und tief am Hinterkopf
// geknotet. Alle vier haben denselben Kopf, und dasselbe Gesicht hängt fünfmal an der Wand (`anwesen-portraets`).
import type { BufferGeometry } from "three";
import type { SculptPart } from "../kit/sculpt.ts";
import type { Shape } from "../kit/shapes.ts";
import type { Kit } from "../kit/types.ts";

/** Scheitel und Kinn ab der Mitte zwischen den Ohren, in Einheiten des Kopfs vor `SIZE` */
export const SIZE = 0.87, CROWN = 0.17, CHIN = 0.138;
const both = (f: (s: number) => SculptPart[]) => [-1, 1].flatMap(f), clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Ohr: Muschel mit Rand, Mulde und Läppchen */
const ear = ({ sdf }: Kit, s: number): SculptPart[] => [
  { shape: sdf.egg([s * 0.096, -0.008, -0.012], [0.011, 0.034, 0.021], [-12, s * 24, 0]), k: 0.008 }, { shape: sdf.egg([s * 0.108, -0.004, -0.007], [0.009, 0.021, 0.011], [-12, s * 24, 0]), k: 0.006, cut: true },
  { shape: sdf.ball([s * 0.094, -0.038, -0.004], 0.0085), k: 0.008 },
];
/** Gesicht samt Ohren und Hals, glatt und ruhig wie die Figuren im Spiel: schmale Nase, kleiner Mund, klares Kinn. `long`: So weit reicht der
 * Hals nach unten. Die Lider sind gesenkt, der Blick liegt auf dem Teller. */
export function face(kit: Kit, long = 0.23): SculptPart[] {
  const { sdf } = kit;
  return [
    { shape: sdf.egg([0, 0.04, -0.012], [0.098, 0.118, 0.118]) }, { shape: sdf.egg([0, -0.04, 0.02], [0.077, 0.096, 0.08]), k: 0.04 }, { shape: sdf.egg([0, 0.035, 0.038], [0.074, 0.06, 0.066]), k: 0.03 },
    ...both((s) => [{ shape: sdf.limb([[s * 0.064, -0.058, 0.002], [s * 0.012, -0.117, 0.064]], [0.021, 0.019], 0.02), k: 0.03 }, { shape: sdf.egg([s * 0.042, -0.036, 0.064], [0.03, 0.03, 0.025]), k: 0.035 }]),
    { shape: sdf.egg([0, -0.119, 0.069], [0.021, 0.019, 0.022]), k: 0.022 },
    ...both((s) => [
      { shape: sdf.egg([s * 0.04, 0.002, 0.121], [0.028, 0.016, 0.021]), k: 0.018, cut: true }, { shape: sdf.egg([s * 0.039, -0.001, 0.083], [0.0225, 0.0145, 0.0175]), k: 0.006 },
      { shape: sdf.limb([[s * 0.019, -0.0075, 0.0935], [s * 0.039, -0.0125, 0.099], [s * 0.06, -0.0075, 0.083]], [0.0024, 0.0032, 0.0026], 0.003), k: 0.003 }, ...ear(kit, s),
    ]),
    { shape: sdf.limb([[0, 0.02, 0.1], [0, -0.014, 0.1145], [0, -0.0345, 0.129]], [0.0068, 0.0074, 0.0082], 0.01), k: 0.016 }, ...both((s) => [{ shape: sdf.egg([s * 0.009, -0.0385, 0.114], [0.0068, 0.0066, 0.0095]), k: 0.008 }]),
    { shape: sdf.limb([[-0.017, -0.0715, 0.092], [0, -0.0685, 0.1025], [0.017, -0.0715, 0.092]], [0.0034, 0.0056, 0.0034], 0.004), k: 0.008 }, { shape: sdf.limb([[-0.013, -0.0795, 0.092], [0, -0.081, 0.1]], [0.0044, 0.0066], 0.004), k: 0.005 }, { shape: sdf.limb([[0.013, -0.0795, 0.092], [0, -0.081, 0.1]], [0.0044, 0.0066], 0.004), k: 0.003 },
    { shape: sdf.limb([[0, -0.05, -0.02], [0, -0.14, -0.022], [0, -long, -0.03]], [0.05, 0.046, 0.052], 0.02), k: 0.022 },
  ];
}
/** Haar: liegt eng am Kopf, mit klarer Kante über Stirn und Schläfe. Kämmspuren laufen von der Stirn zum Knoten. */
export function hair({ sdf, sculpt }: Kit): Shape {
  const KNOT = [0, 0.004, -0.147] as const;
  // Strähnen mit rundem Rücken und scharfem Tal, etwa zwei Fingerbreit
  const comb: Shape = (x, y, z) => { const a = Math.atan2(x, y - KNOT[1] + 0.03), back = clamp((0.114 - z) / 0.03) * clamp((z + 0.15) / 0.03); return 0.0046 * back * (sculpt.pleat(a * 4.3 + 0.25 * Math.sin(a * 3) + 0.5) - 0.55); };
  const coil: Shape = (x, y, z) => 0.0022 * Math.sin(Math.atan2(x, y - KNOT[1]) + Math.hypot(x, y - KNOT[1]) * 380 + z * 40);
  const cap = sculpt.join([
    { shape: sdf.egg([0, 0.041, -0.016], [0.1045, 0.1235, 0.1265]) }, { shape: sdf.egg([0, 0.056, -0.034], [0.097, 0.107, 0.1125]), k: 0.03 }, { shape: sdf.egg([0, -0.04, -0.056], [0.084, 0.074, 0.062]), k: 0.05 },
    { shape: sdf.egg([0, -0.024, 0.128], [0.092, 0.111, 0.108]), k: 0.006, cut: true }, ...both((s) => [{ shape: sdf.egg([s * 0.108, -0.034, 0.012], [0.034, 0.046, 0.034]), k: 0.012, cut: true }]),
  ]);
  return sculpt.join([{ shape: sdf.bump(cap, comb) }, { shape: sdf.bump(sdf.egg([...KNOT], [0.05, 0.047, 0.031]), coil), k: 0.005 }]);
}
/** Gesicht ohne das, was unter dem Haar steckt: Sonst stieße nach dem Ausdünnen die Kopfhaut durch die dünne Haarkante. */
export function bare(kit: Kit, long?: number): Shape { const cap = hair(kit); return kit.sculpt.join([{ shape: kit.sculpt.join(face(kit, long)) }, { shape: (x, y, z) => cap(x, y, z) + 0.0045, k: 0.003, cut: true }]); }
/** Beide Netze, Ursprung zwischen den Ohren, Blick nach +Z, schon in Lebensgröße */
export function headMeshes(kit: Kit, triangles: { skin: number; hair: number }): { skin: BufferGeometry; hair: BufferGeometry } {
  const { sculpt } = kit, at = { scale: SIZE };
  const skin = sculpt.mesh(bare(kit), { min: [-0.13, -0.24, -0.15], max: [0.13, 0.17, 0.16], cell: 0.0062, triangles: triangles.skin, weight: (x, y, z) => (z > 0.05 && y > -0.15 && y < 0.06 ? 5 : Math.abs(x) > 0.085 ? 2 : 0.4) });
  const cap = sculpt.mesh(hair(kit), { min: [-0.12, -0.13, -0.19], max: [0.12, 0.19, 0.12], cell: 0.0062, triangles: triangles.hair, weight: (_, y, z) => (z > 0.02 || y > 0.1 ? 1.6 : 1) });
  return { skin: kit.place(skin, at), hair: kit.place(cap, at) };
}
