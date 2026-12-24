// Die Göttin als eine Form: Untergewand mit hohem Gürtel und Überfall, darüber der Mantel mit tiefen Falten, Kopf im
// Profil zum Zirkel. Maße in Metern, y ab Raumboden. Rechts und links wie im Bild.
import type { BufferGeometry } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import type { SculptPart } from "../kit/sculpt.ts";
import type { Shape } from "../kit/shapes.ts";
import { footParts, handParts, headParts, near, neck, piece } from "../kit/statue.ts";
import { HINGE } from "./compass.ts";

const TAU = Math.PI * 2, clamp = (v: number) => Math.min(1, Math.max(0, v)), step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Winkel um die Hochachse, ungleich verteilt, damit keine Falte der anderen gleicht. 0 = vorn. */
const angle = (x: number, z: number, seed: number) => { const a = Math.atan2(x, z); return a / TAU + 0.013 * Math.sin(3 * a + seed) + 0.006 * Math.sin(5 * a + seed * 2.3) + 0.002 * Math.sin(9 * a + seed); };

const HEAD: V3 = [-0.02, 2.465, 0.03];

/** Untergewand: feine senkrechte Falten, über dem linken Knie gespannt. */
function dress({ sdf, sculpt }: Kit, base: number): SculptPart[] {
  const knee = near([-0.1, 1.08, 0.24], 0.2), low = sculpt.column([
    { y: base - 0.02, x: 0.34, front: 0.29, back: 0.24, power: 2.2 }, { y: 0.85, x: 0.29, front: 0.235, back: 0.2 }, { y: 1.3, x: 0.25, front: 0.2, back: 0.2 }, { y: 1.6, x: 0.195, front: 0.155, back: 0.15 }, { y: 1.72, x: 0.18, front: 0.145, back: 0.14 },
  ], 0.012);
  const chest = sculpt.column([{ y: 1.68, x: 0.18, front: 0.14, back: 0.14 }, { y: 1.86, x: 0.215, front: 0.165, back: 0.155 }, { y: 2.03, x: 0.225, front: 0.13, back: 0.15 }, { y: 2.13, x: 0.19, front: 0.085, back: 0.11 }, { y: 2.2, x: 0.1, front: 0.055, back: 0.07 }], 0.03), bust = sculpt.join([{ shape: chest }, ...[-1, 1].map((s): SculptPart => ({ shape: sdf.egg([s * 0.092, 1.875, 0.108], [0.08, 0.085, 0.07]), k: 0.06 }))]);
  // Überfall: endet auf der Hüfte in einem gewellten Saum
  const over = sculpt.column([{ y: 1.3, x: 0.285, front: 0.245, back: 0.22 }, { y: 1.5, x: 0.235, front: 0.195, back: 0.18 }, { y: 1.71, x: 0.186, front: 0.15, back: 0.145 }], 0.01);
  const hem: Shape = (x, y, z) => Math.max(over(x, y, z), 1.385 + 0.028 * Math.sin(angle(x, z, 2) * TAU * 7) + 0.05 * Math.abs(x) - y);
  const blouse: Shape = (x, y, z) => 23 * angle(x, z, 1.3) + 0.25 * Math.sin(y * 4.4 + x * 9);
  const folds = (n: number, seed: number): Shape => (x, y, z) => n * angle(x, z, seed) + 0.12 * Math.sin(y * 3.1 + x * 6);
  return [
    { shape: sculpt.drapery(low, folds(21, 0.7), (x, y, z) => (0.016 + 0.026 * step(1.5, 0.5, y)) * (1 - 0.75 * knee(x, y, z))) },
    { shape: sculpt.drapery(sdf.egg([-0.105, 1.06, 0.15], [0.085, 0.27, 0.105], [8, 0, 0]), folds(21, 0.7), () => 0.008), k: 0.09 },
    { shape: sculpt.drapery(hem, folds(21, 2), (_, y) => 0.012 + 0.02 * step(1.68, 1.4, y)), k: 0.004 },
    { shape: sculpt.drapery(bust, blouse, (_, y) => 0.005 + 0.006 * step(1.7, 1.82, y)), k: 0.02 },
    // Gürtel mit Knoten
    { shape: sculpt.column([{ y: 1.695, x: 0.186, front: 0.152, back: 0.15 }, { y: 1.735, x: 0.186, front: 0.152, back: 0.15 }], 0.008), k: 0.004 },
    { shape: sdf.egg([0.01, 1.712, 0.158], [0.03, 0.021, 0.016]), k: 0.006 },
  ];
}

