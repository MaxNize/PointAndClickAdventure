// Inventar für die Anzeige (FA-G-10): liest den Bestand aus dem Zustand der Laufzeit und meldet Änderungen über
// `inventoryChanged`. Für `useSyncExternalStore`: Der Stand gilt sofort beim Einhängen, auch nach Hot Reload oder
// Raumwechsel, React hält keine eigene Kopie der Spiellogik.
import type { Runtime } from "../../core/runtime/runtime.ts";

/** Ein Eintrag je Gegenstand mit Anzahl ≥ 1, in der Reihenfolge, in der der Gegenstand ins Inventar kam. */
export type InventoryEntry = { item: string; count: number };

export type InventorySource = {
  subscribe(onChange: () => void): () => void;
  /** Gleicher Bestand liefert dieselbe Liste, damit React nur bei echten Änderungen neu zeichnet. */
  getSnapshot(): readonly InventoryEntry[];
};

export function inventorySource(runtime: Pick<Runtime, "state" | "events">): InventorySource {
  let cache: { key: string; entries: readonly InventoryEntry[] } = { key: "", entries: [] };
  return {
    subscribe: (onChange) => runtime.events.on("inventoryChanged", onChange),
    getSnapshot() {
      const entries = [...runtime.state.inventory].map(([item, count]) => ({ item, count }));
      const key = entries.map((e) => `${e.item}=${e.count}`).join(" ");
      if (key !== cache.key) cache = { key, entries };
      return cache.entries;
    },
  };
}
