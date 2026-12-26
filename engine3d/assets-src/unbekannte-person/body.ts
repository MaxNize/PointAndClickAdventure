// Haut: Gesicht mit ruhigen Normalen, Hände in der Form von Vitas neuen, auf den Gelenken dieser Figur.
import { Matrix4 } from "three";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { shapeHands } from "../kit/figur/hand.ts";
import { smooth, v3 } from "../kit/figur/shape.ts";
import { settled } from "./hair.ts";

/** Die Form bleibt die der Lieferung. Die Normalen folgen überwiegend einer glatten Kugel, dunkel zeichnen Nase und Mund so keine Züge. */
export function calmFace(part: SourcePart): SourcePart {
  const normal = part.normal.slice(), position = part.position.slice(), n = v3(0, 0, 0), ball = v3(0, 0, 0);
  for (let i = 0; i < normal.length; i += 3) {
    const [x, y, z] = [part.position[i]!, part.position[i + 1]!, part.position[i + 2]!], share = 0.95 * smooth(0.02, 0.06, z) * smooth(1.362, 1.392, y) * smooth(1.6, 1.55, y);
    ball.set(x / 0.0125, (y - 1.487) / 0.017, (z + 0.012) / 0.0125).normalize();
    n.fromArray(normal, i).lerp(ball, share).normalize().toArray(normal, i);
  }
  settled(position, normal);
  return { ...part, position, normal };
}
/** Die Hände sind um diesen Faktor größer als Vitas, die Gelenke liegen gleich. Etwas schlanker. */
const SIZE = 1.165, SLIM = 0.95;
export function hands(source: Source): SourcePart {
  const own = new Matrix4().makeScale(1 / (SIZE * SLIM), 1 / SIZE, 1 / SIZE), inverses = source.inverses.map((m, i) => (/^hand_[lr]$/.test(source.bones[i]!.name) ? own.clone().multiply(m) : m));
  return shapeHands({ ...source, inverses } as never, source.parts.get("haut")! as never) as SourcePart;
}
