// Brett mit `rule: "plan"` (FA-E-74, Asset-Vertrag: Brett): Der Spieler setzt Figuren an Stationen und geht los, auch mit leeren Plätzen.
// Ob ein Stück passt, sagt es gleich beim Legen. Reine Funktionen ohne Laufzeit, auch beide Ansichten fragen hier.
import type { Board, Effect, PlanBoard } from "../schema/index.ts";
import { takes } from "../state/boards.ts";
import { evalCondition, type WorldState } from "../state/conditions.ts";
import { judge, pieceAt, place, type Laid } from "./rules.ts";

/** Ein Stück hat zuletzt einen Platz abgelehnt. `text` ist sein Satz. */
export type Refused = { readonly piece: string; readonly place: string; readonly text: string };

/**
 * Das Brett, wie der Spieler es sieht. Mit `rule: "plan"` fehlen Stücke, deren Bedingung nicht gilt, und die übrigen stehen nach ihrem
 * Namen: So verrät weder die Datei noch eine Lücke, wer wohin gehört. Jedes andere Brett bleibt dasselbe Objekt.
 */
export function shownBoard(def: Board, state: WorldState): Board {
  if (def.rule !== "plan") return def;
  const here = Object.entries(def.pieces).filter(([, { if: when }]) => when === undefined || evalCondition(when, state));
  return { ...def, pieces: Object.fromEntries(here.sort(([, a], [, b]) => a.text.localeCompare(b.text, "de"))) };
}

/** Warum ein Stück nicht auf diesen Platz geht. `undefined`: Es passt. */
export function refusal(def: Board, piece: string, at: string): Refused | undefined {
  if (def.rule !== "plan" || takes(def, piece, at)) return undefined;
  const { refused, refusedAt } = def.pieces[piece]!;
  return { piece, place: at, text: refusedAt?.[at] ?? refused };
}

/** Legt wie `place`. Müsste beim Tauschen das andere Stück auf einen Platz, der es nicht nimmt, wird es frei. */
export const placeOn = (def: Board, laid: Laid, piece: string, to: string | undefined): Laid =>
  Object.entries(place(laid, piece, to)).reduce((now, [id, { place: at }]) => (at === undefined || takes(def, id, at) ? now : place(now, id, undefined)), place(laid, piece, to));

/** Was beim Losgehen läuft: Platz für Platz in der Reihenfolge der Liste, `taken` oder `empty` */
export const planEffects = ({ places, taken, empty }: PlanBoard, laid: Laid): Effect[] =>
  places.flatMap(({ id }) => (pieceAt(laid, id) === undefined ? empty : taken)[id] ?? []);

/** Lässt sich so bestätigen? Losgehen geht immer, sonst darf nichts fehlen. */
export const mayConfirm = (def: Board, laid: Laid): boolean => def.rule === "plan" || judge(def, laid) !== "incomplete";
/** Aufschrift des Knopfs */
export const confirmLabel = (def: Board): string => (def.rule === "plan" ? def.go ?? "Losgehen" : def.confirm ?? "Bestätigen");
/** Zeile für die Ansicht: Die Figur steht meist nicht im Raum, deshalb steht ihr Name davor. */
export const refusedLine = (def: Board, refused: Refused | undefined): string | undefined =>
  refused && `${def.pieces[refused.piece]?.text ?? ""}: „${refused.text}“`;
