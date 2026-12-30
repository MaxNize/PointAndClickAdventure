// Gemeinsame Teile der beiden Standbilder in der Galerie: antiker Kopf, Hand, Fuß, Sockel mit Schild. Kein Teil von `kit`,
// wird direkt importiert.
import type { BufferGeometry, Object3D } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import type { Kit, V3 } from "./index.ts";
import type { SculptOptions, SculptPart } from "./sculpt.ts";
import type { Shape } from "./shapes.ts";

/** Kopf ohne Haar, Ursprung zwischen den Ohren, Blick nach +Z. Scheitel bei y 0,15, Kinn bei −0,145. Ruhig, mit leeren Augen. */
export function headParts({ sdf }: Kit, strong = 0): SculptPart[] {
  const both = (f: (s: number) => SculptPart[]) => [-1, 1].flatMap(f), jaw = 1 + strong * 0.12;
  return [
    { shape: sdf.egg([0, 0.035, -0.012], [0.094, 0.115, 0.116]) },
    { shape: sdf.egg([0, -0.045, 0.026], [0.074 * jaw, 0.096, 0.078]), k: 0.04 },
    { shape: sdf.egg([0, -0.118, 0.066], [0.031 * jaw, 0.026, 0.028]), k: 0.035 },
    ...both((s) => [{ shape: sdf.egg([s * 0.047, -0.026, 0.064], [0.03, 0.028, 0.026]), k: 0.03 }]),
    // Stirn und Brauenbogen, Augenhöhle, Augapfel mit Lid
    ...both((s) => [
      { shape: sdf.limb([[s * 0.012, 0.03, 0.105], [s * 0.04, 0.036, 0.098], [s * 0.072, 0.024, 0.068]], [0.012, 0.012, 0.01], 0.01), k: 0.014 },
      { shape: sdf.egg([s * 0.038, 0.006, 0.112], [0.026, 0.016, 0.022]), k: 0.012, cut: true },
      { shape: sdf.egg([s * 0.036, 0.004, 0.083], [0.02, 0.014, 0.017]), k: 0.004 },
      { shape: sdf.limb([[s * 0.018, 0.007, 0.094], [s * 0.037, 0.016, 0.1], [s * 0.057, 0.005, 0.084]], [0.004, 0.0052, 0.004], 0.003), k: 0.004 },
    ]),
    // Nase in einer Linie mit der Stirn
    { shape: sdf.limb([[0, 0.035, 0.103], [0, -0.004, 0.116], [0, -0.036, 0.13]], [0.011, 0.0098, 0.0125], 0.012), k: 0.014 },
    ...both((s) => [{ shape: sdf.egg([s * 0.0125, -0.041, 0.115], [0.0085, 0.0085, 0.012]), k: 0.008 }]),
    // Lippen
    { shape: sdf.egg([0, -0.075, 0.09], [0.032, 0.022, 0.02]), k: 0.02 },
    { shape: sdf.limb([[-0.024, -0.072, 0.1], [0, -0.067, 0.1125], [0.024, -0.072, 0.1]], [0.004, 0.0066, 0.004], 0.004), k: 0.004 },
    { shape: sdf.limb([[-0.018, -0.081, 0.1], [0, -0.0825, 0.1085], [0.018, -0.081, 0.1]], [0.005, 0.0075, 0.005], 0.004), k: 0.003 },
  ];
}

/** Hals vom Kopf bis zwischen die Schlüsselbeine, im selben Koordinatensystem. */
export const neck = ({ sdf }: Kit, to: V3, r = 0.052): SculptPart => ({ shape: sdf.limb([[0, -0.06, -0.022], [to[0] * 0.5, (to[1] - 0.06) / 2, to[2] * 0.5 - 0.012], to], [r, r * 0.96, r * 1.2], 0.02), k: 0.025 });

/** Hand: Gelenk im Ursprung, Finger nach −Y, Handfläche nach −X (`side` 1) oder +X (−1). `curl` 0 offen bis 1 Faust. */
export function handParts({ sdf }: Kit, side: number, curl: number): SculptPart[] {
  const parts: SculptPart[] = [{ shape: sdf.limb([[0, 0.03, 0], [0, -0.012, 0]], [0.0235, 0.024], 0.01) }, { shape: sdf.block([0, -0.052, 0.002], [0.03, 0.084, 0.074], 0.014), k: 0.02 }];
  [0.029, 0.01, -0.009, -0.026].forEach((z, i) => {
    const l = [0.03, 0.034, 0.032, 0.025][i]!, points: V3[] = [[0, -0.086, z]];
    let a = 0.15 + curl * 0.9, [x, y] = [0, -0.086];
    for (let k = 0; k < 3; k++) { x -= side * Math.sin(a) * l * (1 - k * 0.12); y -= Math.cos(a) * l * (1 - k * 0.12); points.push([x, y, z * (1 + k * 0.04)]); a += 0.12 + curl * 1.05; }
    parts.push({ shape: sdf.limb(points, [0.0108, 0.0104, 0.0096, 0.008], 0.004), k: 0.005 });
  });
  parts.push({ shape: sdf.limb([[-side * 0.006, -0.02, 0.024], [-side * (0.014 + curl * 0.012), -0.055, 0.05 - curl * 0.008], [-side * (0.016 + curl * 0.024), -0.09, 0.05 - curl * 0.022]], [0.013, 0.0115, 0.0088], 0.006), k: 0.01 });
  return parts;
}

