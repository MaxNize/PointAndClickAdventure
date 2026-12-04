// Zustand des Kontextmenüs in der Darstellung (FA-E-06, Engine-Konzept: Eingabe und Kontextmenü). Nur, ob und wo das
// Menü offen ist. Was darin steht, sagt der Kern (`menuFor`), die Auswahl geht als Befehl `interact` an den Kern.
import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { clickSkips } from "../../core/effects/cutscene/cutscene.ts";
import { menuFor, type Menu, type MenuEntry } from "../../core/interaction/menu.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import { targetAt } from "../input/targetAt.ts";

/** Offenes Menü mit Bildschirmposition des Rechtsklicks */
export type OpenMenu = Menu & { x: number; y: number };

export type ContextMenuState = {
  menu: OpenMenu | undefined;
  /**
   * Rechtsklick in den Raum: unterdrückt das Browser-Menü, öffnet das Menü des getroffenen Ziels oder schließt es.
   * Während eines Sprechtexts oder einer Zwischensequenz schickt er stattdessen `skip` (FA-E-18, FA-E-20), wie der
   * Linksklick. Nach dem Spielende schickt er nichts und öffnet nichts (FA-E-22).
   */
  open(event: MouseEvent): void;
  close(): void;
  /** Schließt das Menü. Ein Verb schickt `interact`, der Gegenstands-Eintrag tut bis FA-E-14 nichts weiter. */
  select(entry: MenuEntry): void;
};

export function useContextMenu(runtime: Runtime | undefined): ContextMenuState {
  const [menu, setMenu] = useState<OpenMenu>();
  const close = useCallback(() => setMenu(undefined), []);

  // Raumwechsel und Spielende schließen das Menü.
  useEffect(() => runtime?.events.on("roomEntered", close), [runtime, close]);
  useEffect(() => runtime?.events.on("gameEnded", close), [runtime, close]);

  const open = useCallback(
    (event: MouseEvent) => {
      event.preventDefault();
      if (runtime?.state.ended) return setMenu(undefined);
      if (runtime && clickSkips(runtime.state)) {
        runtime.dispatch({ type: "skip" });
        return setMenu(undefined);
      }
      const target = targetAt(event.target);
      const found = runtime && target !== undefined ? menuFor(runtime.content, runtime.state, target) : undefined;
      setMenu(found && { ...found, x: event.clientX, y: event.clientY });
    },
    [runtime],
  );

  const select = useCallback(
    (entry: MenuEntry) => {
      const target = menu?.target;
      setMenu(undefined);
      // `command.busy` (ein Skript läuft) ist kein Fehler für den Spieler, die Auswahl verfällt still.
      if (runtime && !runtime.state.ended && target && entry.kind === "verb") runtime.dispatch({ type: "interact", target, verb: entry.verb });
    },
    [runtime, menu],
  );

  return { menu, open, close, select };
}
