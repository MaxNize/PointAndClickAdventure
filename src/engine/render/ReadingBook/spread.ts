// Welche Seiten eines lesbaren Buchs aufliegen (FA-E-78). Der Kern zählt einzelne Seiten, wie viele nebeneinander passen, weiß nur
// die Darstellung: zwei, im schmalen Fenster eine. Seiten zählen hier wie in `state.book` ab 0.
export type Span = 1 | 2;

/** Erste aufliegende Seite. Mit zweien immer die linke. */
export const firstOf = (page: number, span: Span) => (span === 2 ? page - (page % 2) : page);

/** So oft muss `turnPage(by)` laufen, bis die nächste oder vorige Doppelseite aufliegt. 0: Es gibt keine. */
export function stepsTo(by: 1 | -1, page: number, count: number, span: Span): number {
  const target = firstOf(page, span) + by * span;
  return target < 0 || target >= count ? 0 : Math.abs(target - page);
}
