// Eine Seite im lesbaren Buch (FA-E-78): Titel, Text in Absätzen, Randbemerkung und Seitenzahl auf dem Papier des Rezeptbuchs.
import type { Book } from "../../core/schema/index.ts";
import { BOXES as RECIPE, PAGE, place } from "../RecipeBook/layout.ts";
import { Paper } from "../RecipeBook/Paper.tsx";

/** Orte wie in RecipeBook/layout.ts. `text` fasst 600 Zeichen, so viele erlaubt der Vertrag (core/schema/book.ts). */
const BOXES = {
  title: { x: 64, y: 50, w: 672, h: 36, size: 26 },
  text: { x: 64, y: 112, w: 672, h: 622, size: 31 },
  note: { x: 64, y: 752, w: 672, h: 40, size: 26 },
} as const;

type Props = { /** Stelle in `pages`, ab 0 */ index: number; title: string; /** Fehlt nach der letzten Seite: Dann ist das Blatt leer */ page: Book["pages"][number] | undefined };

export function ReadingPage({ index, title, page }: Props) {
  return (
    <section className="recipe-page reading-page" data-page={page?.label} data-side={index % 2 ? "right" : "left"} aria-label={page ? `Seite ${page.label}` : undefined} aria-hidden={!page || undefined}>
      <Paper seed={index + 1} w={PAGE.w} h={PAGE.h} gutter />
      {page && (
        <>
          <p className="reading-page__title" aria-hidden="true" style={place(BOXES.title)}>{title}</p>
          <div className="reading-page__text" style={place(BOXES.text)}>{page.text.split("\n").map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>
          {page.note && <p className="recipe-page__note" style={place(BOXES.note)}>{page.note}</p>}
          <span className="recipe-page__number" aria-hidden="true" style={place(RECIPE.number)}>{page.label}</span>
        </>
      )}
    </section>
  );
}
