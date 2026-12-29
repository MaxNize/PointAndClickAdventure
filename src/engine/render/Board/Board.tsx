// Schlichte Ansicht eines Bretts (FA-E-62, FA-E-68, FA-E-70, FA-E-74, Asset-Vertrag: Brett): Papierstreifen in einer Ablage, Plätze am
// Klickziel oder als Reihe, dahinter bleibt der Raum zu sehen. Der Stand kommt aus dem Kern, hier entstehen nur Befehle. Nichts hier unterscheidet richtig
// von falsch, auch nicht für Vorleser: Gefragt wird nur, ob noch etwas fehlt.
import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type MouseEvent, type WheelEvent } from "react";
import { confirmLabel, mayConfirm, refusedLine, shownBoard } from "../../core/board/plan.ts";
import { pieceAt, type Laid } from "../../core/board/rules.ts";
import { findTarget } from "../../core/interaction/targets.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import type { Board as BoardDef } from "../../core/schema/index.ts";
import { laidOf, turnsIn } from "../../core/state/boards.ts";
import { mayReturn, onDrop, onPiece, onPlace, onTray, wheelSteps, type Hand, type Move } from "./hand.ts";
import { Piece } from "./Piece.tsx";
import { useSpots, type Spots } from "./spots.ts";
import { useDrag } from "./useDrag.ts";
import "./board.css";

type Props = { runtime: Runtime; /** Wo Klickziele im Bild liegen. Ohne liegen alle Plätze als Reihe. */ spots?: Spots | undefined };
const TURN_KEYS: Record<string, 1 | -1> = { q: -1, e: 1 };

/** Ohne Laufzeit (Startraum nie betretbar, NF-V-04) gibt es kein Brett. */
export function Board({ runtime, spots }: { runtime?: Runtime | undefined; spots?: Spots | undefined }) {
  return runtime ? <Watcher runtime={runtime} spots={spots} /> : null;
}

function defOf({ content, state }: Runtime): BoardDef | undefined {
  const def = state.board && content.boards.get(state.board.board)?.def;
  return def && shownBoard(def, state);
}

function Watcher({ runtime, spots }: Props) {
  const subscribe = useCallback((onChange: () => void) => {
    const offs = (["boardOpened", "boardClosed", "flagChanged", "pieceRefused", "say", "sayEnded"] as const).map((type) => runtime.events.on(type, onChange));
    return () => offs.forEach((off) => off());
  }, [runtime]);
  // Der Kern ändert seinen Stand an Ort und Stelle, verglichen wird deshalb der Inhalt.
  useSyncExternalStore(subscribe, () => { const def = defOf(runtime); return def && JSON.stringify([def.id, laidOf(def, runtime.state.flags), runtime.state.speech?.text, runtime.state.board?.refused]); });
  const def = defOf(runtime);
  return def ? <Table key={def.id} runtime={runtime} spots={spots} def={def} /> : null;
}

/** Fenster über allem, solange das Brett offen ist */
function useModal(close: () => void) {
  const box = useRef<HTMLDialogElement>(null);
  // Vor dem Entfernen aus dem Dokument schließen, nur dann kehrt der Fokus von selbst zurück.
  useLayoutEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    dialog.focus();
    return () => dialog.close();
  }, []);
  // `close` kommt verspätet: Im StrictMode öffnet React das Fenster zweimal, dann ist es längst wieder offen.
  const onClose = () => { if (box.current && !box.current.open) close(); };
  return { box, onClose };
}

/** Drehen mit Mausrad, Q und E: das gewählte Stück, mit Tasten zuerst das unter dem Fokus */
function useTurning(runtime: Runtime, turns: number, hand: Hand | undefined) {
  const rest = useRef(0);
  const turn = (piece: string | undefined, by: 1 | -1) => { if (piece !== undefined && turns > 1) runtime.dispatch({ type: "turnPiece", piece, by }); };
  const onWheel = (e: WheelEvent) => {
    const { steps, rest: left } = wheelSteps(rest.current, e);
    rest.current = left;
    for (let i = Math.abs(steps); i > 0; i--) turn(hand?.piece, steps > 0 ? 1 : -1);
  };
  const onKey = (e: KeyboardEvent) => {
    // Esc legt nur das Brett weg, nicht auch noch, was die Figur in der Hand hält.
    if (e.key === "Escape") e.stopPropagation();
    const by = e.ctrlKey || e.altKey || e.metaKey ? undefined : TURN_KEYS[e.key.toLowerCase()];
    if (by) turn((e.target as HTMLElement).dataset.piece ?? hand?.piece, by);
  };
  return { turn, onWheel, onKey };
}

/** Ein Platz heißt nach seinem Klickziel, sonst nach seiner Nummer. */
const placesOf = ({ content, state }: Runtime, { places }: BoardDef, laid: Laid) => places.map(({ id, at }, i) => ({
  id, name: (at !== undefined && findTarget(content, state, at)?.name) || `Platz ${i + 1}`, held: pieceAt(laid, id),
}));

