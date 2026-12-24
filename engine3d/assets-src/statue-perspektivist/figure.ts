// Der Perspektivist: Standbild eines Malers im Mantel nach Art der Alten, die rechte Schulter frei. Er blickt am
// gestreckten linken Arm entlang durch den Rahmen in den Saal. Maße in Metern, y ab Raumboden. Der Körper ist in
// eigenen Achsen beschrieben (vorn +Z) und steht um `YAW` zur Saalmitte gedreht.
import type { BufferGeometry } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import type { SculptPart } from "../kit/sculpt.ts";
import type { Shape } from "../kit/shapes.ts";
import { footParts, handParts, headParts, near, neck, piece } from "../kit/statue.ts";
import { GRIP } from "./frame.ts";

const YAW = 38, AT: V3 = [-0.13, 0, -0.02], RAD = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (v: number) => Math.min(1, Math.max(0, v)), step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Ort im Raum → Achsen des Körpers. */
const toBody = ([x, y, z]: V3): V3 => { const u = x - AT[0], w = z - AT[2], c = Math.cos(YAW * RAD), s = Math.sin(YAW * RAD); return [u * c - w * s, y, u * s + w * c]; };
const angle = (x: number, z: number, seed: number) => { const a = Math.atan2(x, z); return a / TAU + 0.013 * Math.sin(3 * a + seed) + 0.006 * Math.sin(5 * a + seed * 2.3); };

/** Nackter Oberkörper, von vorn rechts sichtbar. */
function torso({ sdf, sculpt }: Kit): SculptPart[] {
  return [
    { shape: sculpt.column([{ y: 1.3, x: 0.19, front: 0.13, back: 0.13 }, { y: 1.5, x: 0.17, front: 0.12, back: 0.12 }, { y: 1.75, x: 0.205, front: 0.135, back: 0.13 }, { y: 1.92, x: 0.215, front: 0.12, back: 0.13 }, { y: 2.03, x: 0.17, front: 0.085, back: 0.11 }, { y: 2.1, x: 0.08, front: 0.055, back: 0.075 }], 0.03) },
    ...[-1, 1].flatMap((s): SculptPart[] => [{ shape: sdf.egg([s * 0.085, 1.85, 0.085], [0.088, 0.066, 0.052], [0, 0, s * 14]), k: 0.035 }, { shape: sdf.egg([s * 0.205, 1.975, -0.005], [0.075, 0.08, 0.072]), k: 0.05 }, { shape: sdf.limb([[s * 0.02, 2.03, 0.072], [s * 0.16, 2.045, 0.03]], [0.013, 0.014], 0.01), k: 0.025 }]),
    // Bauchmuskeln, flach
    ...[1.7, 1.6].flatMap((y) => [-1, 1].map((s): SculptPart => ({ shape: sdf.egg([s * 0.042, y, 0.096], [0.038, 0.044, 0.026]), k: 0.022 }))),
  ];
}

