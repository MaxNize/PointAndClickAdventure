// Rezeptbuch (FA-G-01, FA-G-03, FA-G-15): Knopf neben dem Inventar und aufgeschlagene Doppelseite. Beides gibt es erst mit dem
// ersten freigeschalteten Rezept. „Herstellen“ schickt `craft`, gezeigt wird das Ergebnis erst mit dem Ereignis `crafted`.
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent } from "react";
import type { Runtime } from "../../core/runtime/runtime.ts";
import type { BookControl, BookView } from "./bookControl.ts";
import type { BookStage } from "./bookStage.ts";
import { heldText, RecipePage } from "./RecipePage.tsx";
import { Register } from "./Register.tsx";
import { useBookControl } from "./useBookControl.ts";
import "./recipeBook.css";

type Props = {
  /** Ohne Laufzeit (Startraum nie betretbar, NF-V-04) gibt es kein Buch. */
  runtime?: Runtime | undefined;
  /** Zusätzliche Bedingung zum Öffnen, z. B. dass der Titel weg ist. Muss über das Rendern hinweg dieselbe Funktion bleiben. */
  ready?: () => boolean;
  /** Hält die Uhr des Spiels an, solange das Buch offen ist. Muss dieselbe Funktion bleiben. */
  hold?: () => () => void;
  /** Zeigt das Buch anders als mit dieser Doppelseite, z. B. in 3D. Muss dasselbe Objekt bleiben. */
  stage?: BookStage | undefined;
};

export function RecipeBook({ runtime, ...gate }: Props) {
  return runtime ? <Book runtime={runtime} {...gate} /> : null;
}

function Book({ runtime, stage, ...gate }: Props & { runtime: Runtime }) {
  const [control, view] = useBookControl(runtime, gate);
  if (view.pages.length === 0) return null;
  return (
    <>
      <BookButton control={control} news={view.pages.flatMap(({ recipe }) => (recipe && view.fresh.has(recipe.id) ? [recipe.name] : []))} />
      {view.open && <OpenBook control={control} view={view} stage={stage} />}
    </>
  );
}

function BookButton({ control, news }: { control: BookControl; news: readonly string[] }) {
  const hint = news.length ? `${news.length > 1 ? "Neue Rezepte" : "Neues Rezept"}: ${news.join(", ")}` : "";
  return (
    <div className="recipe-book-button">
      <button type="button" data-testid="recipe-book-button" data-news={news.length || undefined} aria-label="Rezeptbuch" aria-haspopup="dialog" title="Rezeptbuch (R)" onClick={control.toggle}>
        <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" /><path d="M24 6.5 39 33H9z" /><circle cx="24" cy="24.5" r="6.5" /></svg>
      </button>
      <span role="status" data-testid="recipe-book-news">{hint && <span key={hint}>{hint}</span>}</span>
    </div>
  );
}

/** Gezeichnete Ecke, die sich vom Blatt löst */
function Corner({ by, control, hidden }: { by: 1 | -1; control: BookControl; hidden: boolean }) {
  return (
    <button type="button" className="recipe-book__turn" data-turn={by > 0 ? "on" : "back"} aria-label={by > 0 ? "Weiterblättern" : "Zurückblättern"} hidden={hidden} onClick={() => control.turn(by)}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path className="recipe-book__under" d="M100 8 8 100h92z" /><path className="recipe-book__fold" d="M100 8C74 16 52 20 34 26c4 24 0 50-26 74 34-26 66-58 92-92z" />
        <path className="recipe-book__crease" d="M92 18C66 50 44 72 18 92M84 20C70 24 58 27 48 30M76 30C66 33 58 35 51 37M66 42c-6 2-10 3-14 4" />
      </svg>
    </button>
  );
}

const TURNS: Record<string, 1 | -1> = { ArrowRight: 1, ArrowLeft: -1 };

function OpenBook({ control, view, stage }: { control: BookControl; view: BookView; stage?: BookStage | undefined }) {
  const { pages, first, span, crafted, byItself } = view, box = useRef<HTMLDialogElement>(null);

  // Vor dem Entfernen aus dem Dokument schließen, nur dann kehrt der Fokus von selbst zurück.
  useLayoutEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  // Nach jedem Rendern steht die Doppelseite, erst dann kann die Bühne sie ablesen.
  useLayoutEffect(() => stage?.show(box.current!, view), [stage, view]);
  useLayoutEffect(() => () => stage?.hide(), [stage]);
  // Nach dem Öffnen und Umblättern liegt der Fokus auf „Herstellen“, außer das Buch kam von selbst (bookControl.ts: byItself).
  useEffect(() => {
    const dialog = box.current!;
    (byItself ? dialog : (dialog.querySelector<HTMLElement>("[data-craft]") ?? dialog)).focus();
  }, [first, byItself]);

  const onKey = (e: KeyboardEvent) => {
    // Esc schließt nur das Buch. Was die Figur in der Hand hält, legt es nicht auch noch weg (useHeldItem hört am Fenster zu).
    if (e.key === "Escape") e.stopPropagation();
    // Gehaltene Eingabetaste: einmal gedrückt, einmal hergestellt.
    if (e.key === "Enter" && e.repeat) e.preventDefault();
    stage?.skip(); // jede Taste kürzt ab, was gerade läuft
    const by = TURNS[e.key];
    if (!by) return;
    e.preventDefault();
    control.turn(by);
  };
  // Neben dem Buch liegt nur das Fenster selbst.
  const outside = (e: MouseEvent) => { if (e.target === e.currentTarget && !stage?.skip()) control.dismiss(); };
  // `close` kommt verspätet: Im StrictMode öffnet React das Fenster zweimal, dann ist es längst wieder offen.
  const onClose = () => { if (!box.current?.open) control.close(); };
  const made = crafted && pages.find((p) => p.recipe?.id === crafted.recipe);
  return (
    <dialog ref={box} tabIndex={-1} className="recipe-book" data-testid="recipe-book" data-single={span === 1 || undefined} data-register={pages.length > 2 || undefined} aria-label="Rezeptbuch" onCancel={(e) => { e.preventDefault(); control.close(); }} onClose={onClose} onKeyDown={onKey} onClick={outside} onContextMenu={(e) => { e.preventDefault(); control.dismiss(); }}>
      <div className="recipe-book__body">
        <div className="recipe-book__pages">
          {pages.slice(first - 1, first - 1 + span).map((p) => (
            <RecipePage key={p.page} page={p} fresh={p.recipe !== undefined && view.fresh.has(p.recipe.id)} crafted={crafted && crafted.recipe === p.recipe?.id ? crafted.times : 0} onCraft={control.craft} />
          ))}
          <Corner by={-1} control={control} hidden={first === 1} />
          <Corner by={1} control={control} hidden={first + span > pages.length} />
        </div>
        <Register control={control} view={view} />
      </div>
      <p className="recipe-book__keys">
        <button type="button" aria-label="Rezeptbuch schließen" onClick={control.close}><kbd>R</kbd><kbd>Esc</kbd> Schließen</button>
        {pages.length > span && <span aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> Umblättern</span>}
        <span aria-hidden="true"><kbd>Eingabe</kbd> Herstellen</span>
      </p>
      <p className="recipe-book__said" role="status" data-testid="recipe-book-status" data-refused={view.refused || undefined}>
        {made?.recipe && `${made.recipe.name} hergestellt, ${heldText(made.held)}.`}
        {view.refused && "Das geht gerade nicht."}
      </p>
    </dialog>
  );
}
