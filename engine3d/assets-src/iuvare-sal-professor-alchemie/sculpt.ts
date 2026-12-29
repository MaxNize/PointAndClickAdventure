// Teile der Lieferung, die bleiben und nur feiner geformt werden: Gesicht mit ruhigen Normalen, Hände in der Form der neuen Figuren, dazu die
// Unterarme, die der hochgekrempelte Ärmel freigibt.
import { Matrix4 } from "three";
import { shapeHands } from "../kit/figur/hand.ts";
import { Net } from "../kit/figur/mesh.ts";
import { keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { joined, only, TAU } from "./cloth.ts";
import { armsOf, round } from "./sleeves.ts";

/** Seine Hände sind größer als Vitas */
const HAND = 1.22;
export function wholeHands(source: Source): SourcePart {
  const own = new Matrix4().makeScale(1 / HAND, 1 / HAND, 1 / HAND), inverses = source.inverses.map((m, i) => (/^hand_[lr]$/.test(source.bones[i]!.name) ? own.clone().multiply(m) : m));
  return shapeHands({ ...source, inverses }, source.parts.get("haut")!);
}
/** Von der Hand in der Tasche bleibt nur, was man sieht: Unter dem Rand endet sie, die Finger stecken im Tuch */
export function hands(source: Source): SourcePart {
  const both = wholeHands(source), wrist = source.bones.find((b) => b.name === "hand_l")!.getWorldPosition(v3(0, 0, 0)).y;
  return only(both, (x, y) => x > 0 || y > wrist - SEEN);
}
/** So viel der Taschenhand bleibt unter dem Handgelenk */
export const SEEN = 0.045;
/** Unterarm vom Umschlag bis ins Handgelenk: außen ein Hauch Muskel, zum Gelenk schmal und flach */
export function buildForearms(source: Source, paint: RGB): FreshPart {
  const r = keyed([[1.2, 0.0285], [1.4, 0.0278], [1.6, 0.0243], [1.8, 0.0192], [1.92, 0.0155], [1.99, 0.0138]]);
  return joined("unterarm", armsOf(source).map((arm) => {
    const net = new Net("unterarm", paint), fore = source.bones.findIndex((b) => b.name === `forearm_${arm.k}`);
    net.grid(24, 18, (u, v) => { const turn = u * TAU + Math.PI, t = mix(1.2, 1.985, v), out = Math.sin(turn) * arm.s; return round(arm, turn, t, r(t) * (1 - 0.08 * Math.abs(out) * smooth(1.6, 1.95, t)) + 0.0014 * Math.max(0, out) * Math.exp(-(((t - 1.45) / 0.14) ** 2)) + 0.001 * Math.max(0, out) * Math.exp(-(((t - 1.93) / 0.03) ** 2))); }, { closed: true });
    return net.part([], () => [[fore, 1]]);
  }));
}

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
