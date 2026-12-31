// Teile der Lieferung, die bleiben und nur feiner geformt werden: Gesicht mit ruhigen Normalen, Hände in der Form der neuen Figuren, Brille mit
// neuen Bügeln, die über das Ohr laufen und sich dahinter einhängen.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { shapeHands } from "../kit/figur/hand.ts";
import { keyed, smooth, v3, type FreshPart } from "../kit/figur/shape.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { joined, only } from "./body.ts";

/** Seine Hände sind so groß wie Vitas, die Maße passen */
export const hands = (source: Source): SourcePart => shapeHands(source, source.parts.get("haut")!);
const ballAt = (x: number, y: number, z: number, out: Vector3): Vector3 => out.set(x / 0.0125, (y - 1.345) / 0.0165, (z + 0.005) / 0.0115).normalize();
/** Die Wimpern unten steckten im Entwurf in der Haut, nur Splitter schauten heraus. Sie fallen weg wie die Lidfalte */
export const cleanLashes = (part: SourcePart, eyes: ReadonlySet<number>): SourcePart => only(part, (_x, y, _z, i) => y > 1.3305 || !eyes.has(part.joint[i * 4]!));
/** Gesicht: Die Normalen folgen überwiegend einer glatten Kugel. Dunkel zeichnen Nase und Mund so keine Züge, das Profil bleibt. */
export function calmFace(part: SourcePart): SourcePart {
  const normal = part.normal.slice(), n = v3(0, 0, 0), ball = v3(0, 0, 0);
  for (let i = 0; i < normal.length; i += 3) {
    const [x, y, z] = [part.position[i]!, part.position[i + 1]!, part.position[i + 2]!], share = 0.95 * smooth(0.025, 0.06, z) * smooth(1.226, 1.25, y) * smooth(1.47, 1.43, y);
    n.fromArray(normal, i).lerp(ballAt(x, y, z, ball), share).normalize().toArray(normal, i);
  }
  return { ...part, normal };
}

/** Bügel: Weg von vorn nach hinten. Er liegt an der Schläfe an, geht über das Ohr und hängt sich dahinter ein */
const EAR = [[0, 0.0838, 1.3455, 0.0795], [0.12, 0.0925, 1.3478, 0.0625], [0.3, 0.1034, 1.3528, 0.0425], [0.5, 0.1133, 1.3597, 0.0235], [0.68, 0.119, 1.3672, 0.0065], [0.78, 0.1213, 1.3695, -0.0045], [0.86, 0.1192, 1.363, -0.0142], [0.94, 0.1118, 1.3495, -0.02], [1, 0.1048, 1.3375, -0.0218]] as const;
const [earX, earY, earZ] = [1, 2, 3].map((k) => keyed(EAR.map((c) => [c[0], c[k]!] as const))) as [(t: number) => number, (t: number) => number, (t: number) => number];
/** Brille der Lieferung ohne ihre Bügel, die standen weit neben dem Kopf */
export function buildGlasses(old: SourcePart, head: number): FreshPart {
  const net = new Net("brillenrand", [old.color[0]!, old.color[1]!, old.color[2]!]);
  for (const s of [-1, 1]) {
    net.tube(34, 7, (t) => v3(s * earX(t), earY(t), earZ(t)), (t) => (t > 0.985 ? 0.0009 : 0.0012 + 0.0005 * smooth(0.82, 0.95, t)), { length: 0.13 });
    net.tube(3, 7, (t) => v3(s * 0.0838, 1.3427 + 0.0056 * t, 0.0795), () => 0.0016, { up: v3(0, 0, 1), length: 0.006 });
  }
  return joined("brillenrand", [only(old, (x, _, z) => z > 0.0765 && Math.abs(x) < 0.0868), net.part([], () => [[head, 1]])]);
}
