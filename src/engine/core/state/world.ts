// Änderungen an Flags und Inventar (FA-E-17, Engine-Konzept: Befehle und Ereignisse). Der eine Punkt, an dem Flags
// und Inventar zur Laufzeit wechseln: Effekte, DEV-Testzugang und Laufzeit gehen alle hierüber. Jede echte Änderung
// läuft durch `around`. Dort docken Folgen an, die den Zustand vorher und nachher vergleichen (z. B. Raumteile, FA-E-23).
// Jeder Erhalt eines Gegenstands (`addItem`, `pickUp`, später `craft`) läuft über `addItem`. Dort gilt die Höchstmenge
// der Questgegenstände (FA-G-07).
import type { EngineEvents, EventBus } from "../runtime/events.ts";
import type { WorldState } from "./conditions.ts";

/** Veränderbarer Teil des Spielzustands, den `World` ändert. `GameState` erfüllt ihn. */
export type MutableWorldState = WorldState & { flags: Set<string>; inventory: Map<string, number> };

/** Umschließt jede echte Änderung: muss `apply` genau einmal aufrufen und darf davor und danach vergleichen. */
export type ChangeWrapper = (apply: () => void) => void;

/** Höchstmenge eines Gegenstands (`maxCount` aus item.json), `undefined` heißt unbegrenzt. */
export type MaxCountOf = (item: string) => number | undefined;

export type World = {
  /** Setzt (`on`, Vorgabe) oder löscht ein Flag. Meldet `flagChanged`, wenn es wechselt. */
  setFlag(flag: string, on?: boolean): void;
  /**
   * Erhöht die Anzahl um 1 und meldet `inventoryChanged`. Hat der Gegenstand seine Höchstmenge erreicht, bleibt der
   * Bestand, und es kommt das Ereignis `error` mit `inventory.quest-limit` (FA-G-07).
   */
  addItem(item: string): void;
  /** Senkt die Anzahl um 1 und meldet `inventoryChanged`. Bei 0 fällt der Eintrag weg. Ohne Exemplar passiert nichts. */
  removeItem(item: string): void;
};

export function createWorld(
  state: MutableWorldState,
  events: EventBus<EngineEvents>,
  around: ChangeWrapper = (apply) => apply(),
  maxCountOf: MaxCountOf = () => undefined,
): World {
  const change = around;

  const setCount = (item: string, count: number) =>
    change(() => {
      if (count > 0) state.inventory.set(item, count);
      else state.inventory.delete(item);
      events.emit("inventoryChanged", { item, count });
    });

  return {
    setFlag(flag, on = true) {
      if (state.flags.has(flag) === on) return;
      change(() => {
        if (on) state.flags.add(flag);
        else state.flags.delete(flag);
        events.emit("flagChanged", { flag, on });
      });
    },
    addItem(item) {
      const count = state.inventory.get(item) ?? 0;
      const max = maxCountOf(item);
      if (max !== undefined && count >= max) {
        const message = `Gegenstand „${item}“: Höchstmenge ${max} erreicht, Erhalt abgelehnt`;
        events.emit("error", { code: "inventory.quest-limit", message });
        return;
      }
      setCount(item, count + 1);
    },
    removeItem(item) {
      const count = state.inventory.get(item) ?? 0;
      if (count > 0) setCount(item, count - 1);
    },
  };
}