/** Nackter Fuß: Ferse im Ursprung, Zehen nach +Z, Sohle auf y 0. */
export function footParts({ sdf }: Kit): SculptPart[] {
  return [
    { shape: sdf.limb([[0, 0.13, 0.005], [0, 0.05, 0.005]], [0.042, 0.043], 0.01) }, { shape: sdf.limb([[0, 0.05, 0.03], [0.004, 0.032, 0.13]], [0.043, 0.036], 0.02), k: 0.03 },
    ...[-0.032, -0.013, 0.003, 0.018, 0.031].map((x, i): SculptPart => ({ shape: sdf.limb([[x * 0.9, 0.024, 0.13], [x, 0.0155, 0.185 - i * 0.008]], [0.019 - i * 0.0015, i ? 0.0125 : 0.017], 0.005), k: 0.006 })),
    { shape: sdf.block([0, -0.05, 0.1], [0.2, 0.1, 0.4], 0.001), cut: true },
  ];
}

/** Nur die Vorderseiten einer Schrift: Auf Schildern sieht man nicht mehr, und die Seiten kosten das Dreifache. */
export function facesFront(g: BufferGeometry): BufferGeometry {
  const index = Array.from(g.index!.array), n = g.attributes.normal!, out: number[] = [];
  for (let i = 0; i < index.length; i += 3) if (n.getZ(index[i]!) > 0.9) out.push(index[i]!, index[i + 1]!, index[i + 2]!);
  g.setIndex(out);
  return g;
}

export type PlinthSpec = { size: V3; label: readonly string[]; letter?: number; /** Material des Schilds */ plate?: MaterialName; /** Heller Kalkstein statt dunklem: so weit deckt der Kalk, ab 0,4 */ lime?: number };
/** Sockel: Fußplatte, Kehle, Würfel, Deckplatte. Vorn das Schild, sonst aus Messing. `size` samt Überstand der Fußplatte. */
export function plinth(kit: Kit, { size: [w, h, d], label, letter = 0.034, plate = "messing", lime }: PlinthSpec): Object3D[] {
  const slab = (grow: number, from: number, to: number, bevel: number) => kit.place(kit.bevelBox(w - grow, to - from, d - grow, { bevel, segments: 2 }), { at: [0, (from + to) / 2, 0] });
  const stone: BufferGeometry[] = [slab(0, 0, 0.075, 0.012), slab(0.05, 0.07, 0.105, 0.016), slab(0.1, 0.1, h - 0.06, 0.006), slab(0.05, h - 0.065, h - 0.036, 0.014), slab(0.02, h - 0.04, h, 0.009)];
  const front = d / 2 - 0.05, sh = letter * (1.55 * label.length + 0.75), y = (0.105 + h - 0.065) / 2, letters = label.map((text, i) => kit.place(kit.text7(text, { height: letter, depth: 0.003, bevel: 0 }), { at: [0, y - letter / 2 + ((label.length - 1) / 2 - i) * letter * 1.55, front + 0.0085] }));
  letters.forEach((g) => g.computeBoundingBox());
  const sw = Math.max(...letters.map((g) => g.boundingBox!.max.x - g.boundingBox!.min.x)) + letter * 1.9, screws: V3[] = [-1, 1].map((s) => [s * (sw / 2 - letter * 0.42), y, front + 0.008]);
  return [
    ...stone.map((g) => kit.mesh(kit.paint(kit.paintWear(g, { amount: 0.55, dirt: 0.1 }), lime ? { tone: 0.1, dirt: lime } : { tone: 0.16 }), "stein")),
    kit.mesh(kit.place(kit.bevelBox(sw, sh, 0.009, { bevel: 0.002 }), { at: [0, y, front + 0.0045] }), plate),
    ...letters.map((g) => kit.mesh(facesFront(g), "gusseisen")), kit.mesh(kit.rivets(screws, { radius: 0.0055, style: "round", segments: 6 }), plate),
  ];
}

/** Baut Kopf, Hand und Fuß einzeln und fein. `turn` in Grad, dann an den Ort. */
export function piece(kit: Kit, parts: SculptPart[], { min, max, cell = 0.007, triangles, weight }: SculptOptions, at: V3, turn: V3 = [0, 0, 0]): BufferGeometry {
  return kit.place(kit.sculpt.mesh(kit.sculpt.join(parts), { min, max, cell, triangles, weight }), { rotate: turn, at });
}

/** Weiche Gewichtung 0 bis 1 um einen Ort, z. B. gespannter Stoff über dem Knie. */
export const near = (at: V3, r: number): Shape => (x, y, z) => { const a = (x - at[0]) / r, b = (y - at[1]) / r, c = (z - at[2]) / r; return Math.exp(-(a * a + b * b + c * c)); };
