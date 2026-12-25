// Eine Seite im Rezeptbuch (FA-G-03, FA-G-15): Name, Abbildung, Wirkung, Zutaten, Randnotiz und „Herstellen“ mit dem Bestand.
// Ohne Rezept bleibt sie leer, auch wenn dort später ein gesperrtes erscheint. Orte und Größen: layout.ts.
import type { BookPage } from "../../core/recipes/book.ts";
import { BOXES, PAGE, place } from "./layout.ts";
import { Paper } from "./Paper.tsx";
import { Star } from "./Star.tsx";
import { Vessel } from "./Vessel.tsx";

type Props = {
  page: BookPage;
  /** Neu und noch nicht angesehen: Stern vor dem Namen, und die Tinte erscheint erst jetzt. */
  fresh: boolean;
  /** So oft wurde das Rezept hergestellt, seit die Seite aufliegt. */
  crafted: number;
  onCraft(recipe: string): void;
};

export const heldText = (held: number) => (held ? `${held} im Inventar` : "noch nicht im Inventar");

export function RecipePage({ page: { page, recipe, held }, fresh, crafted, onCraft }: Props) {
  const title = `rezept-${page}`;
  return (
    <section className="recipe-page" data-page={page} data-recipe={recipe?.id} data-side={page % 2 ? "left" : "right"} data-inking={fresh || undefined} aria-label={recipe ? undefined : `Seite ${page}, leer`} aria-labelledby={recipe && title}>
      <Paper seed={page} w={PAGE.w} h={PAGE.h} gutter />
      {recipe && (
        <>
          {fresh && <Star style={place(BOXES.star)} />}
          <h2 id={title} className="recipe-page__name" style={place(BOXES.name)}>{recipe.name}</h2>
          <Vessel full={held > 0} crafted={crafted} />
          <p className="recipe-page__summary" style={place(BOXES.summary)}>{recipe.summary}</p>
          {recipe.note && <p className="recipe-page__note" style={place(BOXES.note)}>{recipe.note}</p>}
          <div key={`zutaten-${crafted}`} className="recipe-page__ingredients" data-crafted={crafted > 0 || undefined} style={place(BOXES.ingredients)}>
            <h3>Zutaten</h3>
            <ul>{recipe.ingredients.map((text, i) => <li key={i} style={{ animationDelay: `${i * 0.13}s` }}>{text}</li>)}</ul>
          </div>
          <button type="button" className="recipe-page__craft" data-craft={recipe.id} aria-label={`${recipe.name} herstellen`} style={place(BOXES.craft)} onClick={() => onCraft(recipe.id)}>Herstellen</button>
          <p className="recipe-page__held" data-held={held} style={place(BOXES.held)}>{heldText(held)}</p>
        </>
      )}
      <span className="recipe-page__number" aria-hidden="true" style={place(BOXES.number)}>{page}</span>
    </section>
  );
}
