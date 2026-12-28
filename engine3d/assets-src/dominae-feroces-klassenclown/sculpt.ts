// Teile der Lieferung, die bleiben und nur feiner geformt werden: Gesicht mit ruhigen Normalen, Hände in der Form der neuen Figuren, dazu
// das Stück Unterarm, das der hochgeschobene Ärmel freigibt.
import { Matrix4 } from "three";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { shapeHands } from "../kit/figur/hand.ts";
import { Net } from "../kit/figur/mesh.ts";
import { keyed, mix, smooth, v3, type RGB } from "../kit/figur/shape.ts";
import type { Arm } from "./jacket.ts";

/** Nur diese Dreiecke, mit den Punkten, die sie brauchen */
export function only(part: SourcePart, keep: (points: readonly number[]) => boolean): SourcePart {
  const faces = Array.from({ length: part.index.length / 3 }, (_, t) => [...part.index.subarray(t * 3, t * 3 + 3)]).filter(keep), used = [...new Set(faces.flat())], at = new Map(used.map((v, i) => [v, i]));
  const take = <T extends Float32Array | Uint16Array>(list: T, n: number): T => (list.constructor as unknown as { from(l: number[]): T }).from(used.flatMap((i) => [...list.subarray(i * n, i * n + n)]));
  return { ...part, position: take(part.position, 3), normal: take(part.normal, 3), uv: take(part.uv, 2), color: take(part.color, 3), joint: take(part.joint, 4), weight: take(part.weight, 4), index: Uint32Array.from(faces.flat().map((v) => at.get(v)!)) };
}
/** Teilt ein Oberteil in Rumpf und Ärmel: In der Bindehaltung liegen die Ärmel überall neben der Körpermitte */
export function torsoAndArms(source: Source, name: string): readonly [torso: SourcePart, arms: SourcePart] {
  const part = source.parts.get(name)!, root = new Map<string, string>(), near = new Map<string, number>(), key = (i: number) => [0, 1, 2].map((k) => Math.round(part.position[i * 3 + k]! * 1e4)).join();
  const find = (a: string): string => { let k = a; while ((root.get(k) ?? k) !== k) k = root.get(k)!; root.set(a, k); return k; };
  for (let t = 0; t < part.index.length; t += 3) for (const k of [1, 2]) { const a = find(key(part.index[t]!)), b = find(key(part.index[t + k]!)); if (a !== b) root.set(a, b); }
  for (const v of new Set(part.index)) { const g = find(key(v)); near.set(g, Math.min(near.get(g) ?? 9, Math.abs(part.position[v * 3]!))); }
  const isArm = (v: number) => near.get(find(key(v)))! > 0.04;
  return [only(part, ([v]) => !isArm(v!)), only(part, ([v]) => isArm(v!))];
}
/** Seine Hände sind größer als Vitas: lange, schlaksige Finger */
const HAND = 1.285;
export function hands(source: Source): SourcePart {
  const own = new Matrix4().makeScale(1 / HAND, 1 / HAND, 1 / HAND), inverses = source.inverses.map((m, i) => (/^hand_[lr]$/.test(source.bones[i]!.name) ? own.clone().multiply(m) : m));
  return shapeHands({ ...source, inverses } as never, source.parts.get("haut")! as never) as SourcePart;
}
export function buildForearms(arms: readonly Arm[], paint: RGB): Net {
  const net = new Net("unterarm", paint), r = keyed([[0.35, 0.0215], [0.6, 0.0198], [0.8, 0.0165], [0.92, 0.0143], [1, 0.0128]]);
  for (const { elbow, wrist, s } of arms) {
    const down = wrist.clone().sub(elbow).normalize(), x = v3(0, 0, 1).cross(down).normalize(), z = down.clone().cross(x);
    net.grid(22, 16, (u, v) => { const a = u * Math.PI * 2 + Math.PI, t = mix(0.35, 0.985, v), k = r(t) + 0.0011 * Math.exp(-(((t - 0.91) / 0.03) ** 2)) * Math.max(0, Math.sin(a) * s); return elbow.clone().lerp(wrist, t).addScaledVector(x, Math.sin(a) * k * 0.94).addScaledVector(z, Math.cos(a) * k * 1.06); }, { closed: true });
  }
  return net;
}
/** Gesicht: Die Normalen folgen überwiegend einer glatten Kugel. Dunkel zeichnen Nase und Mund so keine Züge, das Profil bleibt. */
export function calmFace(part: SourcePart): SourcePart {
  const normal = part.normal.slice(), n = v3(0, 0, 0), ball = v3(0, 0, 0);
  for (let i = 0; i < normal.length; i += 3) {
    const [x, y, z] = [part.position[i]!, part.position[i + 1]!, part.position[i + 2]!], share = 0.95 * smooth(0.03, 0.065, z) * smooth(1.275, 1.3, y) * smooth(1.5, 1.46, y);
    ball.set(x / 0.0125, (y - 1.383) / 0.017, (z + 0.005) / 0.0125).normalize();
    n.fromArray(normal, i).lerp(ball, share).normalize().toArray(normal, i);
  }
  return { ...part, normal };
}
