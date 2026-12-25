// Gesicht: Die Form bleibt die der Lieferung. Die Normalen folgen überwiegend einer glatten Kugel, dunkel zeichnen Nase und Mund so
// keine Züge, das Profil bleibt.
import type { SourcePart } from "../kit/import/read.ts";
import { smooth, v3 } from "../kit/figur/shape.ts";

export function calmFace(part: SourcePart): SourcePart {
  const normal = part.normal.slice(), n = v3(0, 0, 0), ball = v3(0, 0, 0);
  for (let i = 0; i < normal.length; i += 3) {
    const [x, y, z] = [part.position[i]!, part.position[i + 1]!, part.position[i + 2]!], share = 0.95 * smooth(0.02, 0.06, z) * smooth(1.488, 1.52, y) * smooth(1.72, 1.67, y);
    ball.set(x / 0.0125, (y - 1.612) / 0.017, (z + 0.012) / 0.0125).normalize();
    n.fromArray(normal, i).lerp(ball, share).normalize().toArray(normal, i);
  }
  return { ...part, normal };
}
