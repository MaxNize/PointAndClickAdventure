// Kopf des Putto mit Locken. Eigene Achsen: Mitte des Schädels im Ursprung, Blick nach +Z. Lage auf dem Hals: HEAD.
import { Vector3, type BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { sculpt, type Lump } from "./still.ts";

/** Neugierig zur Lupe gedreht, das Kinn ein wenig vor. */
export const HEAD = { at: [0.02, 0.531, 0.05] as V3, rotate: [2, 27, -9] as V3 };
const SKULL: V3 = [0.079, 0.083, 0.087], BACK: V3 = [0, 0.008, -0.006];

function face({ sdf }: Kit): Lump[] {
  const both = (f: (s: 1 | -1) => Lump[]) => [...f(1), ...f(-1)];
  // Lid als Bogen auf dem Augapfel, Augenwinkel spitz
  const lidArc = (s: 1 | -1, y: number, high: number, r: number): Lump => {
    const points = [-1, -0.6, 0, 0.6, 1].map((q): V3 => { const x = q * 0.0172, up = high * (1 - q * q) ** 0.8; return [s * (0.0305 + x), y + up, 0.0625 + Math.sqrt(Math.max(1e-6, 0.0182 ** 2 - x * x * 0.8 - up * up))]; });
    return { shape: sdf.limb(points, [0.4, 0.85, 1, 0.85, 0.4].map((q) => q * r), 0.002), k: 0.002 };
  };
  return [
    { shape: sdf.egg(BACK, SKULL) },
    { shape: sdf.egg([0, 0.03, 0.03], [0.058, 0.044, 0.054]), k: 0.02 }, // hohe runde Stirn
    { shape: sdf.egg([0, -0.036, 0.028], [0.06, 0.044, 0.05]), k: 0.03 },
    // Pausbacken
    ...both((s) => [{ shape: sdf.egg([s * 0.038, -0.038, 0.047], [0.034, 0.03, 0.031]), k: 0.012 }]),
    { shape: sdf.ball([0, -0.0725, 0.06], 0.0145), k: 0.012 },
    // Doppelkinn
    { shape: sdf.limb([[-0.04, -0.07, 0.026], [0, -0.087, 0.044], [0.04, -0.07, 0.026]], [0.0135, 0.0155, 0.0135], 0.01), k: 0.006 },
    // Große Kinderaugen, tief im Gesicht. Das linke kneift er zu, mit dem anderen prüft er
    ...both((s) => [{ shape: sdf.egg([s * 0.031, -0.0065, 0.084], [0.021, 0.0155, 0.0125]), k: 0.012, cut: true }]),
    ...both((s) => { const squint = s > 0 ? 1 : 0, lid = -0.0075; return [
      { shape: sdf.ball([s * 0.0305, lid, 0.0625], 0.0168), k: 0.002 },
      ...(squint ? [] : [{ shape: sdf.ball([s * 0.0285, lid + 0.0005, 0.0815], 0.0036), k: 0.0015, cut: true }]),
      lidArc(s, lid + 0.0005, 0.0128 - squint * 0.0085, 0.0046), lidArc(s, lid - 0.0005, -0.0112 + squint * 0.0066, 0.0031),
      // Brauen: links gesenkt, rechts hochgezogen
      { shape: sdf.limb([[s * 0.012, 0.0135 + (1 - squint) * 0.008, 0.0835], [s * 0.032, 0.0175 + (1 - squint) * 0.0135, 0.0805], [s * 0.052, 0.0085 + (1 - squint) * 0.0105, 0.0645]], [0.0025, 0.0036, 0.002], 0.005), k: 0.009 },
    ]; }),
    // Stupsnase
    { shape: sdf.limb([[0, 0, 0.0795], [0, -0.0205, 0.0905]], [0.0055, 0.0092], 0.006), k: 0.012 },
    ...both((s) => [{ shape: sdf.ball([s * 0.0074, -0.0235, 0.0855], 0.0056), k: 0.004 }]),
    // Gespitzter Mund
    { shape: sdf.egg([0, -0.0485, 0.082], [0.0115, 0.0095, 0.0075]), k: 0.01 },
    { shape: sdf.limb([[-0.0092, -0.0465, 0.0862], [0, -0.0438, 0.0918], [0.0092, -0.0465, 0.0862]], [0.0022, 0.0038, 0.0022], 0.003), k: 0.003 },
    { shape: sdf.egg([0, -0.0538, 0.0895], [0.0072, 0.004, 0.0048]), k: 0.003 },
    { shape: sdf.limb([[-0.0098, -0.0492, 0.0885], [0, -0.0488, 0.0955], [0.0098, -0.0492, 0.0885]], [0.0012, 0.0017, 0.0012], 0.001), k: 0.002, cut: true },
    ...both((s) => [
      { shape: sdf.egg([s * 0.08, -0.014, -0.004], [0.0085, 0.021, 0.0145], [0, s * 22, 0]), k: 0.006 },
      { shape: sdf.egg([s * 0.088, -0.011, 0.001], [0.0045, 0.0125, 0.0075], [0, s * 22, 0]), k: 0.004, cut: true },
    ]),
  ];
}

/** Schneckenlocken rund um den Schädel, vorn eine Stirnlocke. Das Gesicht und der Nacken bleiben frei. */
function curls(kit: Kit): Lump[] {
  const { sdf } = kit, random = kit.rng("locken"), out: Lump[] = [], n = 58, gaze = new Vector3(0, -0.34, 0.94).normalize();
  const add = (dir: Vector3, size: number, spin: number, turn: 1 | -1) => {
    const scale = 1 / Math.hypot(dir.x / SKULL[0], dir.y / SKULL[1], dir.z / SKULL[2]), foot = dir.clone().multiplyScalar(scale);
    const normal = new Vector3(foot.x / SKULL[0] ** 2, foot.y / SKULL[1] ** 2, foot.z / SKULL[2] ** 2).normalize(), u = new Vector3().crossVectors(Math.abs(normal.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0), normal).normalize(), v = new Vector3().crossVectors(normal, u);
    const steps = 7, points = Array.from({ length: steps }, (_, i): V3 => {
      const t = i / (steps - 1), a = spin + turn * t * Math.PI * 2 * 1.15, r = size * (1 - t * 0.86), high = 0.002 + t * 0.015;
      return [BACK[0] + foot.x + u.x * Math.cos(a) * r + v.x * Math.sin(a) * r + normal.x * high, BACK[1] + foot.y + u.y * Math.cos(a) * r + v.y * Math.sin(a) * r + normal.y * high, BACK[2] + foot.z + u.z * Math.cos(a) * r + v.z * Math.sin(a) * r + normal.z * high];
    });
    out.push({ shape: sdf.limb(points, points.map((_, i) => 0.0102 - (i / (steps - 1)) * 0.0022), 0.0015), k: 0.0025 });
  };
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2, a = i * Math.PI * (3 - Math.sqrt(5)), r = Math.sqrt(1 - y * y), dir = new Vector3(Math.sin(a) * r, y, Math.cos(a) * r), size = 0.0205 + random() * 0.0045, spin = random() * 6.28, turn = random() < 0.5 ? 1 : -1;
    if (dir.angleTo(gaze) < 1.12 || dir.y < -0.62 || (dir.y < -0.1 && dir.z > 0.1)) continue;
    add(dir, size, spin, turn);
  }
  add(new Vector3(0.12, 0.62, 0.78).normalize(), 0.0235, 2.4, 1);
  return out;
}

export function puttoHead(kit: Kit): BufferGeometry {
  return kit.place(sculpt(kit, [0, 0, 0], [...face(kit), ...curls(kit)], { cell: 0.0044, tolerance: 0.001, min: 0.0036, max: 0.017, scale: (x, y, z) => (z > 0.055 && y < 0.03 && y > -0.06 && Math.abs(x) < 0.055 ? 0.7 : z > 0.03 && y < 0.03 ? 1.2 : 1.5) }), HEAD);
}
