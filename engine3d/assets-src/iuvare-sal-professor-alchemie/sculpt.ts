// Teile der Lieferung, die bleiben und nur feiner geformt werden: Gesicht mit ruhigen Normalen.
import { smooth, v3 } from "../kit/figur/shape.ts";
import type { SourcePart } from "../kit/import/read.ts";

/** Gesicht: Die Normalen folgen überwiegend einer glatten Kugel. Dunkel zeichnen Nase und Mund so keine Züge, das Profil bleibt. */
export function calmFace(part: SourcePart): SourcePart {
  const normal = part.normal.slice(), n = v3(0, 0, 0), ball = v3(0, 0, 0);
  for (let i = 0; i < normal.length; i += 3) {
    const [x, y, z] = [part.position[i]!, part.position[i + 1]!, part.position[i + 2]!], share = 0.95 * smooth(0.03, 0.065, z) * smooth(1.39, 1.415, y) * smooth(1.66, 1.61, y);
    ball.set(x / 0.0125, (y - 1.52) / 0.0168, (z + 0.005) / 0.012).normalize();
    n.fromArray(normal, i).lerp(ball, share).normalize().toArray(normal, i);
  }
  return { ...part, normal };
}
