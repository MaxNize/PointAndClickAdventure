// Ein Stück auf dem Brett oder in der Ablage: Papierstreifen mit seinem Text. Ist es gewählt und lässt es sich drehen, hängt ein Knopf daran.
import type { LaidPiece } from "../../core/board/rules.ts";
import type { Hand } from "./hand.ts";
import type { Dragging } from "./useDrag.ts";

export type PieceProps = {
  id: string; text: string; /** Name des Platzes */ on?: string | undefined; laid: LaidPiece; turns: number;
  hand: Hand | undefined; drag: Dragging; onPick(piece: string): void; onTurn(piece: string, by: 1 | -1): void;
};

export function Piece({ id, text, on, laid, turns, hand, drag, onPick, onTurn }: PieceProps) {
  const degrees = Math.round((laid.turn * 360) / turns), chosen = hand?.piece === id;
  const name = [text, on, degrees ? `um ${degrees}° gedreht` : undefined].filter(Boolean).join(", ");
  return (
    <span className="board__holder">
      <button type="button" className="board__piece" data-piece={id} data-chosen={chosen || undefined} aria-pressed={chosen && hand.carried} aria-label={name} style={{ rotate: `${degrees}deg` }} onClick={() => onPick(id)} {...drag.handlers(id)}>{text}</button>
      {chosen && turns > 1 && (
        <button type="button" className="board__turn" aria-label="Drehen" onClick={() => onTurn(id, 1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.6-5.4M17 2.5v4.6h-4.6" /></svg>
        </button>
      )}
    </span>
  );
}
