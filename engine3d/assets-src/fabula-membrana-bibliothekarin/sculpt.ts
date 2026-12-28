// Teile der Lieferung, die bleiben und nur feiner geformt werden: Oberteil und Ärmel mit Falten und Nähten, Schuhe mit Gehfalten, Hände in der
// Form der neuen Figuren, das Gesicht mit ruhigen Normalen. Gewichte bleiben erhalten.
import { Matrix4 } from "three";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { shapeHands } from "../kit/figur/hand.ts";
import { noise3 } from "../kit/figur/random.ts";
import { carve, split } from "../kit/figur/relief.ts";
import { fold, smooth, v3, type Relief } from "../kit/figur/shape.ts";

/** Nur diese Dreiecke, mit den Punkten, die sie brauchen */
export function only(part: SourcePart, keep: (points: readonly number[]) => boolean): SourcePart {
  const faces = Array.from({ length: part.index.length / 3 }, (_, t) => [...part.index.subarray(t * 3, t * 3 + 3)]).filter(keep), used = [...new Set(faces.flat())], at = new Map(used.map((v, i) => [v, i]));
  const take = <T extends Float32Array | Uint16Array>(list: T, n: number): T => (list.constructor as unknown as { from(l: number[]): T }).from(used.flatMap((i) => [...list.subarray(i * n, i * n + n)]));
  return { ...part, position: take(part.position, 3), normal: take(part.normal, 3), uv: take(part.uv, 2), color: take(part.color, 3), joint: take(part.joint, 4), weight: take(part.weight, 4), index: Uint32Array.from(faces.flat().map((v) => at.get(v)!)) };
}
/** Das Kleid der Lieferung ist ein Teil aus Rock, Oberteil und zwei Ärmeln. Woran ein Punkt hängt, sagt, wozu er gehört. */
export function dressParts(source: Source): Record<"skirt" | "body" | "sleeves", SourcePart> {
  const part = source.parts.get("kleid")!, arm = new Set(source.bones.flatMap((b, i) => (/^(upperarm|forearm|hand)_/.test(b.name) ? [i] : []))), y = (v: number) => part.position[v * 3 + 1]!, x = (v: number) => Math.abs(part.position[v * 3]!);
  const onArm = (v: number) => [0, 1, 2, 3].reduce((s, k) => s + (arm.has(part.joint[v * 4 + k]!) ? part.weight[v * 4 + k]! : 0), 0) > 0.5, group = pieceOf(part, (v) => ({ low: y(v), arm: onArm(v) ? x(v) : 0 }));
  return { skirt: only(part, ([v]) => group(v!).low < 0.5), body: only(part, ([v]) => group(v!).low >= 0.85), sleeves: only(part, ([v]) => { const { low } = group(v!); return low >= 0.5 && low < 0.85; }) };
}
/** Tiefster Punkt des zusammenhängenden Stücks, zu dem ein Punkt gehört */
function pieceOf({ position, index }: SourcePart, seen: (v: number) => { low: number; arm: number }): (v: number) => { low: number; arm: number } {
  const key = (i: number) => [0, 1, 2].map((k) => Math.round(position[i * 3 + k]! * 1e4)).join(), root = new Map<string, string>(), all = new Map<string, { low: number; arm: number }>();
  const find = (a: string): string => { let k = a; while ((root.get(k) ?? k) !== k) k = root.get(k)!; root.set(a, k); return k; };
  for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) { const a = find(key(index[t]!)), b = find(key(index[t + k]!)); if (a !== b) root.set(a, b); }
  for (const v of new Set(index)) { const g = find(key(v)), now = seen(v), old = all.get(g); all.set(g, old ? { low: Math.min(old.low, now.low), arm: Math.max(old.arm, now.arm) } : now); }
  return (v) => all.get(find(key(v)))!;
}

