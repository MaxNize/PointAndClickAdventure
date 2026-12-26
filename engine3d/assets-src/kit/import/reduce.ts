// Vereinfacht ein Teil, ohne Punkte zu erfinden: Was übrig bleibt, trägt Ort, Normale, Farbe und Gewichte der Vorlage.
// Der Vereinfacher (meshoptimizer) kennt keine Gelenke. Damit Ellbogen, Knie, Finger und Rock auch gebeugt stimmen, sieht er
// die Figur im Stand und bekommt die Lage jedes Punkts in weiteren Haltungen als Eigenschaft: Eine Kante fällt nur, wenn sie in
// allen passt.
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";
import { bend, type Pose } from "./pose.ts";
import type { SourcePart } from "./read.ts";

export type Goal = {
  /** Größter erlaubter Fehler in Metern. Bis dahin wird vereinfacht. */ error: number;
  /** Bei so vielen Dreiecken ist schon vorher Schluss */ triangles?: number;
  /** Metern je Bogenmaß gleichgesetzt: So teuer ist eine verdrehte Normale. */ normal?: number;
  /** Metern je Farbstufe 0 bis 1 gleichgesetzt (Vorgabe 0,08) */ color?: number;
  /** Zweite Farbe je Punkt (r g b), wenn `color` des Teils etwas anderes trägt, etwa die Verdeckung. `cost` wie bei `color` */ tint?: { rgb: Float32Array; cost: number };
  /** Kanten dürfen auch über Nähte der UV hinweg fallen, nicht über harte Kanten. */ loose?: boolean;
  /** Punkte, die bleiben müssen */ lock?: (i: number) => boolean;
  /** Dreiecke, die nie jemand sieht (hidden.ts). Sie fallen ganz weg. */ hidden?: (triangle: number) => boolean;
};
export type Reduced = { index: Uint32Array; /** Größter Fehler nach Angabe des Vereinfachers, in Metern */ error: number };

/** Gewicht der weiteren Haltungen am Fehler, zusammen. Bei 0 zählt nur der Stand, dann weicht der Daumen im Griff 4 mm ab statt unter 1. */
const POSED = 4;
/** Der Vereinfacher nimmt höchstens 32 Eigenschaften: Normale, Farbe und acht Orte. Eine zweite Farbe kostet eine Haltung. */
export const MAX_POSES = 8;

/** Schalter des Vereinfachers im Feld `lock`: Hier darf keine Kante über die Naht hinweg fallen. */
const PROTECT = 2, HARD = Math.cos((30 * Math.PI) / 180);
/** Punkte auf harten Kanten: gleicher Ort, Normalen mehr als 30 Grad auseinander. Verlören sie ihre Kante, würde Metall wellig. */
function hardEdges({ position, normal }: SourcePart): number[] {
  const places = new Map<string, number[]>();
  for (let i = 0; i < position.length / 3; i++) { const k = `${position[i * 3]},${position[i * 3 + 1]},${position[i * 3 + 2]}`; (places.get(k) ?? places.set(k, []).get(k)!).push(i); }
  return [...places.values()].filter((list) => list.some((a) => list.some((b) => normal[a * 3] * normal[b * 3] + normal[a * 3 + 1] * normal[b * 3 + 1] + normal[a * 3 + 2] * normal[b * 3 + 2] < HARD))).flat();
}