/** Mantel: hängt von beiden Schultern, vorn offen. Er macht die Masse, die Hubert verdeckt. */
function mantle({ sdf, sculpt }: Kit, base: number): SculptPart[] {
  const cape = sculpt.column([
    { y: base - 0.02, x: 0.545, front: 0.33, back: 0.36, at: [0.02, -0.03], power: 2.5 }, { y: 0.9, x: 0.52, front: 0.3, back: 0.34, at: [0.02, -0.03], power: 2.5 }, { y: 1.45, x: 0.485, front: 0.25, back: 0.3, at: [0.015, -0.02], power: 2.4 },
    { y: 1.85, x: 0.415, front: 0.2, back: 0.24, at: [0.01, -0.01], power: 2.3 }, { y: 2.05, x: 0.315, front: 0.15, back: 0.19, power: 2.2 }, { y: 2.17, x: 0.205, front: 0.105, back: 0.14 }, { y: 2.23, x: 0.12, front: 0.075, back: 0.1 },
  ], 0.02);
  // Vorn öffnet er sich nach unten, darin steht das Untergewand
  const gap: Shape = (x, y, z) => { const w = 0.075 + 0.2 * step(2.15, 1.5, y) + 0.05 * step(1.4, 0.4, y), off = x + 0.045 + 0.03 * Math.sin(y * 4); return Math.max(Math.abs(off) - w, -z) * 0.9; };
  const count: Shape = (x, y, z) => 23 * angle(x, z + 0.03, 4) + 0.22 * Math.sin(y * 2.3 + x * 5) + 0.1 * Math.sin(y * 5.1 - x * 9);
  return [
    { shape: sculpt.drapery(cape, count, (x, y, z) => (0.014 + 0.05 * step(2.15, 1.0, y)) * step(0, 0.09, gap(x, y, z))) },
    // Stoff unter dem erhobenen Arm, fällt vom Ellbogen in einer Bahn
    { shape: sculpt.drapery(sdf.limb([[-0.27, 2.08, 0], [-0.4, 2.1, 0.06], [-0.44, 1.85, 0.04], [-0.47, 1.4, 0.02], [-0.485, 0.9, 0], [-0.49, base + 0.03, 0]], [0.085, 0.07, 0.085, 0.1, 0.11, 0.115], 0.05), (x, y, z) => 9 * Math.atan2(z - 0.02, x + 0.44) / TAU * 1.3 + 0.15 * Math.sin(y * 4), (_, y) => 0.03 * step(2.12, 1.7, y)), k: 0.06 },
    { shape: gap, cut: true, k: 0.05 },
  ];
}

/** Rechte Bildseite: der Unterarm liegt vor dem Leib, die Hand rafft den Mantel, der Zipfel fällt in Zickzackfalten. */
function gather({ sdf, sculpt }: Kit): SculptPart[] {
  const fall = sculpt.column([{ y: 0.72, x: 0.115, front: 0.056, back: 0.07, at: [0.262, 0.285], power: 2.6 }, { y: 1.2, x: 0.1, front: 0.055, back: 0.07, at: [0.258, 0.272], power: 2.6 }, { y: 1.55, x: 0.072, front: 0.05, back: 0.07, at: [0.25, 0.25] }, { y: 1.71, x: 0.05, front: 0.042, back: 0.05, at: [0.245, 0.225] }], 0.03);
  const count: Shape = (x, y) => (x - 0.25) / (0.03 + 0.032 * step(1.7, 1, y));
  const cut: Shape = (x, y, z) => Math.max(fall(x, y, z), 0.9 - 0.5 * (x - 0.25) + 0.045 * pleat01(count(x, y, z)) - y);
  return [
    { shape: sculpt.drapery(sdf.limb([[0.23, 2.07, 0], [0.39, 1.74, 0.03], [0.3, 1.67, 0.18]], [0.095, 0.092, 0.07], 0.05), (x, y, z) => (y * 0.9 + x * 0.35 + z * 0.6) / 0.075 + 0.2 * Math.sin(x * 11), () => 0.013), k: 0.07 },
    { shape: sculpt.drapery(cut, count, () => 0.019), k: 0.012 },
  ];
}
const pleat01 = (u: number) => Math.abs(u - Math.round(u)) * 2;

