// Plätze auf der Unterlage (FA-E-62), alle gleich: ins Leder gedrückt oder aufs Papier gezeichnet. Der unter der Hand wird heller, egal
// ob das Stück dorthin gehört.
import { Vector4 } from "three/webgpu";
import { abs, float, length, max, min, smoothstep, uniformArray, vec2, type vec4 } from "three/tsl";
import type { F } from "../../../materials/surface.ts";
import type { BoardLook } from "../../../world/boardSchema.ts";
import type { Slot } from "./layout.ts";
import type { Two } from "./shade.ts";

/** So weit (m) fällt der Schatten der Kante in einen Platz, von der Lampe weg */
const SUNK = [0.0024, 0.0034] as const;
type Four = ReturnType<typeof vec4>;

export function createSlots({ column, material }: Pick<BoardLook, "column" | "material">, count: number) {
  const slots = uniformArray(Array.from({ length: count }, () => new Vector4()));
  /** Abstand zum Rand eines Platzes, innen negativ */
  const edge = (s: Four, at: Two) => { const q = abs(at.sub(vec2(0, s.x))).sub(vec2(column.wide / 2 - 0.002, s.y.sub(0.0035))); return length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(0.002) as F; };
  /** Im Leder: dunkle Fuge ringsum, innen etwas tiefer. An der Kante zur Lampe liegt Schatten, die Wand gegenüber fängt ein wenig Licht. */
  const pressed = (p: Two, s: Four) => {
    const d = edge(s, p), lampward = edge(s, p.sub(vec2(...SUNK)) as unknown as Two), away = edge(s, p.add(vec2(...SUNK)) as unknown as Two);
    const seam = smoothstep(0.0024, 0.0008, abs(d)), inside = smoothstep(0.0008, -0.0012, d), shadow = smoothstep(-0.0022, 0.0012, lampward).mul(inside), lit = smoothstep(-0.0006, 0.0014, away).mul(smoothstep(0.0032, 0.0016, abs(d.sub(0.0008))));
    return [seam.mul(0.85).oneMinus(), shadow.mul(0.6).oneMinus(), lit.mul(1.2).add(1), inside.mul(s.z.mul(1.1).sub(0.42)).add(1)] as F[];
  };
  /** Auf Papier: eine feine Bleistiftlinie, innen kaum dunkler */
  const drawn = (p: Two, s: Four) => {
    const d = edge(s, p);
    return [smoothstep(0.0009, 0.0003, abs(d)).mul(0.45).oneMinus(), smoothstep(0.0006, -0.0006, d).mul(s.z.mul(0.4).sub(0.08)).add(1)] as F[];
  };
  const draw = material === "papier" ? drawn : pressed;
  return {
    marks(p: Two): F {
      let mark: F = float(1);
      for (let i = 0; i < count; i++) for (const part of draw(p, slots.element(i) as unknown as Four)) mark = mark.mul(part) as F;
      return mark;
    },
    update(at: readonly Slot[], target: string | undefined) { at.forEach((s, i) => (slots.array![i] as Vector4).set(s.z, s.long / 2, s.id === target ? 1 : 0, 0)); },
  };
}
