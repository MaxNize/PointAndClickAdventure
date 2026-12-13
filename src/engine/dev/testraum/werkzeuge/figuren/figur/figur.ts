// Werkzeug „Figur“ des Testraums (FA-DEV-17): Auswahl, Hinweise und Fehler je Figur. Reine Funktionen, in Node testbar.
import type { CharacterEntry, ContentIndex } from "../../../../../core/content/load.ts";
import type { ContentError } from "../../../../../core/schema/index.ts";

export type CharacterOption = { id: string; name: string };

/** Alle Figuren des Inhalts nach ID. */
export const characterOptions = (content: ContentIndex): CharacterOption[] =>
  [...content.characters].sort(([a], [b]) => a.localeCompare(b)).map(([id, c]) => ({ id, name: c.def.name }));

/** Hinweise, warum die Figur anders aussieht als im Spiel, z. B. ohne animations.json. */
export function characterNotes(entry: CharacterEntry | undefined): string[] {
  if (!entry) return [];
  const notes: string[] = [];
  if (entry.svg === undefined) notes.push("character.svg fehlt neben character.json. Die Figur ist nicht zu sehen.");
  if (!entry.animations) notes.push("Keine animations.json neben character.json. Die Figur steht und läuft ohne Animation.");
  return notes;
}

/** Fehler des Validators in den Dateien der Figur (`content/characters/<id>/`). */
export const characterErrors = (errors: readonly ContentError[], id: string): ContentError[] =>
  id === "" ? [] : errors.filter((e) => e.file.startsWith(`content/characters/${id}/`));
