// Grundhaltung, aus der jeder Clip außer `walk` kommt und in die er zurückkehrt: aufrecht, Kinn etwas gehoben, Gewicht auf
// dem linken Bein, die rechte Fußspitze ist vorn und nach außen gedreht. Dazu Füße, die über Ferse oder Ballen abrollen.
import type { Poser } from "../kit/clip.ts";
import type { V3 } from "../kit/solid.ts";
import { HANG } from "./grips.ts";
import { MEASURES, SIDES } from "./measures.ts";
import { BALL, HEEL } from "./shoes.ts";

const RAD = Math.PI / 180;
/** Platz der Füße im Stand: x, z, Drehung nach außen. */
export const FEET = { l: { x: -0.043, z: -0.008, yaw: 12 }, r: { x: 0.049, z: 0.032, yaw: 17 } } as const;

/** Setzt einen Fuß. `pitch` über null hebt die Ferse (steht auf dem Ballen), unter null die Spitze (steht auf dem Absatz). */
export function foot(p: Poser, side: "l" | "r", pitch = 0, { x = 0, z = 0, lift = 0, yaw = 0, knee = 0 } = {}): void {
  const f = FEET[side], s = side === "l" ? -1 : 1, ankle = MEASURES.ankle, [pz, py] = pitch > 0 ? [BALL, MEASURES.toeHeight] : [-HEEL, 0], c = Math.cos(pitch * RAD), n = Math.sin(pitch * RAD), dy = ankle - py, dz = -pz;
  const forward = pz + dy * n + dz * c, up = py + dy * c - dz * n, turn = (f.yaw + yaw) * s * RAD;
  p.foot(side, { at: [f.x + x + Math.sin(turn) * forward, up + lift, f.z + z + Math.cos(turn) * forward], pitch, toe: Math.max(0, pitch), yaw: f.yaw + yaw, knee });
}

export type Stand = { x?: number; y?: number; z?: number; /** Atem −1 bis 1. */ breath?: number; /** Seitliche Hüfte lösen, 0 bis 1. */ loose?: number; /** Füße selbst setzen. */ feet?: boolean };
export function stand(p: Poser, { x = 0, y = 0, z = 0, breath = 0, loose = 1, feet = true }: Stand = {}): void {
  p.move("hips", -0.007 * loose + x, -0.006 + y, 0.004 + z);
  p.turn("hips", 0, 5 * loose, -1.8 * loose);
  p.turn("spine", -1.5 - breath * 0.4, -2.5 * loose, 2 * loose);
  p.turn("chest", -1.5 - breath * 1.3, -2.5 * loose, 1.2 * loose);
  p.turn("neck", 3.5, 0, -0.6 * loose);
  p.turn("head", -3 + breath * 0.4, 0, -1 * loose);
  for (const [side, s] of SIDES) { if (feet) foot(p, side); p.turn(`shoulder_${side}`, 0, 0, s * (0.8 + breath * 1.4)); }
  // Linker Arm trägt das Brett leicht vor der Hüfte, der rechte hängt locker mit gestrecktem Finger
  p.turn("upperarm_l", -2, 0, -3 - breath * 0.3); p.turn("forearm_l", -8 + breath, 0, 0); p.turn("hand_l", 5, 0, 1); p.turn("prop_l", ...HANG);
  p.turn("upperarm_r", 3, 0, 4 + breath * 0.3); p.turn("forearm_r", -7 + breath, -4, 0); p.turn("hand_r", -5, 0, -2);
}
/** Sprechen: der Kiefer folgt Silben, `s` sind Zeitpunkte offener Vokale. */
export const vowels = (t: number, list: readonly (readonly [number, number])[]): number => list.reduce((sum, [at, open]) => Math.max(sum, open * Math.exp(-(((t - at) / 0.065) ** 2))), 0);
export const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
