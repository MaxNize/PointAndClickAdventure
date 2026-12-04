// Eingabe auf Interaktionsziele (FA-E-05, FA-E-06, Engine-Konzept: Eingabe und Kontextmenü). Reine Funktionen: Die
// Darstellung fragt hier, was ein Linksklick bedeutet und was das Kontextmenü zeigt, und schickt danach Befehle.
import type { ContentIndex } from "../content/load.ts";
import type { Command } from "../runtime/commands.ts";
import type { Point } from "../schema/index.ts";
import { findTarget, VERBS, type InteractionTarget, type TargetState, type Verb } from "./targets.ts";

/** Beschriftung im Kontextmenü (Asset-Vertrag: Aktionen, Spalte „Im Menü“). */
export const VERB_LABELS: Readonly<Record<Verb, string>> = {
  look: "Ansehen",
  take: "Nehmen",
  use: "Benutzen",
  open: "Öffnen",
  talk: "Reden",
};
export const ITEM_LABELS = { useItem: "Gegenstand benutzen …", give: "Geben …" } as const;

export type MenuEntry =
  /** Verb des Ziels, Auswahl schickt `interact` */
  | { kind: "verb"; verb: Verb; label: string }
  /** Gegenstand anwenden, bei Figuren geben. Danach folgt die Auswahl (`itemPicks`), dann `useItem` (FA-E-14). */
  | { kind: "item"; action: keyof typeof ITEM_LABELS; label: string };

export type Menu = { target: string; title: string; entries: MenuEntry[] };

const hasItems = (state: TargetState) => [...state.inventory.values()].some((count) => count > 0);

/**
 * Einträge des Kontextmenüs: „Ansehen“, dann die übrigen Verben des Ziels in der Reihenfolge des Vertrags, dann bei
 * nichtleerem Inventar „Gegenstand benutzen …“ bzw. bei Figuren „Geben …“. Der Gegenstands-Eintrag steht immer da,
 * auch ohne passende Aktion, damit das Menü keine Lösung verrät (P-02).
 */
export function menuEntries(target: InteractionTarget, state: TargetState): MenuEntry[] {
  const entries: MenuEntry[] = VERBS.filter((verb) => target.verbs[verb] !== undefined).map((verb) => ({
    kind: "verb",
    verb,
    label: VERB_LABELS[verb],
  }));
  if (!hasItems(state)) return entries;
  const action = target.kind === "character" ? "give" : "useItem";
  return [...entries, { kind: "item", action, label: ITEM_LABELS[action] }];
}

/** Kontextmenü für das Ziel `id` im aktuellen Raum oder `undefined`, wenn es dort kein sichtbares Ziel `id` gibt. */
export function menuFor(content: ContentIndex, state: TargetState, id: string): Menu | undefined {
  const target = findTarget(content, state, id);
  return target && { target: id, title: target.name, entries: menuEntries(target, state) };
}

/**
 * Befehl für einen Linksklick auf `point` (viewBox-Einheiten), `id` ist das getroffene Interaktionsziel. Auf einen
 * Ausgang `exit(target)`: hinlaufen, dann Raumwechsel (FA-E-16). Auf ein anderes Ziel läuft die Figur zu dessen
 * `walkTo`-Punkt, sonst zum Klickpunkt.
 */
export function clickCommand(content: ContentIndex, state: TargetState, id: string | undefined, point: Point): Command {
  const target = id === undefined ? undefined : findTarget(content, state, id);
  if (!target) return { type: "walkTo", point };
  if (target.exit) return { type: "exit", target: target.id };
  return { type: "walkTo", point: [target.walkTo.x, target.walkTo.y] };
}
