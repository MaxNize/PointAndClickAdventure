// Stand eines Bretts (FA-E-68, Asset-Vertrag: Brett). Er steckt in Flags, die nur der Kern setzt: `board.<brett>.at.<stück>.<platz>`,
// `turn.<stück>.<n>` ab einem Drehschritt, je Fehler `wrong.<n>` (sie sammeln sich an), `limit` und `solved`. So bleibt das Format
// des Spielstands gleich, und Bedingungen lesen den Stand wie jedes andere Flag. Ob das Brett offen ist, steht nur in `GameState.board`.
import type { Laid, LaidPiece } from "../board/rules.ts";
import type { Board, SolveBoard } from "../schema/index.ts";

type Flags = ReadonlySet<string>;

export const boardPrefix = (board: string): string => `board.${board}.`;
const atFlag = (board: string, piece: string, place: string) => `${boardPrefix(board)}at.${piece}.${place}`;
const turnFlag = (board: string, piece: string, n: number) => `${boardPrefix(board)}turn.${piece}.${n}`;
export const wrongFlag = (board: string, n: number): string => `${boardPrefix(board)}wrong.${n}`;
/** Die Folgen der Grenze liefen schon. Nur ohne `limit.reset`, mit `reset` beginnt das Brett dabei von vorn. */
export const limitFlag = (board: string): string => `${boardPrefix(board)}limit`;
export const solvedFlag = (board: string): string => `${boardPrefix(board)}solved`;

const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
/** Drehschritte einer ganzen Umdrehung, 1: Nichts lässt sich drehen */
export const turnsIn = (def: Board): number => (def.rule === "plan" ? 1 : def.turns ?? 1);
const turnsOf = (def: Board) => upTo(turnsIn(def) - 1);
/** Nimmt der Platz dieses Stück? Nur mit `rule: "plan"` lehnt einer ab (FA-E-74). */
export const takes = (def: Board, piece: string, place: string): boolean => def.rule !== "plan" || def.places.some(({ id, accepts }) => id === place && accepts.includes(piece));
/** Bis hierher zählen Fehler, danach nicht weiter */
export const mostWrong = ({ limit }: Pick<SolveBoard, "limit">): number => limit?.count ?? 1;

/** Flags dafür, wo die Stücke liegen und wie */
export const layFlags = (def: Board): string[] =>
  Object.keys(def.pieces).flatMap((piece) => [...def.places.flatMap(({ id }) => (takes(def, piece, id) ? [atFlag(def.id, piece, id)] : [])), ...turnsOf(def).map((n) => turnFlag(def.id, piece, n))]);
export const wrongFlags = (def: Pick<SolveBoard, "id" | "limit">): string[] => upTo(mostWrong(def)).map((n) => wrongFlag(def.id, n));
/** Alle Flags des Bretts */
export const boardFlags = (def: Board): string[] =>
  [...layFlags(def), ...(def.rule === "plan" ? [] : [...wrongFlags(def), ...(def.limit && !def.limit.reset ? [limitFlag(def.id)] : [])]), solvedFlag(def.id)];

/** Gezählte Fehler */
export const wrongCount = (def: Pick<SolveBoard, "id" | "limit">, flags: Flags): number =>
  wrongFlags(def).reduce((last, flag, i) => (flags.has(flag) ? i + 1 : last), 0);

/**
 * Lage aus den Flags, auch aus einem Spielstand mit älterem Inhalt: Unbekannte Stücke und Plätze zählen nicht, bei zwei Plätzen gilt
 * der erste der Liste, und ein belegter Platz nimmt kein zweites Stück. Ein Platz, der das Stück nicht mehr nimmt, zählt auch nicht.
 */
export function laidOf(def: Board, flags: Flags): Laid {
  const taken = new Set<string>();
  return Object.fromEntries(Object.keys(def.pieces).map((piece): [string, LaidPiece] => {
    const place = def.places.find(({ id }) => flags.has(atFlag(def.id, piece, id)) && takes(def, piece, id))?.id, turn = turnsOf(def).find((n) => flags.has(turnFlag(def.id, piece, n))) ?? 0;
    if (place === undefined || taken.has(place)) return [piece, { turn }];
    taken.add(place);
    return [piece, { place, turn }];
  }));
}

/** Was sich an den Flags ändert, damit genau diese Lage gilt. Erst `off` löschen, dann `on` setzen: Nie liegt ein Stück an zwei Orten. */
export function changesTo(def: Board, flags: Flags, laid: Laid): { off: string[]; on: string[] } {
  const want = new Set(Object.entries(laid).flatMap(([piece, { place, turn }]) =>
    [...(place === undefined ? [] : [atFlag(def.id, piece, place)]), ...(turn === 0 ? [] : [turnFlag(def.id, piece, turn)])]));
  const lay = [`${boardPrefix(def.id)}at.`, `${boardPrefix(def.id)}turn.`];
  return { off: [...flags].filter((f) => !want.has(f) && lay.some((prefix) => f.startsWith(prefix))), on: [...want].filter((f) => !flags.has(f)) };
}
