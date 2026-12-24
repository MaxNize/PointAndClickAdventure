// Was der Putto hält: Lupe mit Glas in der Linken, das winzige Klemmbrett unter dem rechten Arm. Dazu beide Hände.
import { Euler, Matrix4, Vector3, type BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { sculpt, type Lump } from "./still.ts";

const RAD = Math.PI / 180;
const frame = (at: V3, rotate: V3) => new Matrix4().makeRotationFromEuler(new Euler(...(rotate.map((v) => v * RAD) as [number, number, number]))).setPosition(...at);
const via = (m: Matrix4) => (x: number, y: number, z: number): V3 => new Vector3(x, y, z).applyMatrix4(m).toArray();

/** Griff der Lupe entlang +Y, Ursprung in der Faust, Glas senkrecht zu +Z. */
export const LENS = { at: [0.2135, 0.4765, 0.098] as V3, rotate: [4, 16, -20] as V3, radius: 0.051, height: 0.127 };
/** Klemmbrett, Mitte des Bretts. Die Schrift zeigt nach hinten zur Halle. */
export const BOARD = { at: [-0.139, 0.272, -0.052] as V3, rotate: [-6, 196, 9] as V3, size: [0.104, 0.142, 0.008] as V3 };

export function lens(kit: Kit): { brass: BufferGeometry[]; glass: BufferGeometry[] } {
  const { radius: r, height: h } = LENS, upright = (g: BufferGeometry, y: number) => kit.place(g, { at: [0, y, 0], rotate: [90, 0, 0] });
  const ring = upright(kit.lathe([[r - 0.004, -0.0065], [r + 0.0045, -0.0065], [r + 0.0085, 0], [r + 0.0045, 0.0065], [r - 0.004, 0.0065]], { segments: 32, bevel: 0 }), h);
  const grip = kit.lathe([[0, -0.034], [0.0058, -0.034], [0.0082, -0.028], [0.0066, -0.018], [0.0064, 0.02], [0.0085, 0.026], [0.0085, 0.031], [0.0052, 0.036], [0.0052, h - r - 0.003], [0, h - r - 0.003]], { segments: 12, bevel: 0 });
  const glass = upright(kit.lathe([[0, -0.0052], [r * 0.6, -0.0034], [r - 0.003, 0], [r * 0.6, 0.0034], [0, 0.0052]], { segments: 24, bevel: 0 }), h);
  return { brass: [ring, grip], glass: [glass] };
}

export function board(kit: Kit): { copper: BufferGeometry[]; gold: BufferGeometry[]; paper: BufferGeometry[] } {
  const [w, h, t] = BOARD.size, put = (g: BufferGeometry, x: number, y: number, z: number, turn = 0) => kit.place(kit.place(g, { at: [x, y, z], rotate: [0, 0, turn] }), { at: BOARD.at, rotate: BOARD.rotate });
  const line = (width: number, x: number, y: number, turn = 0) => put(kit.bevelBox(width, 0.0042, 0.002, { bevel: 0 }), x, y, t / 2 + 0.0035, turn);
  return {
    // Kästchen mit Haken, dahinter die Zeile: drei geprüft, der letzte Punkt ist offen
    copper: [put(kit.bevelBox(w, h, t, { bevel: 0.002, rim: 0, segments: 1 }), 0, 0, 0), ...[0.024, 0.001, -0.022].flatMap((y, i) => [line(0.05 - i * 0.006, 0.008 - i * 0.003, y), line(0.009, -0.0335, y - 0.001, -45), line(0.015, -0.0265, y + 0.0012, 50)]), line(0.032, -0.001, -0.045)],
    gold: [put(kit.bevelBox(0.05, 0.016, 0.009, { bevel: 0.002, rim: 0, segments: 1 }), 0, h / 2 - 0.009, t / 2 + 0.003), put(kit.tube([[-0.013, 0, 0], [-0.011, 0.015, 0], [0.011, 0.015, 0], [0.013, 0, 0]], 0.0024, { bend: 0.006, bendSegments: 2, radial: 6 }), 0, h / 2 - 0.004, t / 2 + 0.003)],
    paper: [put(kit.bevelBox(w - 0.016, h - 0.022, 0.003, { bevel: 0.0008, rim: 0, segments: 1 }), 0, -0.004, t / 2 + 0.0012)],
  };
}

const FINE = { cell: 0.0036, tolerance: 0.0008, min: 0.0046, max: 0.012 };
/** Linke Faust um den Griff: Finger im Bogen, Daumen darüber. */
export function lensHand(kit: Kit, wrist: V3): BufferGeometry {
  const { sdf } = kit, p = via(frame(LENS.at, LENS.rotate)), lumps: Lump[] = [
    { shape: sdf.capsule(wrist, p(0.004, -0.002, -0.011), 0.017, 0.016) },
    { shape: sdf.capsule(p(0.006, -0.012, -0.012), p(0.004, 0.012, -0.012), 0.0135, 0.013), k: 0.012 },
  ];
  for (let i = 0; i < 4; i++) {
    const y = -0.018 + i * 0.0116, r = 0.0067 - Math.abs(i - 1.6) * 0.0005, ring = (a: number, d = 0.0135) => p(Math.cos(a * RAD) * d, y + (a > 90 ? 0.001 : 0), Math.sin(a * RAD) * d);
    lumps.push({ shape: sdf.limb([ring(-50, 0.016), ring(10, 0.0165), ring(75, 0.0155), ring(140, 0.014)], [r * 1.12, r * 1.08, r, r * 0.9], 0.002), k: 0.003 });
  }
  lumps.push({ shape: sdf.limb([p(-0.006, -0.008, -0.017), p(-0.0155, 0.008, -0.004), p(-0.011, 0.02, 0.009)], [0.0088, 0.0078, 0.0068], 0.004), k: 0.005 });
  return sculpt(kit, LENS.at, lumps, FINE);
}

/** Rechte Hand trägt das Brett von unten, die Finger liegen hinten auf dem Papier. */
export function boardHand(kit: Kit, wrist: V3): BufferGeometry {
  const { sdf } = kit, [, h, t] = BOARD.size, p = via(frame(BOARD.at, BOARD.rotate)), low = -h / 2, mid = 0.006, lumps: Lump[] = [
    { shape: sdf.capsule(wrist, p(mid, low + 0.022, -t / 2 - 0.018), 0.0175, 0.016) },
    { shape: sdf.capsule(p(mid - 0.013, low + 0.008, -t / 2 - 0.013), p(mid + 0.013, low + 0.008, -t / 2 - 0.013), 0.0125), k: 0.012 },
  ];
  for (let i = 0; i < 4; i++) {
    const x = mid - 0.0195 + i * 0.013, r = 0.0067 - Math.abs(i - 1.4) * 0.0005, up = 0.021 - Math.abs(i - 1.3) * 0.0035;
    lumps.push({ shape: sdf.limb([p(x, low + 0.001, -t / 2 - 0.01), p(x, low - 0.0075, 0), p(x, low + 0.003, t / 2 + 0.0088), p(x, low + up, t / 2 + 0.0088)], [r * 1.1, r * 1.05, r, r * 0.92], 0.002), k: 0.003 });
  }
  lumps.push({ shape: sdf.limb([p(mid - 0.02, low + 0.014, -t / 2 - 0.016), p(mid - 0.031, low + 0.03, -t / 2 - 0.009), p(mid - 0.03, low + 0.045, -t / 2 - 0.007)], [0.0088, 0.0078, 0.0068], 0.004), k: 0.005 });
  return sculpt(kit, p(mid, low, 0), lumps, FINE);
}