function head(kit: Kit): SculptPart[] {
  const { sdf, sculpt } = kit;
  // Haar: gescheitelt, in Wellen zurückgekämmt, Knoten auf dem Scheitel
  return [...headParts(kit), neck(kit, [0.012, -0.33, -0.05]),
    ...[-1, 1].map((s): SculptPart => ({ shape: sculpt.drapery(sdf.limb([[s * 0.008, 0.125, 0.07], [s * 0.055, 0.1, 0.071], [s * 0.092, 0.042, 0.036], [s * 0.095, -0.012, -0.02], [s * 0.06, -0.035, -0.08]], [0.022, 0.026, 0.028, 0.027, 0.03], 0.02), (x, y, z) => (Math.hypot(Math.abs(x) - 0.03, y - 0.02) + z * 0.35) / 0.024, () => 0.0055), k: 0.005 })),
    { shape: sculpt.drapery(sdf.egg([0, 0.05, -0.032], [0.1, 0.112, 0.108]), (x, y, z) => Math.atan2(x, y - 0.1 - z * 0.2) * 3.4, () => 0.007), k: 0.006 },
    { shape: sculpt.drapery(sdf.egg([0, 0.182, -0.05], [0.06, 0.05, 0.058]), (x, y, z) => Math.atan2(z + 0.05, x) * 1.1 + (y - 0.18) / 0.036, () => 0.009), k: 0.01 },
    { shape: sdf.limb([[-0.03, 0.137, -0.012], [0.03, 0.137, -0.012], [0.05, 0.137, -0.05], [0.03, 0.137, -0.088], [-0.03, 0.137, -0.088], [-0.05, 0.137, -0.05], [-0.03, 0.137, -0.012]], [0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01], 0.01), k: 0.004 },
  ];
}

/** Die Göttin aus Einzelstücken: Gewand grob, Kopf, Arme und Füße fein. */
export function figure(kit: Kit, base: number): BufferGeometry {
  const { sdf, sculpt } = kit, hand: V3 = [HINGE[0] + 0.016, HINGE[1] - 0.075, HINGE[2] - 0.03], elbow: V3 = [-0.4, 2.17, 0.1];
  const robe = sculpt.mesh(sculpt.join([...mantle(kit, base), ...dress(kit, base).map((p, i) => ({ ...p, k: i === 0 ? 0.012 : p.k })), ...gather(kit)]), {
    min: [-0.66, base - 0.04, -0.46], max: [0.62, 2.3, 0.5], triangles: 16500, weight: (_x, _y, z) => (z < -0.15 ? 0.4 : 1),
  });
  const arm = sculpt.mesh(sculpt.join([
    { shape: sdf.limb([[-0.22, 2.09, 0], [-0.32, 2.125, 0.05], elbow], [0.07, 0.06, 0.049], 0.03) },
    { shape: sdf.limb([elbow, [(elbow[0] + hand[0]) / 2 - 0.014, (elbow[1] + hand[1]) / 2, (elbow[2] + hand[2]) / 2], hand], [0.047, 0.043, 0.025], 0.02), k: 0.02 },
  ]), { min: [-0.56, 1.98, -0.1], max: [-0.12, 2.6, 0.3], cell: 0.012, triangles: 500 });
  const palm = { min: [-0.14, -0.2, -0.09] as V3, max: [0.14, 0.09, 0.11] as V3, triangles: 850 };
  const string = (points: V3[]) => kit.tube(points, 0.0085, { bend: 0.2, radial: 6 });
  return kit.merge(robe, arm,
    piece(kit, head(kit), { min: [-0.16, -0.36, -0.19], max: [0.16, 0.26, 0.18], triangles: 4300, weight: (_x, y, z) => (z > 0.05 && y > -0.13 && y < 0.06 ? 5 : 1) }, HEAD, [-4, -52, 0]),
    piece(kit, handParts(kit, 1, 0.75), palm, hand, [180, -70, 0]), piece(kit, handParts(kit, 1, 0.5), palm, [0.338, 1.69, 0.228], [-90, 0, -96]),
    ...[[-0.11, 0.23, -12], [0.1, 0.17, 14]].map(([x, z, yaw]) => piece(kit, footParts(kit), { min: [-0.09, -0.03, -0.09], max: [0.09, 0.2, 0.24], triangles: 420, cell: 0.008 }, [x!, base, z!], [0, yaw!, 0])),
    string([[0.012, 1.7, 0.172], [0.035, 1.62, 0.205], [0.03, 1.5, 0.232]]), string([[0.004, 1.7, 0.172], [-0.015, 1.64, 0.2], [-0.024, 1.56, 0.218]]));
}
