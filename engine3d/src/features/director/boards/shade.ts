// Schatten der Stücke auf der Unterlage (FA-E-62), aus ihrem Umriss gerechnet, ohne Schattenkarte: Er flimmert nicht und wird mit der
// Höhe größer und blasser. Auf Papier trifft er auch Streifen, die tiefer liegen, samt ihrer Schrift.
import { Vector4 } from "three/webgpu";
import { float, length, min, mix, smoothstep, uniformArray, vec2, type vec4 } from "three/tsl";
import type { F } from "../../../materials/surface.ts";
import type { BoardLook } from "../../../world/boardSchema.ts";
import { TOP, type Pose } from "./motion.ts";

type Four = ReturnType<typeof vec4>; export type Two = ReturnType<typeof vec2>;
/** Die Schatten der Lampe fallen nach rechts vorn, so weit je Meter Höhe */
const CAST = [0.55, 0.75] as const;
/** `soft`: weicher Rand, dazu je Meter Höhe. `dark`: Tiefe des Schattens, `fade`: So schnell wird er mit der Höhe blasser. `body`: So hoch über der Unterlage wirft ein liegendes Stück. */
type Kind = { soft: readonly [number, number]; dark: number; fade: number; body: number };
const KINDS: Record<NonNullable<BoardLook["material"]>, Kind> = {
  messing: { soft: [0.004, 0.34], dark: 0.94, fade: 20, body: 0.0125 },
  papier: { soft: [0.0025, 0.5], dark: 0.62, fade: 14, body: 0.002 },
};

/** 1, wo ein Stück in der Höhe `top` (über seiner Auflage) höher liegt als ein Ort in der Höhe `level` über der Unterkante. Sich selbst trifft es nie. */
export const above = (top: F, level: F): F => smoothstep(0.002, 0.008, top.add(TOP).sub(level)) as F;

export function createShade({ pieces, material = "messing" }: Pick<BoardLook, "pieces" | "material">) {
  const { soft, dark, fade, body } = KINDS[material], blobs = Object.entries(pieces).flatMap(([id, { outline }]) => outline.map(([a, b, c, d, r]) => ({ id, from: [a, b] as const, to: [c, d] as const, r })));
  const lines = uniformArray(blobs.map(() => new Vector4())), sizes = uniformArray(blobs.map(() => new Vector4()));
  return {
    /** Licht, das ankommt, 1 ohne Stück darüber. Zwei Teile: der Schatten der Lampe und das Dunkel ringsum, wo das Stück aufliegt. `level`: Höhe des Orts, wenn er selbst auf einem Stück liegt. */
    light(p: Two, level?: F): F {
      let cast: F = float(1), touch: F = float(1);
      blobs.forEach((_, i) => {
        const line = lines.element(i) as unknown as Four, size = sizes.element(i) as unknown as Four, ab = line.zw.sub(line.xy);
        const off = (at: Two) => { const pa = p.sub(at), k = pa.dot(ab).div(ab.dot(ab).max(1e-9)).clamp(0, 1); return length(pa.sub(ab.mul(k))).sub(size.x); };
        const shift = size.w.mul(vec2(...CAST)) as unknown as Two, deep = (level ? size.z.mul(above(size.w.sub(body) as F, level)) : size.z) as F;
        cast = min(cast, mix(float(1).sub(deep), 1, smoothstep(size.y.mul(-0.8), size.y, off(line.xy.add(shift) as unknown as Two)))) as F;
        touch = min(touch, mix(float(1).sub(deep.mul(0.75)), 1, smoothstep(-0.002, size.y.mul(1.2).add(0.004), off(line.xy as unknown as Two)))) as F;
      });
      return cast.mul(touch) as F;
    },
    /** `here`: Stücke, die auf dem Tisch liegen */
    update(poses: ReadonlyMap<string, Pose>, here: ReadonlySet<string>) {
      blobs.forEach(({ id, from, to, r }, i) => {
        const { x, z, y, angle } = poses.get(id)!, [c, s] = [Math.cos(angle), Math.sin(angle)];
        // Im Uhrzeigersinn von oben, y des Umrisses zeigt nach -z
        const put = ([u, v]: readonly [number, number]) => [x + u * c + v * s, z + u * s - v * c] as const;
        (lines.array![i] as Vector4).set(...put(from), ...put(to));
        (sizes.array![i] as Vector4).set(r + y * 0.1, soft[0] + y * soft[1], !here.has(id) ? 0 : dark / (1 + y * fade), body + y);
      });
    },
  };
}
