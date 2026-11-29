// Einträge der Figuren-Vorschau (FA-DEV-15): jede definierte Kombination aus Animation und Ansicht in animations.json.
// Ansichten sind je Animation optional (z. B. `talk` ohne `back`). Reine Funktion, in Node testbar.
import type { View } from "../../core/scene/view.ts";
import type { Animations } from "../../core/schema/index.ts";

export const VIEWS: readonly View[] = ["side", "front", "back"];

export type PreviewEntry = { animation: string; view: View };

/** Einträge in der Reihenfolge der Datei, je Animation in der Reihenfolge side, front, back. */
export function previewEntries(animations: Animations | undefined): PreviewEntry[] {
  return Object.entries(animations ?? {}).flatMap(([animation, a]) =>
    VIEWS.filter((view) => a.views[view] !== undefined).map((view) => ({ animation, view })),
  );
}
