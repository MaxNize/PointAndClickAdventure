// Browser-Adapter für den Port `SaveStore` (FA-E-21, Engine-Konzept: Schichten). Ein Speicherplatz in localStorage
// unter `SAVE_KEY`. Der Kern liefert und prüft den JSON-Text, der Adapter legt ihn nur ab. localStorage holt er erst beim
// Lesen oder Schreiben: Ist der Speicher gesperrt, wirft schon der Zugriff darauf. Der Fehler geht an den Kern, der
// daraus `save.failed` bzw. `load.failed` (NF-V-03) macht. Das Spiel startet trotzdem.
import type { SaveStore } from "../core/save/saveStore.ts";

/** Schlüssel des Speicherplatzes in localStorage (Asset-Vertrag: Zustand). */
export const SAVE_KEY = "point-and-click-adventure.spielstand";

export function localStorageSave(storage: () => Storage = () => localStorage, key = SAVE_KEY): SaveStore {
  return {
    read: () => storage().getItem(key) ?? undefined,
    write: (text) => storage().setItem(key, text),
  };
}
