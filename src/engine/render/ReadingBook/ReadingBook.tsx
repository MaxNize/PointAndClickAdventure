// Lesbares Buch (FA-E-78): schlichte Doppelseite auf dem Papier des Rezeptbuchs, dessen Stylesheet sie mitbenutzt. Was offen ist,
// sagt der Kern (`state.book`), hier entstehen nur Befehle. Anders als das Rezeptbuch in 3D hält dieses Buch die Uhr des Spiels nie an.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent } from "react";
import { readBook } from "../../core/books/book.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import type { Book } from "../../core/schema/index.ts";
import { IMPATIENT_MS } from "../RecipeBook/bookControl.ts";
import { Corner, TURN_KEYS } from "../RecipeBook/Corner.tsx";
import { NARROW } from "../RecipeBook/useBookControl.ts";
import { ReadingPage } from "./ReadingPage.tsx";
import { firstOf, stepsTo, type Span } from "./spread.ts";
import "../RecipeBook/recipeBook.css";
import "./readingBook.css";

/** Ohne Laufzeit (Startraum nie betretbar, NF-V-04) gibt es kein Buch. */
export function ReadingBook({ runtime }: { runtime?: Runtime | undefined }) {
  return runtime ? <Reader runtime={runtime} /> : null;
}

function Reader({ runtime }: { runtime: Runtime }) {
  const subscribe = useCallback((onChange: () => void) => {
    const offs = (["bookOpened", "pageTurned", "bookClosed"] as const).map((type) => runtime.events.on(type, onChange));
    return () => offs.forEach((off) => off());
  }, [runtime]);
  useSyncExternalStore(subscribe, () => runtime.state.book);
  const open = readBook(runtime.content, runtime.state);
  return open ? <Spread key={open.def.id} runtime={runtime} {...open} /> : null;
}

function useSpan(): Span {
  const [narrow] = useState(() => matchMedia(NARROW));
  const subscribe = useCallback((onChange: () => void) => { narrow.addEventListener("change", onChange); return () => narrow.removeEventListener("change", onChange); }, [narrow]);
  return useSyncExternalStore(subscribe, () => narrow.matches) ? 1 : 2;
}

function Spread({ runtime, def, page }: { runtime: Runtime; def: Book; page: number }) {
  const box = useRef<HTMLDialogElement>(null), openedAt = useRef(0), span = useSpan();
  const { title, pages } = def, first = firstOf(page, span), steps = (by: 1 | -1) => stepsTo(by, page, pages.length, span);
  // Vor dem Entfernen aus dem Dokument schließen, nur dann kehrt der Fokus von selbst zurück.
  useLayoutEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    openedAt.current = performance.now();
    return () => dialog.close();
  }, []);
  // Eine Ecke verschwindet auf der letzten Seite mitsamt dem Fokus, die Pfeiltasten brauchen ihn.
  useEffect(() => box.current!.focus(), [first]);

  const close = () => void runtime.dispatch({ type: "closeBook" });
  const turn = (by: 1 | -1) => { for (let i = steps(by); i > 0; i--) runtime.dispatch({ type: "turnPage", by }); };
  // Gleich nach dem Aufschlagen gilt ein Klick noch dem Satz davor.
  const dismiss = () => { if (performance.now() - openedAt.current >= IMPATIENT_MS) close(); };
  const onKey = (e: KeyboardEvent) => {
    // Esc schließt nur das Buch. Was die Figur in der Hand hält, legt es nicht auch noch weg.
    if (e.key === "Escape") e.stopPropagation();
    const by = TURN_KEYS[e.key];
    if (!by) return;
    e.preventDefault();
    turn(by);
  };
  const outside = (e: MouseEvent) => { if (e.target === e.currentTarget) dismiss(); };
  // `close` kommt verspätet: Im StrictMode öffnet React das Fenster zweimal, dann ist es längst wieder offen.
  const onClose = () => { if (box.current && !box.current.open) close(); };
  return (
    <dialog ref={box} tabIndex={-1} className="recipe-book reading-book" data-testid="reading-book" data-book={def.id} data-single={span === 1 || undefined} aria-label={title} onCancel={(e) => { e.preventDefault(); close(); }} onClose={onClose} onKeyDown={onKey} onClick={outside} onContextMenu={(e) => { e.preventDefault(); dismiss(); }}>
      <div className="recipe-book__body">
        <div className="recipe-book__pages">
          {Array.from({ length: span }, (_, i) => <ReadingPage key={first + i} index={first + i} title={title} page={pages[first + i]} />)}
          <Corner by={-1} onTurn={turn} hidden={!steps(-1)} />
          <Corner by={1} onTurn={turn} hidden={!steps(1)} />
        </div>
      </div>
      <p className="recipe-book__keys">
        <button type="button" aria-label="Buch schließen" onClick={close}><kbd>Esc</kbd> Schließen</button>
        {pages.length > span && <span aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> Umblättern</span>}
      </p>
    </dialog>
  );
}