/** Mantel: um die Hüfte geschlungen, der Bausch läuft von der rechten Hüfte über den Bauch zur linken Schulter. */
function toga({ sdf, sculpt }: Kit, base: number): SculptPart[] {
  const knee = near([-0.1, 0.98, 0.2], 0.21), skirt = sculpt.column([
    { y: base + 0.06, x: 0.265, front: 0.235, back: 0.24 }, { y: 0.8, x: 0.255, front: 0.215, back: 0.22 }, { y: 1.2, x: 0.245, front: 0.19, back: 0.2 }, { y: 1.46, x: 0.212, front: 0.16, back: 0.165 }, { y: 1.56, x: 0.195, front: 0.14, back: 0.145 },
  ], 0.012);
  // Falten ziehen vom rechten Fuß schräg hinauf zur linken Hüfte
  const pull: Shape = (x, y, z) => 19 * angle(x, z, 2.1) + 1.7 * (y - 0.4) * (0.6 + 0.4 * Math.cos(Math.atan2(x, z))) + 0.16 * Math.sin(y * 3.7 + x * 7);
  const hem: Shape = (x, y, z) => Math.max(skirt(x, y, z), base + 0.09 + 0.05 * x + 0.018 * Math.sin(angle(x, z, 2.1) * TAU * 8) - y);
  // Rücken und linke Schulter: eine zweite Lage, vorn schräg abgeschnitten
  const back = sculpt.column([{ y: 1.36, x: 0.255, front: 0.19, back: 0.2 }, { y: 1.7, x: 0.25, front: 0.175, back: 0.18 }, { y: 1.93, x: 0.262, front: 0.155, back: 0.17 }, { y: 2.05, x: 0.2, front: 0.115, back: 0.15 }, { y: 2.12, x: 0.12, front: 0.08, back: 0.11 }], 0.03);
  const edge: Shape = (x, y, z) => Math.max(back(x, y, z), z > -0.05 ? (0.055 + (1.98 - y) * 0.62 - x - 0.03) * 0.85 - 0.0 : -1);
  const sash: V3[] = [[-0.17, 1.52, -0.13], [-0.215, 1.49, 0.03], [-0.08, 1.52, 0.185], [0.05, 1.66, 0.19], [0.125, 1.84, 0.165], [0.17, 2.0, 0.085], [0.175, 2.065, -0.03]];
  // Bahn vom Arm: hängt über den linken Unterarm bis zum Knie
  const drop = sculpt.column([{ y: 0.78, x: 0.075, front: 0.15, back: 0.13, at: [0.335, 0.1], power: 2.6 }, { y: 1.3, x: 0.07, front: 0.13, back: 0.12, at: [0.325, 0.09], power: 2.6 }, { y: 1.75, x: 0.07, front: 0.11, back: 0.11, at: [0.3, 0.07] }, { y: 1.98, x: 0.075, front: 0.085, back: 0.09, at: [0.26, 0.04] }, { y: 2.07, x: 0.05, front: 0.05, back: 0.06, at: [0.24, 0.02] }], 0.03);
  const along: Shape = (_x, y, z) => (z - 0.1) / (0.036 + 0.022 * step(1.9, 1, y)) + 0.2 * Math.sin(y * 4);
  const tail: Shape = (x, y, z) => Math.max(drop(x, y, z), 0.86 + 0.42 * (z - 0.1) + 0.05 * Math.abs(along(x, y, z) - Math.round(along(x, y, z))) * 2 - y);
  return [
    { shape: sculpt.drapery(sculpt.join([{ shape: hem }, { shape: sdf.egg([-0.1, 0.98, 0.135], [0.082, 0.26, 0.098], [7, 0, 0]), k: 0.08 }]), pull, (x, y, z) => (0.018 + 0.026 * step(1.5, 0.6, y)) * (1 - 0.7 * knee(x, y, z))), k: 0.012 },
    { shape: sculpt.drapery(edge, (x, y, z) => (y * 0.85 - x * 0.75 + z * 0.35) / 0.088 + 0.35 * Math.sin(x * 7 + y * 4) + 0.2 * Math.sin(y * 13), () => 0.013), k: 0.012 },
    { shape: sculpt.drapery(sdf.limb(sash, [0.036, 0.05, 0.064, 0.066, 0.06, 0.054, 0.05], 0.04), (x, y, z) => { const a = Math.atan2(z - 0.13, y - 1.56 - (x + 0.05) * 1.5); return (a / TAU) * 6 + 0.5 * Math.sin((x + y) * 3.4); }, () => 0.016), k: 0.012 },
    { shape: sculpt.drapery(tail, along, (_, y) => 0.012 + 0.018 * step(2, 1.6, y)), k: 0.014 },
  ];
}

function head(kit: Kit): SculptPart[] {
  const { sdf, sculpt } = kit, curl: Shape = (x, y, z) => 1.4 * Math.sin(x * 27 + 1.3 * Math.sin(y * 25)) + 1.2 * Math.sin(y * 24 + z * 18) + z * 15;
  return [...headParts(kit, 1), neck(kit, [0.0, -0.33, -0.05], 0.06),
    // Kurzes, gelocktes Haar, vorn drei Strähnen; dazu ein gestutzter Bart
    { shape: sculpt.drapery(sdf.egg([0, 0.052, -0.026], [0.106, 0.118, 0.121]), curl, () => 0.008), k: 0.006 },
    ...[[-0.05, 0.118, 0.078], [0.005, 0.127, 0.088], [0.055, 0.112, 0.076]].map(([x, y, z], i): SculptPart => ({ shape: sdf.limb([[x!, y!, z! - 0.02], [x! - 0.012, y! - 0.022, z! + 0.012], [x! - 0.032 + i * 0.006, y! - 0.045, z! + 0.012]], [0.021, 0.018, 0.009], 0.01), k: 0.01 })),
    ...[-1, 1].flatMap((s): SculptPart[] => [{ shape: sdf.egg([s * 0.097, -0.004, -0.008], [0.01, 0.031, 0.018], [0, s * 12, 0]), k: 0.005 }, { shape: sculpt.drapery(sdf.limb([[s * 0.085, -0.04, 0.02], [s * 0.062, -0.098, 0.055], [s * 0.022, -0.132, 0.084]], [0.014, 0.02, 0.022], 0.015), curl, () => 0.006), k: 0.012 }]),
  ];
}

