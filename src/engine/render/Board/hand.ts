// Was ein Klick auf dem Brett bedeutet (FA-E-68): erst ein Stück wählen, dann den Platz. Reine Entscheidung ohne Browser. Hier steht
// nichts über richtig oder falsch, das weiß nur der Kern.
import type { Laid } from "../../core/board/rules.ts";

/** Gewähltes Stück. `carried`: Der nächste Klick auf einen Platz legt es dorthin. Danach bleibt es gewählt und lässt sich drehen. */
export type Hand = { readonly piece: string; readonly carried: boolean };
/** `lay`: Befehl `place`, `null` legt neben das Brett */
export type Move = { readonly hand: Hand | undefined; readonly lay?: { readonly piece: string; readonly place: string | null } };

const put = (piece: string, place: string | null): Move => ({ hand: { piece, carried: false }, lay: { piece, place } });

/** Mit einem Stück in der Hand ist ein belegter Platz ein Ziel wie jeder andere: Beide tauschen. */
export function onPiece(hand: Hand | undefined, laid: Laid, piece: string): Move {
  if (hand?.carried && hand.piece === piece) return { hand: undefined };
  const at = laid[piece]?.place;
  return hand?.carried && at !== undefined ? put(hand.piece, at) : { hand: { piece, carried: true } };
}

export const onPlace = (hand: Hand | undefined, place: string): Move => (hand?.carried ? put(hand.piece, place) : { hand });

/** Klick auf die Ablage: Ein getragenes Stück vom Brett kommt zurück, sonst ist nichts mehr gewählt. */
export const onTray = (hand: Hand | undefined, laid: Laid): Move => (hand && mayReturn(hand, laid) ? put(hand.piece, null) : { hand: undefined });
export const mayReturn = (hand: Hand | undefined, laid: Laid): boolean => !!hand?.carried && laid[hand.piece]?.place !== undefined;

/** Losgelassen nach dem Ziehen. `onto` fehlt: neben allem, das Stück bleibt, wo es war. */
export const onDrop = (piece: string, onto: string | null | undefined): Move => (onto === undefined ? { hand: { piece, carried: false } } : put(piece, onto));

const NOTCH = 100, LINE = 33;
/** Mausrad: volle Rasten werden Drehschritte, der Rest zählt beim nächsten Mal weiter. Ein Touchpad meldet viele kleine Wege. */
export function wheelSteps(rest: number, { deltaY, deltaMode }: Pick<WheelEvent, "deltaY" | "deltaMode">): { steps: number; rest: number } {
  const way = deltaY * (deltaMode === 0 ? 1 : LINE), all = Math.sign(rest) === -Math.sign(way) ? way : rest + way, steps = Math.trunc(all / NOTCH) + 0;
  return { steps, rest: all - steps * NOTCH };
}
