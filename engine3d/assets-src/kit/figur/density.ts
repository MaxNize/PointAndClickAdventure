// Wie viele Dreiecke eine Figur hat. Gebaut wird jedes Teil fein, danach fallen die Kanten weg, die man am wenigsten sieht: Falten,
// Umriss und Verdeckung bleiben, ruhige Flächen werden grob. Die Verteilung je Teil steht bei der Figur (density.ts dort).
import { poser, type Moment } from "../../vita/pose.ts";
import { reduce } from "../../vita/reduce.ts";
import type { Source, SourcePart } from "../import/read.ts";
import { knownRole, overLimit, type Detail, type Role } from "./limits.ts";
import { strayed, tintOf } from "./tint.ts";

/** Ein Teil mit den Punkten, die bleiben. `index` zählt in `keep`. */
export type Thin = { part: SourcePart; keep: Uint32Array; index: Uint32Array };
/** Was eine um ein Bogenmaß verdrehte Normale in Metern kostet, ob Nähte aufgehen dürfen, und was nie jemand sieht */
export type Care = { normal?: number; loose?: boolean; hidden?: (triangle: number) => boolean };
export type Plan = {
  /** Kennung für Meldungen */ figure: string;
  /** Rolle wie in world3d/figuren/<id>.json. Aus ihr folgt die feste Grenze der ganzen Figur (limits.ts) */ role: Role;
  /** Dreiecke je Teil */ share: Readonly<Record<Detail, Readonly<Record<string, number>>>>;
  /** Haltungen, in denen Ellbogen, Finger und Rock stimmen müssen */ poses: readonly Moment[];
  care?: (name: string, part: SourcePart) => Care;
};

const whole = (part: SourcePart): Thin => ({ part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i), index: part.index });
/** Was eine ganz andere Farbe in Metern kostet. Bei 0,003 franst eine Pupille noch zum Stern aus, ab 0,03 bleibt sie rund. */
const TINT = 0.03;
/** Mehr falsche Farbe lässt kein Teil durch: Anteil der Fläche nach tint.ts */
const FRAYED = 0.01;
/**
 * `open`: Verdeckung je Punkt. Sie zählt beim Kürzen wie eine Farbe, sonst verschwämmen die Schatten in den Falten. Die gemalte Farbe
 * zählt daneben für sich: Pupille und Irisrand liegen auf einer glatten Fläche, an ihrer Form merkt das Kürzen sie nicht.
 */
export async function thinned({ figure, role, share, poses: moments, care = () => ({}) }: Plan, parts: ReadonlyMap<string, SourcePart>, source: Source, open: (part: SourcePart) => Float32Array, detail: Detail): Promise<Map<string, Thin>> {
  knownRole(role, figure); // vor dem langen Kürzen
  const all = new Map([...parts].map(([name, part]) => [name, whole(part)])), pose = poser(source as never), poses = [undefined, ...moments].map((m) => pose(m));
  for (const [name, triangles] of Object.entries(share[detail])) {
    const part = parts.get(name);
    if (!part) throw new Error(`figure.part-unknown: Das Teil „${name}“ gibt es nicht. Bekannt: ${[...parts.keys()].join(", ")}`);
    if (part.index.length / 3 <= triangles) continue;
    const shade = open(part), color = Float32Array.from({ length: shade.length * 3 }, (_, i) => shade[Math.floor(i / 3)]!), { normal = 0.0025, loose = true, hidden } = care(name, part);
    const rgb = tintOf(part), { index } = await reduce({ ...part, color } as never, { error: 0.006, triangles, normal, color: 0.003, loose, ...(hidden ? { hidden } : {}), ...(rgb ? { tint: { rgb, cost: TINT } } : {}) }, poses);
    const wrong = strayed(part, index);
    if (wrong > FRAYED) throw new Error(`figure.color-frayed: ${figure}, ${detail}: Das Teil „${name}“ zeigt nach dem Kürzen auf ${(wrong * 100).toFixed(1)} % seiner Fläche eine falsche Farbe, etwa eine ausgefranste Pupille. In density.ts mehr als ${triangles} Dreiecke geben`);
    const keep = Uint32Array.from(new Set(index)).sort(), at = new Map([...keep].map((v, i) => [v, i]));
    all.set(name, { part, keep, index: index.map((v) => at.get(v)!) });
  }
  return all;
}
/** Summe aller Dreiecke. Über der Grenze bricht der Bau ab: Sie ist fest, kein Richtwert. */
export function counted({ figure, role }: Pick<Plan, "figure" | "role">, slims: Iterable<{ index: ArrayLike<number> }>, detail: Detail): number {
  let sum = 0;
  for (const { index } of slims) sum += index.length / 3;
  const over = overLimit(sum, knownRole(role, figure), detail);
  if (over) throw new Error(`${over} (${figure}, ${detail}). Verteilung: density.ts der Figur, bei Vita detail.ts`);
  return sum;
}
