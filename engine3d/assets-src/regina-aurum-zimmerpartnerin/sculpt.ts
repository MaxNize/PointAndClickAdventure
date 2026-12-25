// Mieder und Hemd der Vorlage: erst feiner geteilt, dann mit Falten, Zug und Nähten geformt. Hände in der Form von Vitas neuen. Gewichte bleiben erhalten.
import { Matrix4, type Vector3 } from "three";
import type { Source, SourcePart } from "../kit/import/read.ts";
import { shapeHands } from "../kit/figur/hand.ts";
import { noise3 } from "../kit/figur/random.ts";
import { carve, split } from "../kit/figur/relief.ts";
import { fold, smooth, v3, type Relief } from "../kit/figur/shape.ts";

/** Ärmel: Zug an der Schulter, Stauchfalten in der Beuge, weicher Bausch über der Manschette */
function sleeve(source: Source): Relief {
  const at = (name: string) => source.bones.find((b) => b.name === name)!.getWorldPosition(v3(0, 0, 0));
  const arms = (["l", "r"] as const).map((s) => { const a = at(`upperarm_${s}`), e = at(`forearm_${s}`), h = at(`hand_${s}`), axis = e.clone().sub(a).normalize(), low = h.clone().sub(e).normalize(); return { a, e, axis, low, side: v3(0, 0, 1).cross(axis).normalize(), upper: a.distanceTo(e), lower: e.distanceTo(h), sign: s === "l" ? -1 : 1 }; });
  return (p) => {
    if (Math.abs(p.x) < 0.07 || p.y > 1.27) return 0;
    const { a, e, axis, low, side, upper, lower, sign } = arms[p.x < 0 ? 0 : 1]!, off = p.clone().sub(a), s = off.dot(axis) / upper, u = p.clone().sub(e).dot(low) / lower, elbow = p.clone().sub(e), turn = Math.atan2((u > 0 ? elbow : off).dot(side), (u > 0 ? elbow : off).z), wild = noise3(p.x * 30, p.y * 30, p.z * 30 + 4);
    const along = u > 0 ? 1 + u : s, inside = 0.5 + 0.5 * Math.cos(turn), bend = 0.0046 * Math.exp(-(((along - 1.02) / 0.2) ** 2)) * fold(along * 21 + turn * 0.9 * sign + wild * 1.6) * (0.4 + 0.6 * inside);
    const drape = 0.0042 * smooth(0.12, 0.4, along) * smooth(1.9, 1.5, along) * fold(turn * 1.6 + along * 5.2 * sign + wild * 1.8), puff = smooth(1.55, 1.8, along) * smooth(1.92, 1.86, along) * (0.0062 + 0.0036 * fold(turn * 6.5 + wild)), pull = 0.0032 * Math.exp(-Math.max(0, along) / 0.22) * fold(turn * 3 + along * 6 + wild);
    return bend + drape + puff + pull + 0.0006 * noise3(p.x * 80, p.y * 80, p.z * 80);
  };
}
/** Nähte des Mieders um die Körpermitte, zu beiden Seiten */
const SEAMS = [0.92, 1.55, 2.35];
const bodice: Relief = (p) => {
  const turn = Math.atan2(p.x, p.z), side = Math.abs(turn), r = Math.hypot(p.x, p.z), waist = Math.exp(-(((p.y - 1.05) / 0.035) ** 2));
  const seam = SEAMS.reduce((s, a) => { const d = (side - a - 0.12 * smooth(1.05, 1.2, p.y) * (a < 1 ? 1 : 0)) * r; return s - 0.0011 * Math.exp(-((d / 0.0013) ** 2)) + 0.0006 * Math.exp(-(((Math.abs(d) - 0.0035) / 0.002) ** 2)); }, 0);
  // Vorderteil liegt über: Kante links neben den Knöpfen
  const lap = p.z > 0 ? 0.0016 * smooth(-0.0385, -0.0372, p.x) * smooth(0.06, 0.03, p.x) : 0;
  // Schmale Taille: die Seiten ziehen ein, vorn bleiben die Knöpfe, wo sie sind
  const tuck = -0.0105 * Math.exp(-(((p.y - 1.03) / 0.05) ** 2)) * Math.abs(Math.sin(turn)) ** 1.5;
  return seam + lap + tuck + 0.0016 * (0.35 + waist) * noise3(turn * 2.6, p.y * 52 + turn * 3, 3) + 0.0012 * waist * fold(p.y * 170 + turn * 2) * smooth(0.5, 0.9, side);
};
/** Reginas Hände sind um diesen Faktor größer als Vitas, bei gleichen Gelenken, und etwas schmaler */
const LONGER = 1.02, SLIM = 0.95;
/** Dieselbe Form wie Vitas neue Hände (kit/figur/hand.ts), auf Reginas Gelenken */
function hands(source: Source): SourcePart {
  const own = new Matrix4().makeScale(1 / (LONGER * SLIM), 1 / LONGER, 1 / LONGER), inverses = source.inverses.map((m, i) => (/^hand_[lr]$/.test(source.bones[i]!.name) ? own.clone().multiply(m) : m));
  return shapeHands({ ...source, inverses } as never, source.parts.get("haut")! as never) as SourcePart;
}

