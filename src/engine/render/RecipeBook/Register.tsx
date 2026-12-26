// Register am linken Buchrand: die Namen der freigeschalteten Rezepte, ein Klick schlägt die Seite auf. Es kommt erst mit der
// zweiten Doppelseite. Gesperrte Rezepte fehlen ganz, auch eine Lücke gibt es nicht.
import type { BookControl, BookView } from "./bookControl.ts";
import { Paper } from "./Paper.tsx";
import { Star } from "./Star.tsx";

export function Register({ control, view: { pages, first, span, fresh } }: { control: BookControl; view: BookView }) {
  if (pages.length <= 2) return null;
  return (
    <nav className="recipe-register" aria-label="Register" data-testid="recipe-register">
      <Paper seed={91} w={250} h={760} />
      <ul>
        {pages.flatMap(({ page, recipe }) => recipe ? [
          <li key={recipe.id}>
            <button type="button" data-register={recipe.id} aria-current={(page >= first && page < first + span) || undefined} onClick={() => control.turnTo(page)}>
              {fresh.has(recipe.id) && <Star />}{recipe.name}
            </button>
          </li>,
        ] : [])}
      </ul>
    </nav>
  );
}
