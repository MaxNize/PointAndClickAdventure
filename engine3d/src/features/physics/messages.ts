// Was Spiel und Rechenfaden einander schicken. Lagen gehen als flache Zahlenreihe hin und her, je Körper sieben Werte
// (Ort, Drehung) und beim Spender die Größe.
import type { V3 } from "../effects/ballistics.ts";

export type Bodies = "dispenser" | "chain";
export type ToWorker =
  | { do: "dispenser"; gears: Float32Array; tray: Float32Array }
  | { do: "chain"; links: Float32Array; hook: Float32Array }
  | { do: "turn"; angle: number } | { do: "release" } | { do: "deliver" } | { do: "jolt"; speed: number }
  | { do: "push"; v: V3; rattle: number }
  | { do: "step"; dt: number };
/** Antwort auf jedes `step`: nur, was sich bewegt hat. Ohne beides ruht alles. */
export type FromWorker = { dispenser?: Float32Array; chain?: Float32Array };

export type Pose = { p: V3; q: [number, number, number, number]; scale: number };
const SIZE = 8;
export function pack(poses: readonly Pose[]): Float32Array {
  const out = new Float32Array(poses.length * SIZE);
  poses.forEach(({ p, q, scale }, i) => out.set([...p, ...q, scale], i * SIZE));
  return out;
}
export const unpack = (data: Float32Array): Pose[] => Array.from({ length: data.length / SIZE }, (_, i) => {
  const [x, y, z, a, b, c, d, scale] = data.subarray(i * SIZE, (i + 1) * SIZE) as unknown as number[];
  return { p: [x!, y!, z!], q: [a!, b!, c!, d!], scale: scale! };
});