/** Schmaler Ärmel: Zug an der Schulter, Stauchfalten in der Beuge, unten schiebt er sich über der Manschette zusammen */
function sleeve(source: Source): Relief {
  const at = (name: string) => source.bones.find((b) => b.name === name)!.getWorldPosition(v3(0, 0, 0));
  const arms = (["l", "r"] as const).map((s) => { const a = at(`upperarm_${s}`), e = at(`forearm_${s}`), h = at(`hand_${s}`), axis = e.clone().sub(a).normalize(); return { a, e, axis, low: h.clone().sub(e).normalize(), side: v3(0, 0, 1).cross(axis).normalize(), upper: a.distanceTo(e), lower: e.distanceTo(h), sign: s === "l" ? -1 : 1 }; });
  return (p) => {
    const { a, e, axis, low, side, upper, lower, sign } = arms[p.x < 0 ? 0 : 1]!, off = p.clone().sub(a), elbow = p.clone().sub(e), u = elbow.dot(low) / lower, along = u > 0 ? 1 + u : off.dot(axis) / upper, turn = Math.atan2((u > 0 ? elbow : off).dot(side), (u > 0 ? elbow : off).z), wild = noise3(p.x * 30, p.y * 30, p.z * 30 + 4), inside = 0.5 + 0.5 * Math.cos(turn);
    const bend = 0.0042 * Math.exp(-(((along - 1.02) / 0.2) ** 2)) * fold(along * 22 + turn * 0.9 * sign + wild * 1.6) * (0.4 + 0.6 * inside), drape = 0.0034 * smooth(0.12, 0.4, along) * smooth(1.95, 1.5, along) * fold(turn * 1.5 + along * 5.4 * sign + wild * 1.8);
    const pushed = 0.0036 * smooth(1.5, 1.86, along) * smooth(2.02, 1.94, along) * fold(along * 40 + 0.8 * Math.sin(turn + sign) + wild), pull = 0.003 * Math.exp(-Math.max(0, along) / 0.22) * fold(turn * 3 + along * 6 + wild);
    return bend + drape + pushed + pull;
  };
}
/** Oberteil: Abnäher vorn und hinten, Zug über der Kordel, wenig Falten auf der Brust */
const DARTS = [0.62, 1.72, 2.55];
const bodice: Relief = (p) => {
  const turn = Math.atan2(p.x, p.z), side = Math.abs(turn), r = Math.hypot(p.x, p.z), waist = Math.exp(-(((p.y - 0.965) / 0.03) ** 2));
  const seam = DARTS.reduce((s, a) => { const d = (side - a - 0.16 * smooth(0.98, 1.16, p.y) * (a < 1 ? 1 : 0)) * r; return s - 0.0012 * Math.exp(-((d / 0.0013) ** 2)) + 0.0006 * Math.exp(-(((Math.abs(d) - 0.0035) / 0.002) ** 2)); }, 0) * smooth(1.19, 1.16, p.y);
  const tuck = -0.0065 * Math.exp(-(((p.y - 0.985) / 0.045) ** 2)) * Math.abs(Math.sin(turn)) ** 1.5;
  return seam + tuck + 0.0032 * waist * fold(turn * 9 + 1.2 * Math.sin(turn * 3)) + 0.0016 * noise3(turn * 2.4, p.y * 34 + turn * 3, 3) + 0.0018 * smooth(1.03, 0.97, p.y) * fold(p.y * 95 + turn * 2.4) * smooth(0.6, 1.1, side);
};
/** Halbschuh: Gehfalten über dem Spann, Kappennaht, weiche Dellen */
const shoe: Relief = (p) => 0.0011 * Math.exp(-(((p.z - 0.038) / 0.016) ** 2)) * smooth(0.02, 0.04, p.y) * fold(p.z * 420 + p.y * 60) - 0.0009 * Math.exp(-(((p.z - 0.062 + 6 * (Math.abs(p.x) - 0.06) ** 2) / 0.0014) ** 2)) * smooth(0.012, 0.018, p.y) + 0.0009 * noise3(p.x * 45, p.y * 45, p.z * 45);

/** Hände wie bei den anderen neuen Figuren, etwas schmaler */
function hands(source: Source): SourcePart {
  const own = new Matrix4().makeScale(1 / 0.95, 1, 1), inverses = source.inverses.map((m, i) => (/^hand_[lr]$/.test(source.bones[i]!.name) ? own.clone().multiply(m) : m));
  return shapeHands({ ...source, inverses } as never, source.parts.get("haut")! as never) as SourcePart;
}
/** Gesicht: Die Normalen folgen überwiegend einer glatten Kugel. Dunkel zeichnen Nase und Mund so keine Züge, das Profil bleibt. */
function calmFace(part: SourcePart): SourcePart {
  const normal = part.normal.slice(), n = v3(0, 0, 0), ball = v3(0, 0, 0);
  for (let i = 0; i < normal.length; i += 3) {
    const [x, y, z] = [part.position[i]!, part.position[i + 1]!, part.position[i + 2]!], share = 0.95 * smooth(0.03, 0.065, z) * smooth(1.24, 1.27, y) * smooth(1.46, 1.42, y);
    ball.set(x / 0.0125, (y - 1.35) / 0.017, (z + 0.005) / 0.0125).normalize();
    n.fromArray(normal, i).lerp(ball, share).normalize().toArray(normal, i);
  }
  return { ...part, normal };
}
export function reshaped(source: Source): Map<string, SourcePart> {
  const { body, sleeves } = dressParts(source), form = (part: SourcePart, relief: Relief, times: number) => carve(split(part, { times, round: true }) as never, relief) as SourcePart;
  return new Map([["gesicht", calmFace(source.parts.get("gesicht")!)], ["oberteil", form(body, bodice, 1)], ["aermel", form(sleeves, sleeve(source), 2)], ["schuh", form(source.parts.get("schuh")!, shoe, 1)], ["haut", hands(source)]]);
}