export function figure(kit: Kit, base: number): BufferGeometry {
  const { sdf, sculpt } = kit, grip = toBody(GRIP), hand: V3 = [grip[0] - 0.012, grip[1] - 0.055, grip[2] - 0.055], elbow: V3 = [0.31, 1.915, 0.21], rest: V3 = [-0.31, 1.37, 0.05];
  const cloth = sculpt.mesh(sculpt.join([...toga(kit, base), ...torso(kit)]), { min: [-0.44, base - 0.03, -0.32], max: [0.48, 2.2, 0.36], triangles: 12700, weight: (_x, _y, z) => (z < -0.1 ? 0.45 : 1) });
  const arm = sculpt.mesh(sculpt.join([
    { shape: sdf.limb([[0.215, 1.985, 0], [0.265, 1.955, 0.1], elbow], [0.074, 0.062, 0.05], 0.03) }, { shape: sdf.limb([elbow, [(elbow[0] + hand[0]) / 2, (elbow[1] + hand[1]) / 2 + 0.004, (elbow[2] + hand[2]) / 2], hand], [0.049, 0.045, 0.027], 0.02), k: 0.02 },
  ]), { min: [0.08, 1.8, -0.12], max: [0.5, 2.2, 0.56], cell: 0.012, triangles: 550 });
  // Rechter Arm hängt, die Hand fasst den Bausch an der Hüfte
  const idle = sculpt.mesh(sculpt.join([
    { shape: sdf.limb([[-0.215, 1.985, -0.005], [-0.262, 1.83, -0.03], [-0.29, 1.66, -0.035]], [0.074, 0.06, 0.05], 0.03) }, { shape: sdf.limb([[-0.29, 1.66, -0.035], [-0.305, 1.52, 0.01], rest], [0.049, 0.045, 0.028], 0.02), k: 0.02 },
  ]), { min: [-0.4, 1.28, -0.16], max: [-0.08, 2.1, 0.12], cell: 0.012, triangles: 600 });
  const palm = { min: [-0.14, -0.2, -0.09] as V3, max: [0.14, 0.09, 0.11] as V3, triangles: 850 };
  const foot = (x: number, z: number, yaw: number) => piece(kit, footParts(kit), { min: [-0.09, -0.03, -0.09], max: [0.09, 0.2, 0.24], triangles: 420, cell: 0.008 }, [x, base, z], [0, yaw, 0]);
  const all = kit.merge(cloth, arm, idle,
    piece(kit, head(kit), { min: [-0.16, -0.36, -0.19], max: [0.16, 0.22, 0.18], triangles: 3900, weight: (_x, y, z) => (z > 0.05 && y > -0.13 && y < 0.06 ? 5 : 1) }, [0.012, 2.352, 0.032], [2, 26, 0]),
    piece(kit, handParts(kit, 1, 0.8), palm, hand, [180, 20, 0]), piece(kit, handParts(kit, -1, 0.55), palm, rest, [-6, 0, -4]),
    foot(-0.12, 0.13, -14), foot(0.12, 0.05, 16),
    // Beine unter dem Saum
    kit.tube([[-0.11, base + 0.1, 0.12], [-0.11, base + 0.3, 0.1]], 0.05, { radial: 10 }), kit.tube([[0.11, base + 0.1, 0.05], [0.11, base + 0.3, 0.03]], 0.05, { radial: 10 }));
  return kit.place(all, { rotate: [0, YAW, 0], at: AT });
}
