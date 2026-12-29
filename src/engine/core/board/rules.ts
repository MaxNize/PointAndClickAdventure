// Regeln eines Bretts (FA-E-62, FA-E-68, FA-E-70): Stücke liegen auf Plätzen, jedes in einer von mehreren Drehungen. Wo ein Stück dazwischen liegt, ist
// nur Bild und steht nicht hier. Reine Funktionen ohne Laufzeit: Eine Lage geht hinein, eine neue kommt heraus.

/** Wo ein Stück liegt. Ohne `place` liegt es neben dem Brett. `turn` zählt Drehschritte im Uhrzeigersinn, 0 ist aufrecht. */
export type LaidPiece = { readonly place?: string; readonly turn: number };
export type Laid = Readonly<Record<string, LaidPiece>>;

export type BoardRules = {
  readonly pieces: Readonly<Record<string, object>>;
  /** Die Reihenfolge der Liste ist die Reihenfolge beim Ordnen. */
  readonly places: readonly { readonly id: string }[];
  /** Je Platz ein Stück, `turn` ohne Angabe 0. Ein Platz ohne Eintrag muss leer bleiben. */
  readonly solution: Readonly<Record<string, { readonly piece: string; readonly turn?: number | undefined }>>;
};
export type Verdict = "incomplete" | "solved" | "wrong";

const moved = ({ turn }: LaidPiece, place: string | undefined): LaidPiece => (place === undefined ? { turn } : { place, turn });

/** Welches Stück auf einem Platz liegt */
export const pieceAt = (laid: Laid, place: string): string | undefined => Object.keys(laid).find((piece) => laid[piece]!.place === place);

/** Legt ein Stück auf einen Platz, ohne `to` neben das Brett. Liegt dort schon eines, tauschen beide. Ein unbekanntes Stück ändert nichts. */
export function place(laid: Laid, piece: string, to: string | undefined): Laid {
  const own = laid[piece];
  if (!own || own.place === to) return laid;
  const other = to === undefined ? undefined : pieceAt(laid, to);
  return { ...laid, ...(other !== undefined && { [other]: moved(laid[other]!, own.place) }), [piece]: moved(own, to) };
}

/** Dreht ein Stück um einen Schritt, egal wo es liegt. `turns`: Schritte einer ganzen Umdrehung */
export function turn(laid: Laid, piece: string, by: 1 | -1, turns: number): Laid {
  const own = laid[piece];
  return own ? { ...laid, [piece]: { ...own, turn: (own.turn + by + turns) % turns } } : laid;
}

/** Fehlt ein Stück, ist noch nichts entschieden. Sagt nie, welches falsch liegt. */
export function judge(board: BoardRules, laid: Laid): Verdict {
  const wanted = Object.entries(board.solution);
  if (Object.values(laid).filter((p) => p.place !== undefined).length < wanted.length) return "incomplete";
  return board.places.every(({ id }) => fits(board, laid, id)) && wanted.every(([at]) => fits(board, laid, at)) ? "solved" : "wrong";
}

/** Liegt auf diesem Platz genau das, was dorthin gehört? Ohne Eintrag in der Lösung: nichts. */
function fits({ solution }: BoardRules, laid: Laid, at: string): boolean {
  const piece = pieceAt(laid, at), wanted = solution[at];
  return piece === wanted?.piece && (piece === undefined || laid[piece]!.turn === (wanted?.turn ?? 0));
}

/** Die Lage nach einem Fehler mit `after: "prefix"`: Alles ab dem ersten falschen Platz liegt wieder daneben (FA-E-70). */
export function keepPrefix(board: BoardRules, laid: Laid): Laid {
  const wrong = board.places.findIndex(({ id }) => !fits(board, laid, id));
  return wrong < 0 ? laid : board.places.slice(wrong).reduce((now, { id }) => { const piece = pieceAt(now, id); return piece === undefined ? now : place(now, piece, undefined); }, laid);
}