/** Gesicht: Die Normalen folgen überwiegend einer glatten Kugel. Dunkel zeichnen Nase und Mund so keine Züge, das Profil bleibt. */
function calmFace(part: SourcePart): SourcePart {
  const normal = part.normal.slice(), n = v3(0, 0, 0), ball = v3(0, 0, 0);
  for (let i = 0; i < normal.length; i += 3) {
    const [x, y, z] = [part.position[i]!, part.position[i + 1]!, part.position[i + 2]!], share = 0.95 * smooth(0.035, 0.07, z) * smooth(1.315, 1.345, y) * smooth(1.52, 1.48, y);
    ball.set(x / 0.0125, (y - 1.418) / 0.017, (z + 0.01) / 0.0125).normalize();
    n.fromArray(normal, i).lerp(ball, share).normalize().toArray(normal, i);
  }
  return { ...part, normal };
}

/** Das Hemd ist unter dem Mieder nie zu sehen. Dort entfällt es, sonst träte es an der schmalen Taille hervor. */
function openShirt(source: Source): SourcePart {
  const part = source.parts.get("hemd")!, trunk = new Set(source.bones.flatMap((b, i) => (["hips", "spine", "chest"].includes(b.name) ? [i] : []))), under = (v: number) => part.position[v * 3 + 1]! < 1.2 && [0, 1, 2, 3].reduce((s, k) => s + (trunk.has(part.joint[v * 4 + k]!) ? part.weight[v * 4 + k]! : 0), 0) > 0.75;
  const index = Array.from({ length: part.index.length / 3 }, (_, t) => [...part.index.subarray(t * 3, t * 3 + 3)]).filter((t) => !t.every(under)).flat();
  return { ...part, index: Uint32Array.from(index) };
}

export function reshaped(source: Source): Map<string, SourcePart> {
  const change = (name: string, relief: Relief, times: number) => [name, carve(split(name === "hemd" ? openShirt(source) : source.parts.get(name)!, { times, round: true }) as never, relief) as SourcePart] as const;
  return new Map([["gesicht", calmFace(source.parts.get("gesicht")!)], change("hemd", sleeve(source), 1), change("mieder", bodice, 1), ["haut", hands(source)]]);
}

/** Mitten der einzelnen Stücke eines Teils, etwa aller Knöpfe, mit ihrer größten Ausdehnung */
export function pieces({ position, index }: SourcePart): { at: Vector3; size: number }[] {
  const key = (i: number) => [0, 1, 2].map((k) => Math.round(position[i * 3 + k]! * 1e4)).join(), root = new Map<string, string>(), find = (a: string): string => { const b = root.get(a) ?? a; if (b === a) return a; const c = find(b); root.set(a, c); return c; };
  for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) { const a = find(key(index[t]!)), b = find(key(index[t + k]!)); if (a !== b) root.set(a, b); }
  const groups = new Map<string, number[]>();
  for (const i of new Set(index)) { const g = find(key(i)); (groups.get(g) ?? groups.set(g, []).get(g)!).push(i); }
  return [...groups.values()].map((ids) => { const lo = v3(9, 9, 9), hi = v3(-9, -9, -9), p = v3(0, 0, 0); for (const i of ids) { p.fromArray(position, i * 3); lo.min(p); hi.max(p); } return { at: lo.clone().lerp(hi, 0.5), size: lo.distanceTo(hi) }; });
}
