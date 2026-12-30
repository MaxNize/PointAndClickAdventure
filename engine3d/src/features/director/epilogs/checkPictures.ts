// Prüft Umrisse als Pfad, `light` und `pictures` in `epilogs` (FA-E-79). Regeln: docs/vertrag/schattenbild.md.
import type { Epilog } from "@engine/core/schema/index.ts";
import type { EpilogLook } from "../../../world/epilogSchema.ts";
import { suggest } from "../../../world/issues.ts";
import { boxOf, entry, fits, layoutOf, type Piece } from "./layout.ts";
import { pathFault } from "./path.ts";

export type Found = { path: string; message: string };
type Picture = NonNullable<EpilogLook["pictures"]>[string];

const missing = (shape: string | undefined, shapes: EpilogLook["shapes"], path: string): Found[] => (shape === undefined || Object.hasOwn(shapes, shape) ? [] : [{ path: `${path}.shape`, message: `Umriss „${shape}“ gibt es nicht. ${suggest(shape, Object.keys(shapes))}` }]);

/** Steht alles, was dieses Bild zeigt, ganz auf der Fläche? */
function placeIssues(def: Epilog, look: EpilogLook, name: string): Found[] {
  const drawn = def.pictures[name]!.figures, { set, figures } = layoutOf(look, { picture: name, figures: drawn.map(({ figure }) => ({ figure, as: "filled", own: false })) });
  const outside = (piece: Piece) => { const shape = entry(look.shapes, piece.shape); return shape !== undefined && (typeof shape !== "string" || !pathFault(shape)) && !fits(look.size, boxOf(piece, shape)); };
  const off = (path: string): Found => ({ path: `.pictures.${name}.${path}`, message: `steht nicht ganz auf der Fläche von ${look.size[0]} × ${look.size[1]} m` });
  return [...set.flatMap((p, i) => (outside(p) ? [off(`set[${i}]`)] : [])), ...figures.flatMap((p, i) => (outside(p) ? [off(`figures.${drawn[i]!.figure}`)] : []))];
}

function pictureIssues(def: Epilog, look: EpilogLook, name: string, { set = [], figures = {} }: Picture): Found[] {
  const at = `.pictures.${name}`, drawn = entry(def.pictures, name)?.figures.map((f) => f.figure);
  if (!drawn) return [{ path: at, message: `dieses Bild hat der Epilog nicht. ${suggest(name, Object.keys(def.pictures))}` }];
  const strangers = Object.keys(figures).filter((id) => !drawn.includes(id)).map((id) => ({ path: `${at}.figures.${id}`, message: `diese Figur kommt in dem Bild nicht vor. ${suggest(id, drawn)}` }));
  const unknown = [...set.flatMap((p, i) => missing(p.shape, look.shapes, `${at}.set[${i}]`)), ...Object.entries(figures).flatMap(([id, f]) => missing(f.shape, look.shapes, `${at}.figures.${id}`))];
  return [...strangers, ...unknown, ...(drawn.every((id) => Object.hasOwn(look.figures, id)) ? placeIssues(def, look, name) : [])];
}

/** Alte Einträge ohne neue Felder dürfen einen Umriss übrig haben. */
function unusedShapes({ shapes, figures, light, pictures = {} }: EpilogLook): Found[] {
  if (!light && Object.values(shapes).every((s) => typeof s !== "string")) return [];
  const used = new Set([...Object.values(figures), ...Object.values(pictures).flatMap((p) => [...(p.set ?? []), ...Object.values(p.figures ?? {})])].map((f) => f.shape));
  return Object.keys(shapes).filter((name) => !used.has(name)).map((name) => ({ path: `.shapes.${name}`, message: "diesen Umriss benutzt niemand" }));
}

export function pathIssues({ shapes }: Pick<EpilogLook, "shapes">): Found[] {
  return Object.entries(shapes).flatMap(([name, shape]) => { const fault = typeof shape === "string" && pathFault(shape); return fault ? [{ path: `.shapes.${name}`, message: fault }] : []; });
}

export function lookIssues(def: Epilog, look: EpilogLook): Found[] {
  const { pictures, light } = look;
  if (pictures && !light) return [{ path: ".pictures", message: "gilt nur zusammen mit `light`" }];
  return [...unusedShapes(look), ...Object.entries(pictures ?? {}).flatMap(([name, p]) => pictureIssues(def, look, name, p))];
}
