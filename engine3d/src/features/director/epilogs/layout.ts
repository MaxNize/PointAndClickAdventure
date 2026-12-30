// Aufbau eines Schattenbilds (FA-E-79), reine Rechnung: Welche Umrisse stehen wo, wie weich sind sie, was darf sich bewegen? Alle Orte in
// Metern auf der Fläche: x von der Mitte, y von der Standlinie der Figuren.
import type { Shadow } from "@engine/core/epilogs/epilog.ts";
import type { EpilogLook } from "../../../world/epilogSchema.ts";
import type { Outline } from "./path.ts";
import { pointsOn } from "./path.ts";

/** Anteil der Höhe unter den Füßen, Rand links und rechts als Anteil der Breite */
export const GROUND = 0.12, EDGE = 0.07;
/** Rand eines Schattens in Metern: dicht an der Wand scharf, weiter weg weich */
const SOFT = { figure: 0.005, set: 0.04 };

/** Was gerade zu sehen sein soll. `picture`: Name des Bilds, ohne ihn gibt es weder Kulisse noch andere Haltung. */
export type Want = { figures: readonly Shadow[]; picture?: string | undefined };
export type Piece = { shape: string; x: number; y: number; height: number; soft: number; flip: boolean };
export type Standing = Piece & { as: Shadow["as"]; /** eigene Farbe, die sie kurz zeigt */ own?: string | undefined; /** War im Bild davor noch nicht golden */ fresh: boolean };
export type Layout = { set: Piece[]; figures: Standing[]; light: string };

/** Mitte jeder Figur als Anteil der Breite: gleich viel Platz für jede */
export const placesOf = (count: number): number[] => Array.from({ length: count }, (_, i) => EDGE + ((i + 0.5) / count) * (1 - 2 * EDGE));

/** Ein fremder Name wie „constructor“ trifft nie etwas Geerbtes. */
export const entry = <T>(list: Record<string, T> | undefined, key: string | undefined): T | undefined => (list && key !== undefined && Object.hasOwn(list, key) ? list[key] : undefined);

const goldenIn = (want: Want | undefined) => new Set(want?.figures.filter((f) => f.as === "golden").map((f) => f.figure));

type Placed = { shape: string; at: [x: number, y: number]; height: number; soft?: number | undefined; flip?: boolean | undefined };
const pieceOf = ({ shape, at: [x, y], height, soft, flip = false }: Placed, usual: number): Piece => ({ shape, x, y, height, soft: soft ?? usual, flip });

/** `before`: das Bild davor. Eine Figur, die dort fehlte, war nicht golden. */
export function layoutOf(look: Pick<EpilogLook, "size" | "figures" | "pictures" | "light">, { figures, picture }: Want, before?: Want): Layout {
  const own = entry(look.pictures, picture), places = placesOf(figures.length), gold = goldenIn(before);
  return {
    light: own?.light ?? look.light?.color ?? "#ffffff",
    set: (own?.set ?? []).map((p) => pieceOf(p, SOFT.set)),
    figures: figures.flatMap((f, i): Standing[] => {
      const base = entry(look.figures, f.figure);
      if (!base) return [];
      const usual: Placed = { shape: base.shape, height: base.height, at: [(places[i]! - 0.5) * look.size[0], 0] };
      return [{ ...pieceOf({ ...usual, ...entry(own?.figures, f.figure) }, SOFT.figure), as: f.as, own: f.own ? base.color : undefined, fresh: f.as === "golden" && !gold.has(f.figure) }];
    }),
  };
}

/** Umrissene Fläche in Metern: links, rechts, unten, oben */
export function boxOf({ x, y, height, flip }: Piece, shape: Outline): [left: number, right: number, low: number, high: number] {
  const points = pointsOn(shape), xs = points.map((p) => x + (flip ? -p[0] : p[0]) * height), ys = points.map((p) => y + p[1] * height);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
}

/** Steht ein Teil ganz auf der Fläche? */
export function fits([wide, high]: EpilogLook["size"], [left, right, low, top]: ReturnType<typeof boxOf>): boolean {
  const slack = 0.005;
  return left >= -wide / 2 - slack && right <= wide / 2 + slack && low >= -high * GROUND - slack && top <= high * (1 - GROUND) + slack;
}

/** Höhe, bis zu der das Gold steigt */
export const reachOf = ({ figures }: Layout): [low: number, high: number] => {
  const fresh = figures.filter((f) => f.fresh);
  return fresh.length ? [Math.min(...fresh.map((f) => f.y)), Math.max(...fresh.map((f) => f.y + f.height))] : [0, 1];
};

/** Steigt in diesem Bild Gold auf? */
export const rises = (want: Want, before: Want | undefined): boolean => { const gold = goldenIn(before); return want.figures.some((f) => f.as === "golden" && !gold.has(f.figure)); };

/** Figuren aus Draht stehen still, mit ihnen alle Figuren des Bilds: Sie liegen in einer Ebene. */
export const swaying = ({ figures }: Layout): boolean => figures.every((f) => f.as !== "outline");

/** Zwei gleiche Kennungen: Kulisse oder Figuren stehen genau wie im Bild davor, nur ihr Zustand ist vielleicht anders. */
export const poseKeys = ({ set, figures }: Layout): { set: string; figures: string } => ({ set: JSON.stringify(set), figures: JSON.stringify(figures.map(({ as: _as, own: _own, fresh: _fresh, ...pose }) => pose)) });
