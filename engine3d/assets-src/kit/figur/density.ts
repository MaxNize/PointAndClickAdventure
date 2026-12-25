// Wie viele Dreiecke eine Figur hat. Gebaut wird jedes Teil fein, danach fallen die Kanten weg, die man am wenigsten sieht: Falten,
// Umriss und Verdeckung bleiben, ruhige Flächen werden grob. Die Verteilung je Teil steht bei der Figur (density.ts dort).
import { poser, type Moment } from "../../vita/pose.ts";
import { reduce } from "../../vita/reduce.ts";
import type { Source, SourcePart } from "../import/read.ts";

/** `normal` gilt im Spiel. `fein` ist vorläufig: für eine mögliche höhere Modellqualität, Skelett und Netze sind gleich. */
export type Detail = "normal" | "fein";
/** Ein Teil mit den Punkten, die bleiben. `index` zählt in `keep`. */
export type Thin = { part: SourcePart; keep: Uint32Array; index: Uint32Array };
/** Was eine um ein Bogenmaß verdrehte Normale in Metern kostet, ob Nähte aufgehen dürfen, und was nie jemand sieht */
export type Care = { normal?: number; loose?: boolean; hidden?: (triangle: number) => boolean };
export type Plan = {
  /** Kennung für Meldungen */ figure: string;
  /** Feste Obergrenze der ganzen Figur je Fassung */ limit: Readonly<Record<Detail, number>>;
  /** Dreiecke je Teil */ share: Readonly<Record<Detail, Readonly<Record<string, number>>>>;
  /** Haltungen, in denen Ellbogen, Finger und Rock stimmen müssen */ poses: readonly Moment[];
  care?: (name: string, part: SourcePart) => Care;
};

const whole = (part: SourcePart): Thin => ({ part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i), index: part.index });
/** `open`: Verdeckung je Punkt. Sie zählt beim Kürzen wie eine Farbe, sonst verschwämmen die Schatten in den Falten. */
export async function thinned({ share, poses: moments, care = () => ({}) }: Plan, parts: ReadonlyMap<string, SourcePart>, source: Source, open: (part: SourcePart) => Float32Array, detail: Detail): Promise<Map<string, Thin>> {
  const all = new Map([...parts].map(([name, part]) => [name, whole(part)])), pose = poser(source as never), poses = [undefined, ...moments].map((m) => pose(m));
  for (const [name, triangles] of Object.entries(share[detail])) {
    const part = parts.get(name);
    if (!part) throw new Error(`figure.part-unknown: Das Teil „${name}“ gibt es nicht. Bekannt: ${[...parts.keys()].join(", ")}`);
    if (part.index.length / 3 <= triangles) continue;
    const shade = open(part), color = Float32Array.from({ length: shade.length * 3 }, (_, i) => shade[Math.floor(i / 3)]!), { normal = 0.0025, loose = true, hidden } = care(name, part);
    const { index } = await reduce({ ...part, color } as never, { error: 0.006, triangles, normal, color: 0.003, loose, ...(hidden ? { hidden } : {}) }, poses);
    const keep = Uint32Array.from(new Set(index)).sort(), at = new Map([...keep].map((v, i) => [v, i]));
    all.set(name, { part, keep, index: index.map((v) => at.get(v)!) });
  }
  return all;
}
/** Summe aller Dreiecke. Über der Grenze bricht der Bau ab: Sie ist fest, kein Richtwert. */
export function counted({ figure, limit }: Pick<Plan, "figure" | "limit">, slims: Iterable<{ index: ArrayLike<number> }>, detail: Detail): number {
  let sum = 0;
  for (const { index } of slims) sum += index.length / 3;
  if (sum > limit[detail]) throw new Error(`figure.triangles: ${figure} hat ${sum} Dreiecke, erlaubt sind ${limit[detail]} (${detail}). Verteilung: density.ts der Figur`);
  return sum;
}
