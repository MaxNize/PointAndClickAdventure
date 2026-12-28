// Umblättern im aufgeschlagenen Buch: gezeichnete Ecke und Pfeiltasten, für Rezeptbuch und lesbare Bücher.

/** Taste → Richtung */
export const TURN_KEYS: Readonly<Record<string, 1 | -1>> = { ArrowRight: 1, ArrowLeft: -1 };

/** Gezeichnete Ecke, die sich vom Blatt löst */
export function Corner({ by, onTurn, hidden }: { by: 1 | -1; onTurn(by: 1 | -1): void; hidden: boolean }) {
  return (
    <button type="button" className="recipe-book__turn" data-turn={by > 0 ? "on" : "back"} aria-label={by > 0 ? "Weiterblättern" : "Zurückblättern"} hidden={hidden} onClick={() => onTurn(by)}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path className="recipe-book__under" d="M100 8 8 100h92z" /><path className="recipe-book__fold" d="M100 8C74 16 52 20 34 26c4 24 0 50-26 74 34-26 66-58 92-92z" />
        <path className="recipe-book__crease" d="M92 18C66 50 44 72 18 92M84 20C70 24 58 27 48 30M76 30C66 33 58 35 51 37M66 42c-6 2-10 3-14 4" />
      </svg>
    </button>
  );
}