/** Eigenschaften je Punkt und ihre Gewichte, im Maßstab des Vereinfachers: Er teilt Orte durch die größte Ausdehnung. */
function traitsOf(part: SourcePart, { normal = 0.002, color = 0.08, tint }: Goal, others: readonly Pose[], extent: number) {
  const most = tint ? MAX_POSES - 1 : MAX_POSES;
  if (others.length > most) throw new Error(`Höchstens ${most + 1} Haltungen`);
  const paints = tint ? [part.color, tint.rgb] : [part.color], first = 3 + paints.length * 3, width = first + others.length * 3, count = part.position.length / 3;
  const data = new Float32Array(count * width), bent = others.map((p) => bend(part, p)), share = POSED / Math.sqrt(Math.max(1, others.length)) / extent;
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) {
    data[i * width + k] = part.normal[i * 3 + k];
    paints.forEach((rgb, n) => { data[i * width + 3 + n * 3 + k] = rgb[i * 3 + k]; });
    bent.forEach((b, p) => { data[i * width + first + p * 3 + k] = b[i * 3 + k]; });
  }
  const three = (cost: number) => Array<number>(3).fill(cost);
  return { data, width, weights: [...three(normal / extent), ...three(color / extent), ...(tint ? three(tint.cost / extent) : []), ...others.flatMap(() => three(share))] };
}

/** Größte Ausdehnung über alle drei Achsen */
function extentOf(place: Float32Array): number {
  return [0, 1, 2].reduce((most, k) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < place.length; i += 3) { lo = Math.min(lo, place[i]); hi = Math.max(hi, place[i]); } return Math.max(most, hi - lo); }, 0);
}

/** Dreiecke ohne die entarteten der Quelle (an Polen) und ohne die nie sichtbaren */
function seenOf({ index, position }: SourcePart, hidden: Goal["hidden"]): Uint32Array {
  const seen: number[] = [], same = (a: number, b: number) => [0, 1, 2].every((k) => position[a * 3 + k] === position[b * 3 + k]);
  for (let t = 0; t < index.length / 3; t++) {
    const [a, b, c] = index.subarray(t * 3, t * 3 + 3);
    if (!same(a, b) && !same(b, c) && !same(a, c) && !hidden?.(t)) seen.push(a, b, c);
  }
  return Uint32Array.from(seen);
}

export async function reduce(part: SourcePart, goal: Goal, /** Die erste ist der Stand, danach bis zu acht weitere */ poses: readonly Pose[] = []): Promise<Reduced> {
  await MeshoptSimplifier.ready;
  const [stand, ...others] = poses, place = stand ? Float32Array.from(bend(part, stand)) : part.position, count = place.length / 3;
  const { data, width, weights } = traitsOf(part, goal, others, extentOf(place));
  const lock = Uint8Array.from({ length: count }, (_, i) => (goal.lock?.(i) ? 1 : 0));
  if (goal.loose) for (const i of hardEdges(part)) lock[i] |= PROTECT;
  const from = seenOf(part, goal.hidden), [index, error] = MeshoptSimplifier.simplifyWithAttributes(from, place, 3, data, width, weights, lock, Math.min(from.length, Math.floor(goal.triangles ?? 0) * 3), goal.error, goal.loose ? ["ErrorAbsolute", "Permissive"] : ["ErrorAbsolute"]);
  return { index: Uint32Array.from(index), error };
}

/** Zahl der Dreiecke des zusammenhängenden Stücks, zu dem jedes Dreieck gehört. Eine Niete hat rund 100, der Ring der Brille 2.688. */
export function pieceSizes({ position, index }: SourcePart): Uint32Array {
  const ids = new Map<string, number>(), id = Uint32Array.from({ length: position.length / 3 }, (_, i) => { const k = `${position[i * 3]},${position[i * 3 + 1]},${position[i * 3 + 2]}`; return ids.get(k) ?? ids.set(k, ids.size).get(k)!; });
  const up = Uint32Array.from({ length: ids.size }, (_, i) => i), top = (v: number) => { while (up[v] !== v) v = up[v] = up[up[v]]; return v; };
  for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) up[top(id[index[t + k]])] = top(id[index[t]]);
  const sizes = new Uint32Array(ids.size);
  for (let t = 0; t < index.length; t += 3) sizes[top(id[index[t]])]++;
  return Uint32Array.from({ length: index.length / 3 }, (_, t) => sizes[top(id[index[t * 3]])]);
}