function Buttons({ confirm, missing, turns, onConfirm, onAway }: { confirm: string; /** Es fehlt noch etwas */ missing: boolean; turns: number; onConfirm(): void; onAway(): void }) {
  return (
    <div className="board__buttons">
      <button type="button" className="board__confirm" aria-disabled={missing} onClick={() => { if (!missing) onConfirm(); }}>{confirm}</button>
      <button type="button" className="board__away" onClick={onAway}>Weglegen</button>
      {turns > 1 && <span className="board__keys" aria-hidden="true"><kbd>Q</kbd><kbd>E</kbd> Drehen</span>}
    </div>
  );
}

/** Satz eines Stücks, das nicht auf den Platz passt (FA-E-74). Mit dem nächsten Stück in der Hand geht er weg: So hören Vorleser auch denselben zweimal. */
const Refusal = ({ runtime, def, hand }: { runtime: Runtime; def: BoardDef; hand: Hand | undefined }) => (
  <p className="board__refused" role="status">{hand?.carried ? undefined : refusedLine(def, runtime.state.board?.refused)}</p>
);

function Table({ runtime, spots, def }: Props & { def: BoardDef }) {
  const [hand, setHand] = useState<Hand>(), moved = useRef<string>(undefined);
  const { state } = runtime, laid = laidOf(def, state.flags), turns = turnsIn(def), missing = !mayConfirm(def, laid), { turn, onWheel, onKey } = useTurning(runtime, turns, hand);
  const close = () => void runtime.dispatch({ type: "closeBoard" }), { box, onClose } = useModal(close), atTargets = useSpots(box, def, spots);

  const act = ({ hand: next, lay }: Move) => {
    setHand(next);
    if (!lay) return;
    moved.current = lay.piece;
    runtime.dispatch({ type: "place", ...lay });
  };
  // Mit dem Platz wechselt das Stück sein Element. Wer mit der Tastatur legt, soll nicht von vorn beginnen.
  useLayoutEffect(() => {
    if (moved.current === undefined) return;
    box.current!.querySelector<HTMLElement>(`[data-piece="${CSS.escape(moved.current)}"]`)?.focus();
    moved.current = undefined;
  });
  const drag = useDrag({ grab: (piece) => setHand({ piece, carried: false }), drop: (piece, onto) => act(onDrop(piece, onto)) });

  /** Läuft ein Satz, beendet ihn jeder Klick. Bestätigen zählt erst wieder danach. */
  const onClickFirst = (e: MouseEvent) => {
    if (drag.isTail()) return e.stopPropagation();
    if (!state.board?.running) return;
    runtime.dispatch({ type: "skip", line: true });
    if ((e.target as Element).closest(".board__confirm")) e.stopPropagation();
  };
  const outside = (e: MouseEvent) => { if (e.target === e.currentTarget) setHand(undefined); };

  const piece = (id: string, on?: string) => (
    <Piece key={id} id={id} text={def.pieces[id]!.text} on={on} laid={laid[id]!} turns={turns} hand={hand} drag={drag} onPick={(p) => act(onPiece(hand, laid, p))} onTurn={turn} />
  );
  const all = Object.keys(def.pieces), count = all.length, free = all.filter((id) => laid[id]!.place === undefined);
  return (
    <dialog ref={box} tabIndex={-1} className="board" data-testid="board" data-board={def.id} data-turns={turns > 1 || undefined} data-carry={hand?.carried || undefined} aria-label="Brett" onCancel={(e) => { e.preventDefault(); close(); }} onClose={onClose} onKeyDown={onKey} onWheel={onWheel} onPointerDownCapture={drag.press} onClickCapture={onClickFirst} onClick={outside} onContextMenu={(e) => { e.preventDefault(); setHand(undefined); }}>
      <ol className="board__places" data-at-targets={atTargets || undefined}>
        {placesOf(runtime, def, laid).map(({ id, name, held }) => (
          <li key={id} className="board__place" data-place={id}>
            <span className="board__name" aria-hidden="true">{name}</span>
            {held === undefined ? <button type="button" className="board__slot" aria-label={`${name}, leer`} onClick={() => act(onPlace(hand, id))} /> : piece(held, name)}
          </li>
        ))}
      </ol>
      <div className="board__tray" data-tray="" onClick={(e) => { if (!(e.target as Element).closest("button")) act(onTray(hand, laid)); }}>
        {def.rule === "plan" && <Refusal runtime={runtime} def={def} hand={hand} />}
        <div className="board__pieces" data-many={count > 6 || undefined} style={{ "--count": count } as CSSProperties}>
          {free.map((id) => piece(id))}
          {mayReturn(hand, laid) && <button type="button" className="board__back" onClick={() => act(onTray(hand, laid))}>Zurück in die Ablage</button>}
        </div>
        <Buttons confirm={confirmLabel(def)} missing={missing} turns={turns} onConfirm={() => void runtime.dispatch({ type: "confirmBoard" })} onAway={close} />
      </div>
      {/* Die Sprechblase liegt hinter dem Fenster, Vorleser erreichen sie dort nicht. */}
      <p className="board__said" role="status">{state.speech?.text}</p>
    </dialog>
  );
}
